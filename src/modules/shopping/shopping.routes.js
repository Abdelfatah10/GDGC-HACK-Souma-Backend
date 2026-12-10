import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware.js';
import { requireTrustedOrigin } from '../../middleware/csrf.middleware.js';
import validate from '../../middleware/validate.middleware.js';
import * as controller from './shopping.controller.js';
import {
    cartItemIdSchema,
    cartItemSchema,
    cartItemUpdateSchema,
    checkoutSchema,
    orderIdSchema,
    orderListQuerySchema,
    orderStatusSchema,
    productIdSchema,
    reservationCreateSchema,
    reservationIdSchema,
    reservationListQuerySchema,
    reservationStatusSchema,
    storeIdSchema,
    watchlistCreateSchema,
    watchlistIdSchema,
    watchlistUpdateSchema,
} from './shopping.validator.js';

const router = Router();

router.use(authenticate);

router.get('/cart', controller.getCart);
router.post('/cart/items', requireTrustedOrigin, validate(cartItemSchema), controller.addCartItem);
router.patch(
    '/cart/items/:itemId',
    requireTrustedOrigin,
    validate(cartItemIdSchema, 'params'),
    validate(cartItemUpdateSchema),
    controller.updateCartItem,
);
router.delete(
    '/cart/items/:itemId',
    requireTrustedOrigin,
    validate(cartItemIdSchema, 'params'),
    controller.removeCartItem,
);
router.post('/checkout', requireTrustedOrigin, validate(checkoutSchema), controller.checkout);

router.get('/orders', validate(orderListQuerySchema, 'query'), controller.listOrders);
router.get('/orders/:orderId', validate(orderIdSchema, 'params'), controller.getOrder);
router.patch(
    '/orders/:orderId/status',
    requireTrustedOrigin,
    validate(orderIdSchema, 'params'),
    validate(orderStatusSchema),
    controller.updateOrderStatus,
);
router.get(
    '/merchant/stores/:storeId/orders',
    validate(storeIdSchema, 'params'),
    validate(orderListQuerySchema, 'query'),
    controller.listStoreOrders,
);

router.get('/favorites', controller.listFavorites);
router.post('/favorites/:productId', requireTrustedOrigin, validate(productIdSchema, 'params'), controller.addFavorite);
router.delete('/favorites/:productId', requireTrustedOrigin, validate(productIdSchema, 'params'), controller.removeFavorite);

router.get('/followed-stores', controller.listFollowedStores);
router.post('/followed-stores/:storeId', requireTrustedOrigin, validate(storeIdSchema, 'params'), controller.followStore);
router.delete('/followed-stores/:storeId', requireTrustedOrigin, validate(storeIdSchema, 'params'), controller.unfollowStore);

router.get('/watchlist', controller.listWatchlist);
router.post('/watchlist', requireTrustedOrigin, validate(watchlistCreateSchema), controller.addWatchlist);
router.patch(
    '/watchlist/:watchlistId',
    requireTrustedOrigin,
    validate(watchlistIdSchema, 'params'),
    validate(watchlistUpdateSchema),
    controller.updateWatchlist,
);
router.delete(
    '/watchlist/:watchlistId',
    requireTrustedOrigin,
    validate(watchlistIdSchema, 'params'),
    controller.removeWatchlist,
);

router.post('/reservations', requireTrustedOrigin, validate(reservationCreateSchema), controller.createReservation);
router.get('/reservations', validate(reservationListQuerySchema, 'query'), controller.listReservations);
router.get(
    '/merchant/stores/:storeId/reservations',
    validate(storeIdSchema, 'params'),
    validate(reservationListQuerySchema, 'query'),
    controller.listStoreReservations,
);
router.get('/reservations/:reservationId', validate(reservationIdSchema, 'params'), controller.getReservation);
router.patch(
    '/reservations/:reservationId/status',
    requireTrustedOrigin,
    validate(reservationIdSchema, 'params'),
    validate(reservationStatusSchema),
    controller.updateReservationStatus,
);

export default router;
