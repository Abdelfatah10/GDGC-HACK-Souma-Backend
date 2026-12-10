import { AppError } from '../../utils/AppError.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as service from './shopping.service.js';
import { idempotencyKeySchema } from './shopping.validator.js';

const userId = (req) => req.user.id;

export const getCart = asyncHandler(async (req, res) => {
    const cart = await service.getCart(userId(req));
    res.status(200).json({ success: true, data: { cart } });
});

export const addCartItem = asyncHandler(async (req, res) => {
    const cart = await service.addCartItem(userId(req), req.validated.body);
    res.status(201).json({ success: true, message: 'Item added to cart.', data: { cart } });
});

export const updateCartItem = asyncHandler(async (req, res) => {
    const cart = await service.updateCartItem(
        userId(req),
        req.validated.params.itemId,
        req.validated.body.quantity,
    );
    res.status(200).json({ success: true, data: { cart } });
});

export const removeCartItem = asyncHandler(async (req, res) => {
    await service.removeCartItem(userId(req), req.validated.params.itemId);
    res.status(200).json({ success: true, message: 'Cart item removed.', data: {} });
});

export const checkout = asyncHandler(async (req, res) => {
    const rawKey = req.get('idempotency-key') || req.validated.body.idempotencyKey;
    const parsedKey = idempotencyKeySchema.safeParse({ idempotencyKey: rawKey });
    if (!parsedKey.success) {
        throw new AppError('A valid Idempotency-Key header or body field is required.', 400, 'INVALID_IDEMPOTENCY_KEY');
    }
    const orders = await service.checkout(userId(req), req.validated.body, parsedKey.data.idempotencyKey);
    res.status(201).json({
        success: true,
        message: 'Checkout completed.',
        data: { orders },
    });
});

export const listOrders = asyncHandler(async (req, res) => {
    const result = await service.listOrders(userId(req), req.user.role, req.validated.query);
    res.status(200).json({ success: true, data: result });
});

export const getOrder = asyncHandler(async (req, res) => {
    const order = await service.getOrder(userId(req), req.user.role, req.validated.params.orderId);
    res.status(200).json({ success: true, data: { order } });
});

export const updateOrderStatus = asyncHandler(async (req, res) => {
    const order = await service.updateOrderStatus(
        userId(req),
        req.user.role,
        req.validated.params.orderId,
        req.validated.body.status,
    );
    res.status(200).json({ success: true, message: 'Order status updated.', data: { order } });
});

export const listStoreOrders = asyncHandler(async (req, res) => {
    const result = await service.listStoreOrders(
        userId(req),
        req.user.role,
        req.validated.params.storeId,
        req.validated.query,
    );
    res.status(200).json({ success: true, data: result });
});

export const listFavorites = asyncHandler(async (req, res) => {
    const favorites = await service.listFavorites(userId(req));
    res.status(200).json({ success: true, data: { favorites } });
});

export const addFavorite = asyncHandler(async (req, res) => {
    const favorites = await service.addFavorite(userId(req), req.validated.params.productId);
    res.status(201).json({ success: true, data: { favorites } });
});

export const removeFavorite = asyncHandler(async (req, res) => {
    await service.removeFavorite(userId(req), req.validated.params.productId);
    res.status(200).json({ success: true, data: {} });
});

export const listFollowedStores = asyncHandler(async (req, res) => {
    const followedStores = await service.listFollowedStores(userId(req));
    res.status(200).json({ success: true, data: { followedStores } });
});

export const followStore = asyncHandler(async (req, res) => {
    const followedStores = await service.followStore(userId(req), req.validated.params.storeId);
    res.status(201).json({ success: true, data: { followedStores } });
});

export const unfollowStore = asyncHandler(async (req, res) => {
    await service.unfollowStore(userId(req), req.validated.params.storeId);
    res.status(200).json({ success: true, data: {} });
});

export const listWatchlist = asyncHandler(async (req, res) => {
    const watchlist = await service.listWatchlist(userId(req));
    res.status(200).json({ success: true, data: { watchlist } });
});

export const addWatchlist = asyncHandler(async (req, res) => {
    const watchlistEntry = await service.addWatchlist(userId(req), req.validated.body);
    res.status(201).json({ success: true, data: { watchlistEntry } });
});

export const updateWatchlist = asyncHandler(async (req, res) => {
    const watchlist = await service.updateWatchlist(
        userId(req),
        req.validated.params.watchlistId,
        req.validated.body,
    );
    res.status(200).json({ success: true, data: { watchlist } });
});

export const removeWatchlist = asyncHandler(async (req, res) => {
    await service.removeWatchlist(userId(req), req.validated.params.watchlistId);
    res.status(200).json({ success: true, data: {} });
});

export const createReservation = asyncHandler(async (req, res) => {
    const reservation = await service.createReservation(userId(req), req.validated.body);
    res.status(201).json({ success: true, message: 'Reservation created.', data: { reservation } });
});

export const listReservations = asyncHandler(async (req, res) => {
    const result = await service.listReservations(userId(req), req.user.role, req.validated.query);
    res.status(200).json({ success: true, data: result });
});

export const listStoreReservations = asyncHandler(async (req, res) => {
    const result = await service.listStoreReservations(
        userId(req),
        req.user.role,
        req.validated.params.storeId,
        req.validated.query,
    );
    res.status(200).json({ success: true, data: result });
});

export const getReservation = asyncHandler(async (req, res) => {
    const reservation = await service.getReservation(
        userId(req),
        req.user.role,
        req.validated.params.reservationId,
    );
    res.status(200).json({ success: true, data: { reservation } });
});

export const updateReservationStatus = asyncHandler(async (req, res) => {
    const reservation = await service.updateReservationStatus(
        userId(req),
        req.user.role,
        req.validated.params.reservationId,
        req.validated.body.status,
    );
    res.status(200).json({ success: true, message: 'Reservation status updated.', data: { reservation } });
});

