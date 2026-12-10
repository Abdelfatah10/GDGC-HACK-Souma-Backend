import { randomBytes } from 'node:crypto';
import { AppError } from '../../utils/AppError.js';
import * as repository from './shopping.repository.js';
import {
    availableQuantity,
    calculateCouponDiscount,
    canTransitionOrder,
    canTransitionReservation,
    roundMoney,
} from './shopping.rules.js';

let couponServicePromise;
const unavailable = (message, code = 'SHOPPING_VALIDATION_ERROR', status = 400) => (
    new AppError(message, status, code)
);

const loadCouponService = async () => {
    if (!couponServicePromise) {
        couponServicePromise = import('../deals/coupon.service.js')
            .then((module) => {
                if (typeof module.reserveCouponUsage !== 'function') {
                    throw new Error('reserveCouponUsage export is missing.');
                }
                return module.reserveCouponUsage;
            });
    }
    try {
        return await couponServicePromise;
    } catch {
        couponServicePromise = undefined;
        throw new AppError(
            'Coupon redemption is temporarily unavailable.',
            503,
            'COUPON_SERVICE_UNAVAILABLE',
        );
    }
};

const randomCode = (prefix) => `${prefix}-${randomBytes(8).toString('hex').toUpperCase()}`;
const orderNumber = () => `ORD-${Date.now().toString(36).toUpperCase()}-${randomBytes(5).toString('hex').toUpperCase()}`;
const reservationCode = () => randomCode('RSV');
const conflict = (message, code = 'SHOPPING_CONFLICT') => unavailable(message, code, 409);
const notFound = (message, code) => unavailable(message, code, 404);
const MAX_ORDER_AMOUNT = 9_999_999_999.99;

const assertCountUpdated = (result, message) => {
    if (result.count !== 1) {
        throw conflict(message, 'INSUFFICIENT_STOCK');
    }
};

export const getCart = async (userId) => {
    await repository.ensureActiveCart(userId);
    const cart = await repository.findCart(userId);
    return {
        ...cart,
        items: cart.items.map((item) => {
            const price = item.dealItem
                ? Number(item.dealItem.dealPrice)
                : null;
            return {
                ...item,
                unitPrice: price,
                lineTotal: price === null ? null : roundMoney(price * item.quantity),
                store: item.dealItem?.deal.store ?? null,
            };
        }),
    };
};

export const addCartItem = async (userId, data) => {
    const cart = await repository.ensureActiveCart(userId);
    const variant = await repository.findVariantForCart(data.variantId);
    if (!variant) {
        throw notFound('An active product variant with available inventory was not found.', 'VARIANT_NOT_FOUND');
    }
    if (data.dealItemId) {
        const dealItem = await repository.findDealItemForCart(data.dealItemId, data.variantId, new Date());
        if (!dealItem) {
            throw unavailable('The selected deal is not currently available for this variant.', 'DEAL_ITEM_UNAVAILABLE');
        }
    }
    const current = await repository.findMatchingCartItem(cart.id, data.variantId, data.dealItemId);
    if (current) {
        if (current.quantity + data.quantity > 100) {
            throw unavailable('Cart item quantity cannot exceed 100.', 'INVALID_CART_QUANTITY');
        }
        await repository.updateCartItem(current.id, current.quantity + data.quantity);
    } else {
        await repository.createCartItem({
            cartId: cart.id,
            variantId: data.variantId,
            dealItemId: data.dealItemId ?? null,
            quantity: data.quantity,
        });
    }
    return getCart(userId);
};

export const updateCartItem = async (userId, itemId, quantity) => {
    const result = await repository.updateOwnedCartItem(userId, itemId, quantity);
    if (!result.count) throw notFound('Cart item not found.', 'CART_ITEM_NOT_FOUND');
    return getCart(userId);
};

export const removeCartItem = async (userId, itemId) => {
    const result = await repository.deleteOwnedCartItem(userId, itemId);
    if (!result.count) throw notFound('Cart item not found.', 'CART_ITEM_NOT_FOUND');
};

const resolveBranchAndInventory = async (tx, line, selectedBranchId, now) => {
    if (selectedBranchId) {
        const inventory = await repository.findInventoryForCheckout(tx, line.variantId, selectedBranchId);
        if (!inventory) throw unavailable('The selected branch does not carry this active variant.', 'INVENTORY_NOT_FOUND');
        return inventory;
    }
    const candidates = await repository.findAvailableInventories(tx, line.variantId);
    const dealStoreId = line.dealItem?.deal.storeId;
    const matching = candidates.filter((inventory) => (
        (!dealStoreId || inventory.branch.storeId === dealStoreId)
        && availableQuantity(inventory.quantity, inventory.reservedQuantity) >= line.quantity
    ));
    if (matching.length !== 1) {
        throw unavailable(
            'Choose a branch for each cart item with ambiguous or multi-branch inventory.',
            'BRANCH_SELECTION_REQUIRED',
        );
    }
    return matching[0];
};

const validateDealAndPrice = (line, inventory, fulfillmentMethod, now) => {
    if (!line.dealItem) {
        return { unitPrice: roundMoney(inventory.sellingPrice), deal: null };
    }
    const dealItem = line.dealItem;
    const deal = dealItem.deal;
    if (
        deal.status !== 'ACTIVE'
        || deal.startAt > now
        || deal.endAt <= now
        || deal.storeId !== inventory.branch.storeId
        || !deal.fulfillmentMethods.includes(fulfillmentMethod)
    ) {
        throw unavailable('The selected deal is no longer available for this branch or fulfillment method.', 'DEAL_UNAVAILABLE');
    }
    const availableDealUnits = availableQuantity(
        dealItem.quantity - dealItem.soldQuantity,
        dealItem.reservedQuantity,
    );
    if (availableDealUnits < line.quantity) {
        throw conflict('The selected deal does not have enough remaining quantity.', 'INSUFFICIENT_DEAL_QUANTITY');
    }
    return { unitPrice: roundMoney(dealItem.dealPrice), deal };
};

const reserveOrderLine = async (tx, line) => {
    const inventoryResult = await repository.reserveInventoryQuantity(tx, line.inventory, line.quantity);
    assertCountUpdated(inventoryResult, `Insufficient stock for ${line.productName}.`);
    if (line.dealItem) {
        const dealResult = await repository.reserveDealQuantity(tx, line.dealItem, line.quantity);
        assertCountUpdated(dealResult, 'The deal quantity was claimed by another checkout.');
    }
};

const checkDealCustomerLimit = async (tx, userId, line, now) => {
    const limit = line.dealItem.maxPerCustomer;
    if (limit == null) return;
    const [reservations, orders] = await Promise.all([
        repository.countCustomerReservations(tx, userId, line.dealItem.id, now),
        repository.countCustomerDealOrders(tx, userId, line.dealItem.id),
    ]);
    const reservedByCustomer = reservations.reduce((sum, item) => sum + item.quantity, 0);
    const purchasedByCustomer = orders._sum.quantity ?? 0;
    if (reservedByCustomer + purchasedByCustomer + line.quantity > limit) {
        throw conflict('The per-customer deal quantity limit would be exceeded.', 'DEAL_CUSTOMER_LIMIT');
    }
};

const prepareCheckoutLines = async (tx, userId, cart, input, now) => {
    if (!cart || cart.status !== 'ACTIVE' || cart.items.length === 0) {
        throw unavailable('The active cart is empty.', 'EMPTY_CART');
    }
    const selectionByItem = new Map(input.branchSelections.map(({ itemId, branchId }) => [itemId, branchId]));
    const cartItemIds = new Set(cart.items.map(({ id }) => id));
    for (const itemId of selectionByItem.keys()) {
        if (!cartItemIds.has(itemId)) {
            throw unavailable('Branch selections must refer to items in the active cart.', 'INVALID_BRANCH_SELECTION');
        }
    }
    const lines = [];
    for (const item of cart.items) {
        const inventory = await resolveBranchAndInventory(tx, item, selectionByItem.get(item.id), now);
        if (availableQuantity(inventory.quantity, inventory.reservedQuantity) < item.quantity) {
            throw conflict(`Insufficient stock for ${item.variant.product.name}.`, 'INSUFFICIENT_STOCK');
        }
        const { unitPrice, deal } = validateDealAndPrice(item, inventory, input.fulfillmentMethod, now);
        if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
            throw unavailable('The current server price is invalid for this item.', 'INVALID_SERVER_PRICE');
        }
        const line = {
            cartItemId: item.id,
            variantId: item.variantId,
            dealItem: item.dealItem,
            inventory,
            storeId: inventory.branch.storeId,
            branchId: inventory.branchId,
            productName: item.variant.product.name,
            variantName: item.variant.name,
            sku: item.variant.sku,
            dealId: deal?.id ?? null,
            dealItemId: item.dealItemId,
            quantity: item.quantity,
            unitPrice,
            total: roundMoney(unitPrice * item.quantity),
        };
        if (line.dealItem) await checkDealCustomerLimit(tx, userId, line, now);
        lines.push(line);
    }
    const storeBranch = new Map();
    for (const line of lines) {
        const branchId = storeBranch.get(line.storeId);
        if (branchId && branchId !== line.branchId) {
            throw unavailable('All items from a store must use the same branch per order.', 'MIXED_STORE_BRANCHES');
        }
        storeBranch.set(line.storeId, line.branchId);
    }
    return lines;
};

const checkCouponAvailability = (coupon, storeId, subtotal, now) => {
    if (
        !coupon
        || !coupon.isActive
        || coupon.startAt > now
        || coupon.endAt <= now
        || (coupon.storeId && coupon.storeId !== storeId)
        || (coupon.minimumOrderAmount && subtotal < Number(coupon.minimumOrderAmount))
    ) {
        throw unavailable('The coupon is invalid, expired, or not applicable to this order.', 'COUPON_NOT_APPLICABLE');
    }
    const discount = calculateCouponDiscount(coupon, subtotal);
    if (discount === null || discount <= 0) {
        throw unavailable('The coupon has an unsupported discount configuration.', 'COUPON_CONFIGURATION_INVALID');
    }
    return discount;
};

const checkoutTransaction = async (tx, userId, input, idempotencyKey, now) => {
    const replay = await tx.order.findMany({
        where: { userId, idempotencyKey },
        include: {
            store: { select: { id: true, name: true, slug: true } },
            branch: { select: { id: true, name: true, address: true } },
            address: true,
            items: true,
            coupon: { select: { id: true, code: true } },
        },
        orderBy: { createdAt: 'asc' },
    });
    if (replay.length) return replay;

    const cart = await repository.getCartForCheckout(tx, userId);
    if (input.fulfillmentMethod === 'DELIVERY') {
        const address = await repository.getAddressInTransaction(tx, userId, input.addressId);
        if (!address) throw notFound('Delivery address not found.', 'ADDRESS_NOT_FOUND');
    }
    const lines = await prepareCheckoutLines(tx, userId, cart, input, now);
    const grouped = new Map();
    for (const line of lines) {
        if (!grouped.has(line.storeId)) grouped.set(line.storeId, []);
        grouped.get(line.storeId).push(line);
    }
    const stores = [...grouped.keys()].sort();
    const coupon = input.couponCode
        ? await repository.findCoupon(tx, input.couponCode.toUpperCase())
        : null;
    if (input.couponCode && !coupon) {
        throw unavailable('The coupon code is invalid.', 'COUPON_NOT_APPLICABLE');
    }
    const couponStoreId = coupon
        ? (coupon.storeId ?? coupon.campaign?.storeId ?? stores[0])
        : null;
    if (coupon && !grouped.has(couponStoreId)) {
        throw unavailable('This coupon is not applicable to any store in the cart.', 'COUPON_NOT_APPLICABLE');
    }
    for (const storeId of stores) {
        const storeLines = grouped.get(storeId);
        const subtotal = roundMoney(storeLines.reduce((sum, line) => sum + line.total, 0));
        if (subtotal > MAX_ORDER_AMOUNT) {
            throw unavailable('The order subtotal exceeds the supported monetary range.', 'ORDER_TOTAL_OUT_OF_RANGE');
        }
        for (const line of storeLines) await reserveOrderLine(tx, line);
        const order = await repository.createOrder(tx, {
            userId,
            storeId,
            branchId: storeLines[0].branchId,
            addressId: input.addressId ?? null,
            orderNumber: orderNumber(),
            idempotencyKey,
            fulfillmentMethod: input.fulfillmentMethod,
            paymentMethod: input.paymentMethod,
            subtotal,
            discount: 0,
            deliveryFee: 0,
            total: subtotal,
            customerNote: input.customerNote ?? null,
        });
        await repository.createOrderItems(tx, order.id, storeLines.map((line) => ({
            variantId: line.variantId,
            dealId: line.dealId,
            dealItemId: line.dealItemId,
            productName: line.productName,
            variantName: line.variantName,
            sku: line.sku,
            unitPrice: line.unitPrice,
            quantity: line.quantity,
            total: line.total,
        })));
        if (coupon && couponStoreId === storeId) {
            const reserveCouponUsage = await loadCouponService();
            const couponResult = await reserveCouponUsage(tx, {
                code: input.couponCode,
                userId,
                orderId: order.id,
                storeId,
                subtotal,
                now,
            });
            const resultDiscount = couponResult?.discountAmount ?? couponResult?.discount ?? couponResult?.amount;
            const hasResultDiscount = resultDiscount !== undefined && resultDiscount !== null;
            const returnedDiscount = Number(resultDiscount);
            const discount = hasResultDiscount
                ? (Number.isFinite(returnedDiscount) ? roundMoney(returnedDiscount) : null)
                : checkCouponAvailability(coupon, storeId, subtotal, now);
            if (discount === null || discount <= 0 || discount > subtotal) {
                throw unavailable('The coupon discount cannot exceed the order subtotal.', 'COUPON_CONFIGURATION_INVALID');
            }
            await repository.updateOrderCoupon(tx, order.id, coupon.id, discount);
        }
    }
    await repository.clearCartItems(tx, cart.id);
    await repository.markCartConverted(tx, cart.id);
    return tx.order.findMany({
        where: { userId, idempotencyKey },
        include: {
            store: { select: { id: true, name: true, slug: true } },
            branch: { select: { id: true, name: true, address: true } },
            address: true,
            items: true,
            coupon: { select: { id: true, code: true } },
        },
        orderBy: { createdAt: 'asc' },
    });
};

export const checkout = async (userId, input, idempotencyKey) => {
    const existing = await repository.findExistingIdempotentOrders(userId, idempotencyKey);
    if (existing.length) return existing;
    for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
            return await repository.withTransaction(
                (tx) => checkoutTransaction(tx, userId, input, idempotencyKey, new Date()),
            );
        } catch (error) {
            if (error?.code === 'P2002') {
                const replay = await repository.findExistingIdempotentOrders(userId, idempotencyKey);
                if (replay.length) return replay;
            }
            if (error?.code !== 'P2034' || attempt === 2) throw error;
        }
    }
    throw conflict('Checkout could not be completed. Please retry.', 'CHECKOUT_RETRY_REQUIRED');
};

export const getOrder = async (userId, role, orderId) => {
    const where = role === 'ADMIN' ? { id: orderId } : { id: orderId, userId };
    let order = await repository.getOrder(where);
    if (!order && role === 'MERCHANT') {
        const access = await repository.findOrderAccess(orderId, userId);
        if (access) order = await repository.getOrder({ id: orderId });
    }
    if (!order) throw notFound('Order not found.', 'ORDER_NOT_FOUND');
    return order;
};

export const listOrders = async (userId, role, query) => {
    const where = role === 'ADMIN'
        ? { ...(query.status ? { status: query.status } : {}) }
        : { userId, ...(query.status ? { status: query.status } : {}) };
    return repository.listOrders({ where, ...query });
};

const releaseOrCommitOrderStock = async (tx, order, commit) => {
    const inventoryGroups = new Map();
    for (const item of order.items) {
        const key = `${order.branchId}:${item.variantId}`;
        inventoryGroups.set(key, (inventoryGroups.get(key) ?? 0) + item.quantity);
    }
    for (const [key, quantity] of inventoryGroups) {
        const [branchId, variantId] = key.split(':');
        const result = await tx.inventory.updateMany({
            where: { variantId, branchId, reservedQuantity: { gte: quantity }, ...(commit ? { quantity: { gte: quantity } } : {}) },
            data: {
                reservedQuantity: { decrement: quantity },
                ...(commit ? { quantity: { decrement: quantity } } : {}),
            },
        });
        if (result.count !== 1) throw conflict('Reserved inventory was changed unexpectedly.', 'INVENTORY_RESERVATION_MISMATCH');
    }
    const dealQuantities = new Map();
    for (const item of order.items) {
        if (item.dealItemId) {
            dealQuantities.set(item.dealItemId, (dealQuantities.get(item.dealItemId) ?? 0) + item.quantity);
        }
    }
    for (const [dealItemId, quantity] of dealQuantities) {
        const result = await tx.dealItem.updateMany({
            where: { id: dealItemId, reservedQuantity: { gte: quantity } },
            data: {
                reservedQuantity: { decrement: quantity },
                ...(commit ? { soldQuantity: { increment: quantity } } : {}),
            },
        });
        if (result.count !== 1) throw conflict('Reserved deal quantity was changed unexpectedly.', 'DEAL_RESERVATION_MISMATCH');
    }
};

export const updateOrderStatus = async (userId, role, orderId, nextStatus) => (
    repository.withTransaction(async (tx) => {
        const order = await repository.getOrderInTransaction(tx, orderId);
        if (!order) throw notFound('Order not found.', 'ORDER_NOT_FOUND');
        const isCustomer = order.userId === userId;
        if (!isCustomer && role !== 'ADMIN') {
            const access = await repository.findOrderAccessInTransaction(tx, orderId, userId);
            if (!access) throw unavailable('You are not authorized to update this order.', 'FORBIDDEN', 403);
        }
        if (isCustomer && nextStatus !== 'CANCELLED') {
            throw unavailable('Customers may only cancel their own orders.', 'FORBIDDEN', 403);
        }
        if (role !== 'ADMIN' && ['FAILED', 'REFUNDED'].includes(nextStatus)) {
            throw unavailable('Payment failure and refund states are managed by the payment workflow.', 'FORBIDDEN', 403);
        }
        if (!canTransitionOrder(order.status, nextStatus)) {
            throw conflict(`Order cannot transition from ${order.status} to ${nextStatus}.`, 'INVALID_ORDER_TRANSITION');
        }
        if (nextStatus === 'CANCELLED' || nextStatus === 'FAILED') {
            await releaseOrCommitOrderStock(tx, order, false);
        } else if (
            (nextStatus === 'DELIVERED' || nextStatus === 'COMPLETED')
            && !['DELIVERED', 'COMPLETED'].includes(order.status)
        ) {
            await releaseOrCommitOrderStock(tx, order, true);
        }
        return repository.changeOrderStatus(tx, orderId, nextStatus, new Date());
    })
);

export const listStoreOrders = async (userId, role, storeId, query) => {
    if (role !== 'ADMIN' && !(await repository.findStoreAccess(storeId, userId))) {
        throw unavailable('You are not authorized to view this store’s orders.', 'FORBIDDEN', 403);
    }
    return repository.listOrders({
        where: { storeId, ...(query.status ? { status: query.status } : {}) },
        ...query,
    });
};

export const listFavorites = (userId) => repository.listFavorites(userId);

export const addFavorite = async (userId, productId) => {
    if (!(await repository.findActiveProduct(productId))) throw notFound('Active product not found.', 'PRODUCT_NOT_FOUND');
    await repository.addFavorite(userId, productId);
    return repository.listFavorites(userId);
};

export const removeFavorite = async (userId, productId) => {
    await repository.removeFavorite(userId, productId);
};

export const listFollowedStores = (userId) => repository.listFollowedStores(userId);

export const followStore = async (userId, storeId) => {
    if (!(await repository.findActiveStore(storeId))) throw notFound('Active store not found.', 'STORE_NOT_FOUND');
    await repository.addFollowedStore(userId, storeId);
    return repository.listFollowedStores(userId);
};

export const unfollowStore = async (userId, storeId) => {
    await repository.removeFollowedStore(userId, storeId);
};

export const listWatchlist = (userId) => repository.listWatchlist(userId);

export const addWatchlist = async (userId, data) => {
    if (!(await repository.findWatchlistTarget(data))) throw notFound('The requested watchlist target was not found.', 'WATCHLIST_TARGET_NOT_FOUND');
    return repository.createWatchlist(userId, data);
};

export const updateWatchlist = async (userId, watchlistId, data) => {
    const result = await repository.updateWatchlist(userId, watchlistId, data);
    if (!result.count) throw notFound('Watchlist entry not found.', 'WATCHLIST_NOT_FOUND');
    return repository.listWatchlist(userId);
};

export const removeWatchlist = async (userId, watchlistId) => {
    const result = await repository.deleteWatchlist(userId, watchlistId);
    if (!result.count) throw notFound('Watchlist entry not found.', 'WATCHLIST_NOT_FOUND');
};

export const createReservation = async (userId, input) => {
    const now = new Date();
    return repository.withTransaction(async (tx) => {
        const dealItem = await repository.getDealItemForReservation(tx, input.dealItemId);
        const branch = await repository.getBranchForReservation(tx, input.branchId);
        if (
            !dealItem
            || !branch
            || !branch.isActive
            || branch.storeId !== dealItem.deal.storeId
            || branch.store.status !== 'ACTIVE'
            || dealItem.deal.status !== 'ACTIVE'
            || dealItem.deal.startAt > now
            || dealItem.deal.endAt <= now
            || !dealItem.variant.isActive
            || dealItem.variant.product.status !== 'ACTIVE'
        ) {
            throw unavailable('The deal or branch is not available for reservation.', 'DEAL_UNAVAILABLE');
        }
        const inventory = await repository.getReservationInventory(tx, dealItem.variantId, branch.id);
        if (
            !inventory
            || availableQuantity(inventory.quantity, inventory.reservedQuantity) < input.quantity
            || availableQuantity(dealItem.quantity - dealItem.soldQuantity, dealItem.reservedQuantity) < input.quantity
        ) {
            throw conflict('Insufficient inventory or deal quantity for this reservation.', 'INSUFFICIENT_STOCK');
        }
        if (dealItem.maxPerCustomer != null) {
            const [reservations, orders] = await Promise.all([
                repository.countCustomerReservations(tx, userId, dealItem.id, now),
                repository.countCustomerDealOrders(tx, userId, dealItem.id),
            ]);
            const existing = reservations.reduce((sum, reservation) => sum + reservation.quantity, 0)
                + (orders._sum.quantity ?? 0);
            if (existing + input.quantity > dealItem.maxPerCustomer) {
                throw conflict('The per-customer deal quantity limit would be exceeded.', 'DEAL_CUSTOMER_LIMIT');
            }
        }
        assertCountUpdated(
            await repository.reserveInventoryQuantity(tx, inventory, input.quantity),
            'The inventory was reserved by another request.',
        );
        assertCountUpdated(
            await repository.reserveDealQuantity(tx, dealItem, input.quantity),
            'The deal quantity was reserved by another request.',
        );
        return repository.createReservation(tx, {
            userId,
            storeId: dealItem.deal.storeId,
            branchId: branch.id,
            dealId: dealItem.dealId,
            dealItemId: dealItem.id,
            reservationCode: reservationCode(),
            quantity: input.quantity,
            expiresAt: new Date(now.getTime() + 15 * 60 * 1000),
        });
    });
};

export const listReservations = async (userId, role, query) => {
    return repository.listReservations({
        where: {
            ...(role === 'ADMIN' ? {} : { userId }),
            ...(query.status ? { status: query.status } : {}),
        },
        ...query,
    });
};

export const listStoreReservations = async (userId, role, storeId, query) => {
    if (role !== 'ADMIN' && !(await repository.findStoreAccess(storeId, userId))) {
        throw unavailable('You are not authorized to view this store’s reservations.', 'FORBIDDEN', 403);
    }
    return repository.listStoreReservations({ storeId, ...query });
};

export const getReservation = async (userId, role, reservationId) => {
    let reservation = await repository.getReservation(
        role === 'ADMIN' ? { id: reservationId } : { id: reservationId, userId },
    );
    if (!reservation && role === 'MERCHANT') {
        const access = await repository.findReservationAccess(reservationId, userId);
        if (access) reservation = await repository.getReservation({ id: reservationId });
    }
    if (!reservation) throw notFound('Reservation not found.', 'RESERVATION_NOT_FOUND');
    return reservation;
};

const releaseReservationStock = async (tx, reservation, commit) => {
    const inventoryResult = await tx.inventory.updateMany({
        where: {
            variantId: reservation.dealItem.variantId,
            branchId: reservation.branchId,
            reservedQuantity: { gte: reservation.quantity },
            ...(commit ? { quantity: { gte: reservation.quantity } } : {}),
        },
        data: {
            reservedQuantity: { decrement: reservation.quantity },
            ...(commit ? { quantity: { decrement: reservation.quantity } } : {}),
        },
    });
    if (inventoryResult.count !== 1) throw conflict('Reserved inventory was changed unexpectedly.', 'INVENTORY_RESERVATION_MISMATCH');
    const dealResult = await tx.dealItem.updateMany({
        where: { id: reservation.dealItemId, reservedQuantity: { gte: reservation.quantity } },
        data: {
            reservedQuantity: { decrement: reservation.quantity },
            ...(commit ? { soldQuantity: { increment: reservation.quantity } } : {}),
        },
    });
    if (dealResult.count !== 1) throw conflict('Reserved deal quantity was changed unexpectedly.', 'DEAL_RESERVATION_MISMATCH');
};

export const updateReservationStatus = async (userId, role, reservationId, nextStatus) => (
    repository.withTransaction(async (tx) => {
        const reservation = await repository.getReservationInTransaction(tx, reservationId);
        if (!reservation) throw notFound('Reservation not found.', 'RESERVATION_NOT_FOUND');
        const isCustomer = reservation.userId === userId;
        if (!isCustomer && role !== 'ADMIN') {
            const access = await repository.findReservationAccessInTransaction(tx, reservationId, userId);
            if (!access) throw unavailable('You are not authorized to update this reservation.', 'FORBIDDEN', 403);
        }
        if (isCustomer && nextStatus !== 'CANCELLED') {
            throw unavailable('Customers may only cancel their own reservations.', 'FORBIDDEN', 403);
        }
        if (!canTransitionReservation(reservation.status, nextStatus)) {
            throw conflict(`Reservation cannot transition from ${reservation.status} to ${nextStatus}.`, 'INVALID_RESERVATION_TRANSITION');
        }
        if (nextStatus === 'CANCELLED' || nextStatus === 'REJECTED' || nextStatus === 'EXPIRED') {
            await releaseReservationStock(tx, reservation, false);
        } else if (nextStatus === 'COLLECTED') {
            if (reservation.expiresAt <= new Date()) {
                throw conflict('This reservation has expired.', 'RESERVATION_EXPIRED');
            }
            await releaseReservationStock(tx, reservation, true);
        }
        return repository.transitionReservation(tx, reservationId, nextStatus, new Date());
    })
);

export const expireReservations = async (prismaClient = repository.getPrismaClient(), now = new Date()) => (
    prismaClient.$transaction(async (tx) => {
        const expired = await tx.reservation.findMany({
            where: {
                status: { in: ['PENDING', 'CONFIRMED', 'READY'] },
                expiresAt: { lte: now },
            },
            select: { id: true },
            take: 500,
            orderBy: { expiresAt: 'asc' },
        });
        let count = 0;
        for (const { id } of expired) {
            const reservation = await repository.getReservationInTransaction(tx, id);
            if (!reservation || !canTransitionReservation(reservation.status, 'EXPIRED')) continue;
            const changed = await tx.reservation.updateMany({
                where: {
                    id,
                    status: reservation.status,
                    expiresAt: { lte: now },
                },
                data: { status: 'EXPIRED' },
            });
            if (!changed.count) continue;
            await releaseReservationStock(tx, reservation, false);
            count += 1;
        }
        return count;
    }, { isolationLevel: 'Serializable' })
);

