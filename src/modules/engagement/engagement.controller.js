import { asyncHandler } from '../../utils/asyncHandler.js';
import * as engagementService from './engagement.service.js';

export const listFavorites = asyncHandler(async (req, res) => {
    const favorites = await engagementService.listFavorites(req.user.id);
    res.status(200).json({ success: true, data: { favorites } });
});

export const addFavorite = asyncHandler(async (req, res) => {
    const favorite = await engagementService.addFavorite(req.user.id, req.validated.body.productId);
    res.status(201).json({ success: true, message: 'Product added to favorites.', data: { favorite } });
});

export const removeFavorite = asyncHandler(async (req, res) => {
    await engagementService.removeFavorite(req.user.id, req.validated.params.productId);
    res.status(200).json({ success: true, message: 'Product removed from favorites.', data: {} });
});

export const listFollowedStores = asyncHandler(async (req, res) => {
    const followedStores = await engagementService.listFollowedStores(req.user.id);
    res.status(200).json({ success: true, data: { followedStores } });
});

export const followStore = asyncHandler(async (req, res) => {
    const followedStore = await engagementService.followStore(req.user.id, req.validated.body.storeId);
    res.status(201).json({ success: true, message: 'Store followed successfully.', data: { followedStore } });
});

export const unfollowStore = asyncHandler(async (req, res) => {
    await engagementService.unfollowStore(req.user.id, req.validated.params.storeId);
    res.status(200).json({ success: true, message: 'Store unfollowed successfully.', data: {} });
});

export const listWatchlists = asyncHandler(async (req, res) => {
    const watchlists = await engagementService.listWatchlists(req.user.id);
    res.status(200).json({ success: true, data: { watchlists } });
});

export const createWatchlist = asyncHandler(async (req, res) => {
    const watchlist = await engagementService.createWatchlist(req.user.id, req.validated.body);
    res.status(201).json({ success: true, message: 'Watchlist entry created.', data: { watchlist } });
});

export const updateWatchlist = asyncHandler(async (req, res) => {
    const watchlist = await engagementService.updateWatchlist(
        req.user.id,
        req.validated.params.watchlistId,
        req.validated.body,
    );
    res.status(200).json({ success: true, message: 'Watchlist entry updated.', data: { watchlist } });
});

export const deleteWatchlist = asyncHandler(async (req, res) => {
    await engagementService.deleteWatchlist(req.user.id, req.validated.params.watchlistId);
    res.status(200).json({ success: true, message: 'Watchlist entry deleted.', data: {} });
});

export const createReview = asyncHandler(async (req, res) => {
    const review = await engagementService.createReview(req.user.id, req.validated.body);
    res.status(201).json({ success: true, message: 'Review submitted for moderation.', data: { review } });
});

export const listOwnReviews = asyncHandler(async (req, res) => {
    const reviews = await engagementService.listOwnReviews(req.user.id);
    res.status(200).json({ success: true, data: { reviews } });
});

export const listPublicReviews = asyncHandler(async (req, res) => {
    const result = await engagementService.listPublicReviews(
        req.validated.params.storeId,
        req.validated.query,
    );
    res.status(200).json({
        success: true,
        data: { reviews: result.items },
        meta: { pagination: { page: result.page, limit: result.limit, total: result.total } },
    });
});

export const listReviewsForModeration = asyncHandler(async (req, res) => {
    const result = await engagementService.listReviewsForModeration(req.validated.query);
    res.status(200).json({
        success: true,
        data: { reviews: result.items },
        meta: { pagination: { page: result.page, limit: result.limit, total: result.total } },
    });
});

export const moderateReview = asyncHandler(async (req, res) => {
    const review = await engagementService.moderateReview(
        req.user.id,
        req.validated.params.reviewId,
        req.validated.body,
        { ipAddress: req.ip, userAgent: req.get('user-agent') },
    );
    res.status(200).json({ success: true, message: 'Review moderated.', data: { review } });
});

export const listNotifications = asyncHandler(async (req, res) => {
    const result = await engagementService.listNotifications(req.user.id, req.validated.query);
    res.status(200).json({
        success: true,
        data: { notifications: result.items },
        meta: { pagination: { page: result.page, limit: result.limit, total: result.total } },
    });
});

export const markNotificationRead = asyncHandler(async (req, res) => {
    const notification = await engagementService.markNotificationRead(
        req.user.id,
        req.validated.params.notificationId,
    );
    res.status(200).json({ success: true, message: 'Notification marked as read.', data: { notification } });
});

export const markAllNotificationsRead = asyncHandler(async (req, res) => {
    const result = await engagementService.markAllNotificationsRead(req.user.id);
    res.status(200).json({
        success: true,
        message: 'Notifications marked as read.',
        data: result,
    });
});
