import { AppError } from '../../utils/AppError.js';
import * as engagementRepository from './engagement.repository.js';

const notFound = (message, code) => new AppError(message, 404, code);
const conflict = (message, code) => new AppError(message, 409, code);

export const listFavorites = (userId) => engagementRepository.listFavorites(userId);

export const addFavorite = async (userId, productId) => {
    if (!(await engagementRepository.productExists(productId))) {
        throw notFound('Product not found.', 'PRODUCT_NOT_FOUND');
    }
    return engagementRepository.addFavorite(userId, productId);
};

export const removeFavorite = async (userId, productId) => {
    const result = await engagementRepository.removeFavorite(userId, productId);
    if (!result.count) throw notFound('Favorite not found.', 'FAVORITE_NOT_FOUND');
};

export const listFollowedStores = (userId) => engagementRepository.listFollowedStores(userId);

export const followStore = async (userId, storeId) => {
    if (!(await engagementRepository.storeExists(storeId))) {
        throw notFound('Store not found.', 'STORE_NOT_FOUND');
    }
    return engagementRepository.followStore(userId, storeId);
};

export const unfollowStore = async (userId, storeId) => {
    const result = await engagementRepository.unfollowStore(userId, storeId);
    if (!result.count) throw notFound('Followed store not found.', 'FOLLOW_NOT_FOUND');
};

export const listWatchlists = (userId) => engagementRepository.listWatchlists(userId);

export const createWatchlist = async (userId, data) => {
    const [product, variant, category] = await Promise.all([
        data.productId ? engagementRepository.findProduct(data.productId) : null,
        data.variantId ? engagementRepository.findVariant(data.variantId) : null,
        data.categoryId ? engagementRepository.findCategory(data.categoryId) : null,
    ]);
    if (data.productId && !product) throw notFound('Product not found.', 'PRODUCT_NOT_FOUND');
    if (data.variantId && !variant) throw notFound('Product variant not found.', 'VARIANT_NOT_FOUND');
    if (data.categoryId && !category) throw notFound('Category not found.', 'CATEGORY_NOT_FOUND');
    return engagementRepository.createWatchlist(userId, data);
};

export const updateWatchlist = async (userId, id, data) => {
    const existing = await engagementRepository.findOwnedWatchlist(userId, id);
    if (!existing) throw notFound('Watchlist entry not found.', 'WATCHLIST_NOT_FOUND');
    await engagementRepository.updateWatchlist(userId, id, data);
    return engagementRepository.getWatchlist(userId, id);
};

export const deleteWatchlist = async (userId, id) => {
    const result = await engagementRepository.deleteWatchlist(userId, id);
    if (!result.count) throw notFound('Watchlist entry not found.', 'WATCHLIST_NOT_FOUND');
};

export const createReview = async (userId, data) => {
    const store = await engagementRepository.reviewStoreExists(data.storeId);
    if (!store) throw notFound('Store not found.', 'STORE_NOT_FOUND');
    if (data.dealId) {
        const deal = await engagementRepository.reviewDealExistsAtStore(data.dealId, data.storeId);
        if (!deal) throw notFound('Deal not found for this store.', 'DEAL_NOT_FOUND');
    }
    const result = await engagementRepository.createReview(userId, data);
    if (result.error === 'duplicate') {
        throw conflict('You have already reviewed this store or deal.', 'REVIEW_ALREADY_EXISTS');
    }
    if (result.error === 'ineligible') {
        throw new AppError(
            'A completed purchase or collected reservation is required to review this store or deal.',
            403,
            'REVIEW_NOT_ELIGIBLE',
        );
    }
    return result.review;
};

export const listOwnReviews = (userId) => engagementRepository.listOwnReviews(userId);

export const listPublicReviews = async (storeId, pagination) => {
    if (!(await engagementRepository.reviewStoreExists(storeId))) {
        throw notFound('Store not found.', 'STORE_NOT_FOUND');
    }
    return engagementRepository.listPublicReviews(storeId, pagination);
};

export const listReviewsForModeration = (query) => engagementRepository.listReviewsForModeration(query);

export const moderateReview = async (adminId, reviewId, data, requestMeta) => {
    const review = await engagementRepository.moderateReview(adminId, reviewId, {
        ...data,
        ...requestMeta,
    });
    if (!review) throw notFound('Review not found.', 'REVIEW_NOT_FOUND');
    return review;
};

export const listNotifications = (userId, query) => engagementRepository.listNotifications(userId, query);

export const markNotificationRead = async (userId, id) => {
    const notification = await engagementRepository.findOwnedNotification(userId, id);
    if (!notification) throw notFound('Notification not found.', 'NOTIFICATION_NOT_FOUND');
    if (!notification.readAt) await engagementRepository.markNotificationRead(userId, id, new Date());
    return notification.readAt ? notification : engagementRepository.findOwnedNotification(userId, id);
};

export const markAllNotificationsRead = async (userId) => {
    const result = await engagementRepository.markAllNotificationsRead(userId, new Date());
    return { updatedCount: result.count };
};

export const createNotification = engagementRepository.createNotification;

export const notifyTargetPriceAlerts = async ({
    productId,
    variantId,
    categoryId,
    currentPrice,
    productName,
}) => {
    const price = Number(currentPrice);
    if (!Number.isFinite(price) || price < 0) {
        throw new TypeError('Current price must be a non-negative finite number.');
    }
    if (!productName?.trim()) throw new TypeError('Product name is required for a target-price alert.');

    const matches = await engagementRepository.listTriggeredPriceWatchlists({
        productId,
        variantId,
        categoryId,
        currentPrice: price,
    });
    const sent = [];
    for (const watchlist of matches) {
        if (await engagementRepository.findPriceAlertNotification(watchlist.userId, watchlist.id)) continue;
        const notification = await createNotification({
            userId: watchlist.userId,
            type: 'PRICE_DROP',
            title: 'Your target price was reached',
            message: `${productName.trim()} is now available for ${price}, at or below your target price.`,
            data: {
                watchlistId: watchlist.id,
                ...(watchlist.productId ? { productId: watchlist.productId } : {}),
                ...(watchlist.variantId ? { variantId: watchlist.variantId } : {}),
                ...(watchlist.categoryId ? { categoryId: watchlist.categoryId } : {}),
                currentPrice: price,
            },
            marketingCategory: 'priceDrops',
        });
        if (notification) sent.push(notification);
    }
    return sent;
};
