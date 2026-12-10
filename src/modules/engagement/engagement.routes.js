import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware.js';
import { requireTrustedOrigin } from '../../middleware/csrf.middleware.js';
import validate from '../../middleware/validate.middleware.js';
import * as engagementController from './engagement.controller.js';
import {
    adminReviewQuerySchema,
    createReviewSchema,
    createWatchlistSchema,
    favoriteSchema,
    followSchema,
    moderateReviewSchema,
    notificationIdSchema,
    notificationQuerySchema,
    productIdSchema,
    publicReviewQuerySchema,
    reviewIdSchema,
    storeIdSchema,
    updateWatchlistSchema,
    watchlistIdSchema,
} from './engagement.validator.js';

const router = Router();
const signedIn = [authenticate];
const signedInWrite = [authenticate, requireTrustedOrigin];
const admin = [authenticate, authorize('ADMIN')];
const adminWrite = [authenticate, authorize('ADMIN'), requireTrustedOrigin];

router.get('/favorites', ...signedIn, engagementController.listFavorites);
router.post('/favorites', ...signedInWrite, validate(favoriteSchema), engagementController.addFavorite);
router.delete(
    '/favorites/:productId',
    ...signedInWrite,
    validate(productIdSchema, 'params'),
    engagementController.removeFavorite,
);

router.get('/followed-stores', ...signedIn, engagementController.listFollowedStores);
router.post('/followed-stores', ...signedInWrite, validate(followSchema), engagementController.followStore);
router.delete(
    '/followed-stores/:storeId',
    ...signedInWrite,
    validate(storeIdSchema, 'params'),
    engagementController.unfollowStore,
);

router.get('/watchlists', ...signedIn, engagementController.listWatchlists);
router.post('/watchlists', ...signedInWrite, validate(createWatchlistSchema), engagementController.createWatchlist);
router.patch(
    '/watchlists/:watchlistId',
    ...signedInWrite,
    validate(watchlistIdSchema, 'params'),
    validate(updateWatchlistSchema),
    engagementController.updateWatchlist,
);
router.delete(
    '/watchlists/:watchlistId',
    ...signedInWrite,
    validate(watchlistIdSchema, 'params'),
    engagementController.deleteWatchlist,
);

router.post('/reviews', ...signedInWrite, validate(createReviewSchema), engagementController.createReview);
router.get('/me/reviews', ...signedIn, engagementController.listOwnReviews);
router.get(
    '/stores/:storeId/reviews',
    validate(storeIdSchema, 'params'),
    validate(publicReviewQuerySchema, 'query'),
    engagementController.listPublicReviews,
);
router.get(
    '/admin/reviews',
    ...admin,
    validate(adminReviewQuerySchema, 'query'),
    engagementController.listReviewsForModeration,
);
router.patch(
    '/admin/reviews/:reviewId/moderation',
    ...adminWrite,
    validate(reviewIdSchema, 'params'),
    validate(moderateReviewSchema),
    engagementController.moderateReview,
);

router.get(
    '/notifications',
    ...signedIn,
    validate(notificationQuerySchema, 'query'),
    engagementController.listNotifications,
);
router.patch(
    '/notifications/read-all',
    ...signedInWrite,
    engagementController.markAllNotificationsRead,
);
router.patch(
    '/notifications/:notificationId/read',
    ...signedInWrite,
    validate(notificationIdSchema, 'params'),
    engagementController.markNotificationRead,
);

export default router;
