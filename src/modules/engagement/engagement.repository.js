import prisma from '../../config/prisma.js';

const favoriteSelect = {
    id: true,
    productId: true,
    createdAt: true,
    product: { select: { id: true, name: true, slug: true, status: true } },
};

const followedStoreSelect = {
    id: true,
    storeId: true,
    createdAt: true,
    store: { select: { id: true, name: true, slug: true, logo: true, status: true } },
};

const watchlistSelect = {
    id: true,
    productId: true,
    variantId: true,
    categoryId: true,
    targetPrice: true,
    isActive: true,
    createdAt: true,
    updatedAt: true,
    product: { select: { id: true, name: true, slug: true } },
    variant: { select: { id: true, name: true, productId: true } },
    category: { select: { id: true, name: true, slug: true } },
};

const reviewSelect = {
    id: true,
    userId: true,
    storeId: true,
    dealId: true,
    rating: true,
    comment: true,
    status: true,
    createdAt: true,
    updatedAt: true,
    user: { select: { id: true, fullName: true, avatar: true } },
    store: { select: { id: true, name: true, slug: true } },
    deal: { select: { id: true, title: true } },
};

const notificationSelect = {
    id: true,
    type: true,
    title: true,
    message: true,
    data: true,
    readAt: true,
    createdAt: true,
};

export const listFavorites = (userId) => prisma.favorite.findMany({
    where: { userId },
    select: favoriteSelect,
    orderBy: { createdAt: 'desc' },
});

export const productExists = (productId) => prisma.product.findUnique({
    where: { id: productId },
    select: { id: true },
});

export const addFavorite = (userId, productId) => prisma.favorite.upsert({
    where: { userId_productId: { userId, productId } },
    create: { userId, productId },
    update: {},
    select: favoriteSelect,
});

export const removeFavorite = (userId, productId) => prisma.favorite.deleteMany({
    where: { userId, productId },
});

export const listFollowedStores = (userId) => prisma.followedStore.findMany({
    where: { userId },
    select: followedStoreSelect,
    orderBy: { createdAt: 'desc' },
});

export const storeExists = (storeId) => prisma.store.findUnique({
    where: { id: storeId },
    select: { id: true },
});

export const followStore = (userId, storeId) => prisma.followedStore.upsert({
    where: { userId_storeId: { userId, storeId } },
    create: { userId, storeId },
    update: {},
    select: followedStoreSelect,
});

export const unfollowStore = (userId, storeId) => prisma.followedStore.deleteMany({
    where: { userId, storeId },
});

export const findProduct = (id) => prisma.product.findUnique({ where: { id }, select: { id: true } });
export const findVariant = (id) => prisma.productVariant.findUnique({ where: { id }, select: { id: true } });
export const findCategory = (id) => prisma.category.findUnique({ where: { id }, select: { id: true } });

export const listWatchlists = (userId) => prisma.watchlist.findMany({
    where: { userId },
    select: watchlistSelect,
    orderBy: { createdAt: 'desc' },
});

export const listTriggeredPriceWatchlists = ({ productId, variantId, categoryId, currentPrice }) => {
    const OR = [
        ...(productId ? [{ productId }] : []),
        ...(variantId ? [{ variantId }] : []),
        ...(categoryId ? [{ categoryId }] : []),
    ];
    if (OR.length === 0) return Promise.resolve([]);
    return prisma.watchlist.findMany({
        where: {
            isActive: true,
            targetPrice: { not: null, gte: currentPrice },
            OR,
        },
        select: {
            id: true,
            userId: true,
            productId: true,
            variantId: true,
            categoryId: true,
            targetPrice: true,
        },
    });
};

export const createWatchlist = (userId, data) => prisma.watchlist.create({
    data: { ...data, userId },
    select: watchlistSelect,
});

export const findOwnedWatchlist = (userId, id) => prisma.watchlist.findFirst({
    where: { id, userId },
    select: { id: true },
});

export const updateWatchlist = (userId, id, data) => prisma.watchlist.updateMany({
    where: { id, userId },
    data,
});

export const getWatchlist = (userId, id) => prisma.watchlist.findFirst({
    where: { id, userId },
    select: watchlistSelect,
});

export const deleteWatchlist = (userId, id) => prisma.watchlist.deleteMany({
    where: { id, userId },
});

export const reviewStoreExists = (storeId) => prisma.store.findUnique({
    where: { id: storeId },
    select: { id: true },
});

export const reviewDealExistsAtStore = (dealId, storeId) => prisma.deal.findFirst({
    where: { id: dealId, storeId },
    select: { id: true },
});

const hasReviewEligibility = async (tx, { userId, storeId, dealId }) => {
    const order = await tx.order.findFirst({
        where: {
            userId,
            storeId,
            status: { in: ['COMPLETED', 'DELIVERED'] },
            ...(dealId ? { items: { some: { dealId } } } : {}),
        },
        select: { id: true },
    });
    if (order) return true;

    const reservation = await tx.reservation.findFirst({
        where: {
            userId,
            storeId,
            status: 'COLLECTED',
            ...(dealId ? { dealId } : {}),
        },
        select: { id: true },
    });
    return Boolean(reservation);
};

export const createReview = (userId, data) => prisma.$transaction(async (tx) => {
    const duplicate = await tx.review.findFirst({
        where: { userId, storeId: data.storeId, dealId: data.dealId ?? null },
        select: { id: true },
    });
    if (duplicate) return { error: 'duplicate' };

    const eligible = await hasReviewEligibility(tx, {
        userId, storeId: data.storeId, dealId: data.dealId,
    });
    if (!eligible) return { error: 'ineligible' };

    const review = await tx.review.create({
        data: { ...data, dealId: data.dealId ?? null, userId },
        select: reviewSelect,
    });
    return { review };
});

export const listOwnReviews = (userId) => prisma.review.findMany({
    where: { userId },
    select: reviewSelect,
    orderBy: { createdAt: 'desc' },
});

export const listPublicReviews = async (storeId, { page, limit }) => {
    const where = { storeId, status: 'APPROVED' };
    const skip = (page - 1) * limit;
    const [items, total] = await prisma.$transaction([
        prisma.review.findMany({
            where,
            select: reviewSelect,
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            skip,
            take: limit,
        }),
        prisma.review.count({ where }),
    ]);
    return { items, total, page, limit };
};

export const listReviewsForModeration = async ({ page, limit, status }) => {
    const where = status ? { status } : undefined;
    const skip = (page - 1) * limit;
    const [items, total] = await prisma.$transaction([
        prisma.review.findMany({
            where,
            select: reviewSelect,
            orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
            skip,
            take: limit,
        }),
        prisma.review.count({ where }),
    ]);
    return { items, total, page, limit };
};

export const moderateReview = (adminId, reviewId, { status, reason, ipAddress, userAgent }) => (
    prisma.$transaction(async (tx) => {
        const review = await tx.review.findUnique({
            where: { id: reviewId },
            select: { id: true, status: true },
        });
        if (!review) return null;

        const updated = await tx.review.update({
            where: { id: reviewId },
            data: { status },
            select: reviewSelect,
        });
        await tx.auditLog.create({
            data: {
                userId: adminId,
                action: `REVIEW_${status}`,
                resourceType: 'Review',
                resourceId: reviewId,
                details: { previousStatus: review.status, status, ...(reason ? { reason } : {}) },
                ipAddress: ipAddress ?? null,
                userAgent: userAgent ?? null,
            },
        });
        return updated;
    })
);

export const listNotifications = async (userId, { page, limit, unreadOnly }) => {
    const where = { userId, ...(unreadOnly ? { readAt: null } : {}) };
    const skip = (page - 1) * limit;
    const [items, total] = await prisma.$transaction([
        prisma.notification.findMany({
            where,
            select: notificationSelect,
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            skip,
            take: limit,
        }),
        prisma.notification.count({ where }),
    ]);
    return { items, total, page, limit };
};

export const findOwnedNotification = (userId, id) => prisma.notification.findFirst({
    where: { userId, id },
    select: notificationSelect,
});

export const findPriceAlertNotification = (userId, watchlistId) => prisma.notification.findFirst({
    where: {
        userId,
        type: 'PRICE_DROP',
        data: { path: ['watchlistId'], equals: watchlistId },
    },
    select: { id: true },
});

export const markNotificationRead = (userId, id, readAt) => prisma.notification.updateMany({
    where: { userId, id, readAt: null },
    data: { readAt },
});

export const markAllNotificationsRead = (userId, readAt) => prisma.notification.updateMany({
    where: { userId, readAt: null },
    data: { readAt },
});

const marketingPreferenceField = {
    deals: 'dealsEnabled',
    priceDrops: 'priceDropsEnabled',
    aiRecommendations: 'aiRecommendationsEnabled',
};

const marketingCategoryForType = {
    NEW_DEAL: 'deals',
    DEAL_ENDING: 'deals',
    PRICE_DROP: 'priceDrops',
    AI_RECOMMENDATION: 'aiRecommendations',
};

export const createNotification = async ({
    userId,
    type,
    title,
    message,
    data,
    marketingCategory,
}, db = prisma) => {
    const categories = [...new Set([
        marketingCategoryForType[type],
        marketingCategory,
    ].filter(Boolean))];
    if (categories.length) {
        const preferenceFields = categories.map((category) => {
            const preferenceField = marketingPreferenceField[category];
            if (!preferenceField) throw new TypeError('Unsupported marketing notification category.');
            return preferenceField;
        });
        const select = Object.fromEntries(preferenceFields.map((field) => [field, true]));
        const preferences = await db.notificationPreference.findUnique({
            where: { userId },
            select,
        });
        if (preferenceFields.some((field) => preferences?.[field] === false)) return null;
    }

    return db.notification.create({
        data: { userId, type, title, message, ...(data !== undefined ? { data } : {}) },
        select: notificationSelect,
    });
};
