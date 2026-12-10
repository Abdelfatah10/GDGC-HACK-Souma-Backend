import prisma from '../../config/prisma.js';

const cartInclude = {
    items: {
        include: {
            variant: { include: { product: true } },
            dealItem: { include: { deal: { include: { store: true } } } },
        },
        orderBy: { createdAt: 'asc' },
    },
};

const orderInclude = {
    store: { select: { id: true, name: true, slug: true } },
    branch: { select: { id: true, name: true, address: true } },
    address: true,
    items: true,
    coupon: { select: { id: true, code: true } },
};

export const ensureActiveCart = async (userId) => {
    const cart = await prisma.cart.upsert({
        where: { userId },
        create: { userId },
        update: {},
    });
    if (cart.status !== 'ACTIVE') {
        return prisma.cart.update({
            where: { id: cart.id },
            data: { status: 'ACTIVE' },
        });
    }
    return cart;
};

export const findCart = (userId) => prisma.cart.findUnique({
    where: { userId },
    include: cartInclude,
});

export const findVariantForCart = (variantId) => prisma.productVariant.findFirst({
    where: {
        id: variantId,
        isActive: true,
        product: { status: 'ACTIVE' },
        inventories: {
            some: {
                branch: { isActive: true, store: { status: 'ACTIVE' } },
            },
        },
    },
    select: { id: true },
});

export const findDealItemForCart = (dealItemId, variantId, now) => prisma.dealItem.findFirst({
    where: {
        id: dealItemId,
        variantId,
        deal: {
            status: 'ACTIVE',
            startAt: { lte: now },
            endAt: { gt: now },
            store: { status: 'ACTIVE' },
        },
    },
    select: { id: true },
});

export const findMatchingCartItem = (cartId, variantId, dealItemId) => (
    prisma.cartItem.findFirst({
        where: { cartId, variantId, dealItemId: dealItemId ?? null },
        select: { id: true, quantity: true },
    })
);

export const updateCartItem = (id, quantity) => prisma.cartItem.update({
    where: { id },
    data: { quantity },
});

export const createCartItem = (data) => prisma.cartItem.create({ data });

export const updateOwnedCartItem = (userId, itemId, quantity) => prisma.cartItem.updateMany({
    where: { id: itemId, cart: { userId, status: 'ACTIVE' } },
    data: { quantity },
});

export const deleteOwnedCartItem = (userId, itemId) => prisma.cartItem.deleteMany({
    where: { id: itemId, cart: { userId, status: 'ACTIVE' } },
});

export const findExistingIdempotentOrders = (userId, key) => prisma.order.findMany({
    where: { userId, idempotencyKey: key },
    include: orderInclude,
    orderBy: { createdAt: 'asc' },
});

export const getOrder = (where) => prisma.order.findFirst({
    where,
    include: orderInclude,
});

export const listOrders = async ({ where, page, limit }) => {
    const [orders, total] = await Promise.all([
        prisma.order.findMany({
            where,
            include: orderInclude,
            orderBy: { createdAt: 'desc' },
            skip: (page - 1) * limit,
            take: limit,
        }),
        prisma.order.count({ where }),
    ]);
    return { orders, total, page, limit };
};

export const findStoreAccess = (storeId, userId) => prisma.store.findFirst({
    where: {
        id: storeId,
        OR: [
            { merchant: { userId } },
            { employees: { some: { userId } } },
        ],
    },
    select: { id: true },
});

export const findAddress = (userId, addressId) => prisma.address.findFirst({
    where: { id: addressId, userId },
    select: { id: true },
});

export const getCartForCheckout = (tx, userId) => tx.cart.findUnique({
    where: { userId },
    include: cartInclude,
});

export const findInventoryForCheckout = (tx, variantId, branchId) => tx.inventory.findFirst({
    where: {
        variantId,
        branchId,
        branch: { isActive: true, store: { status: 'ACTIVE' } },
        variant: { isActive: true, product: { status: 'ACTIVE' } },
    },
    include: {
        branch: { include: { store: true } },
        variant: { include: { product: true } },
    },
});

export const findAvailableInventories = (tx, variantId) => tx.inventory.findMany({
    where: {
        variantId,
        branch: { isActive: true, store: { status: 'ACTIVE' } },
        variant: { isActive: true, product: { status: 'ACTIVE' } },
    },
    include: { branch: { include: { store: true } } },
});

export const getAddressInTransaction = (tx, userId, addressId) => tx.address.findFirst({
    where: { id: addressId, userId },
});

export const findCoupon = (tx, code) => tx.coupon.findUnique({
    where: { code },
    include: { campaign: true },
});

export const reserveInventoryQuantity = (tx, inventory, quantity) => tx.inventory.updateMany({
    where: {
        id: inventory.id,
        quantity: { gte: quantity },
        reservedQuantity: { lte: inventory.quantity - quantity },
    },
    data: { reservedQuantity: { increment: quantity } },
});

export const reserveDealQuantity = (tx, dealItem, quantity) => tx.dealItem.updateMany({
    where: {
        id: dealItem.id,
        quantity: { gte: quantity },
        reservedQuantity: { lte: dealItem.quantity - dealItem.soldQuantity - quantity },
        soldQuantity: { lte: dealItem.quantity - quantity },
    },
    data: { reservedQuantity: { increment: quantity } },
});

export const markCartConverted = (tx, cartId) => tx.cart.update({
    where: { id: cartId },
    data: { status: 'CONVERTED' },
});

export const clearCartItems = (tx, cartId) => tx.cartItem.deleteMany({ where: { cartId } });

export const createOrder = (tx, data) => tx.order.create({
    data,
    include: orderInclude,
});

export const createOrderItems = (tx, orderId, items) => tx.orderItem.createMany({
    data: items.map((item) => ({ ...item, orderId })),
});

export const updateOrderCoupon = (tx, orderId, couponId, discount) => tx.order.update({
    where: { id: orderId },
    data: {
        couponId,
        discount,
        total: { decrement: discount },
    },
    include: orderInclude,
});

export const getOrderInTransaction = (tx, orderId) => tx.order.findUnique({
    where: { id: orderId },
    include: { items: true },
});

export const changeOrderStatus = (tx, orderId, status, now) => tx.order.update({
    where: { id: orderId },
    data: {
        status,
        ...(status === 'CONFIRMED' ? { confirmedAt: now } : {}),
        ...(status === 'COMPLETED' ? { completedAt: now } : {}),
        ...(status === 'CANCELLED' ? { cancelledAt: now } : {}),
    },
    include: orderInclude,
});

export const findOrderAccess = (orderId, userId) => prisma.order.findFirst({
    where: { id: orderId, store: { OR: [{ merchant: { userId } }, { employees: { some: { userId } } }] } },
    select: { id: true },
});

export const findOrderAccessInTransaction = (tx, orderId, userId) => tx.order.findFirst({
    where: {
        id: orderId,
        store: { OR: [{ merchant: { userId } }, { employees: { some: { userId } } }] },
    },
    select: { id: true },
});

export const listFavorites = (userId) => prisma.favorite.findMany({
    where: { userId },
    include: { product: { include: { images: { orderBy: { sortOrder: 'asc' }, take: 1 } } } },
    orderBy: { createdAt: 'desc' },
});

export const addFavorite = (userId, productId) => prisma.favorite.upsert({
    where: { userId_productId: { userId, productId } },
    create: { userId, productId },
    update: {},
});

export const removeFavorite = (userId, productId) => prisma.favorite.deleteMany({
    where: { userId, productId },
});

export const listFollowedStores = (userId) => prisma.followedStore.findMany({
    where: { userId },
    include: { store: { select: { id: true, name: true, slug: true, logo: true, status: true } } },
    orderBy: { createdAt: 'desc' },
});

export const addFollowedStore = (userId, storeId) => prisma.followedStore.upsert({
    where: { userId_storeId: { userId, storeId } },
    create: { userId, storeId },
    update: {},
});

export const removeFollowedStore = (userId, storeId) => prisma.followedStore.deleteMany({
    where: { userId, storeId },
});

export const findActiveProduct = (productId) => prisma.product.findFirst({
    where: { id: productId, status: 'ACTIVE' },
    select: { id: true },
});

export const findActiveStore = (storeId) => prisma.store.findFirst({
    where: { id: storeId, status: 'ACTIVE' },
    select: { id: true },
});

export const listWatchlist = (userId) => prisma.watchlist.findMany({
    where: { userId },
    include: {
        product: { select: { id: true, name: true, slug: true } },
        variant: { select: { id: true, name: true, sku: true } },
        category: { select: { id: true, name: true, slug: true } },
    },
    orderBy: { createdAt: 'desc' },
});

export const createWatchlist = (userId, data) => prisma.watchlist.create({
    data: { ...data, userId },
});

export const updateWatchlist = (userId, watchlistId, data) => prisma.watchlist.updateMany({
    where: { id: watchlistId, userId },
    data,
});

export const deleteWatchlist = (userId, watchlistId) => prisma.watchlist.deleteMany({
    where: { id: watchlistId, userId },
});

export const findWatchlistTarget = (data) => {
    if (data.productId) return prisma.product.findFirst({ where: { id: data.productId, status: 'ACTIVE' }, select: { id: true } });
    if (data.variantId) return prisma.productVariant.findFirst({ where: { id: data.variantId, isActive: true, product: { status: 'ACTIVE' } }, select: { id: true } });
    return prisma.category.findFirst({ where: { id: data.categoryId, isActive: true }, select: { id: true } });
};

export const createReservation = (tx, data) => tx.reservation.create({ data });

export const getDealItemForReservation = (tx, dealItemId) => tx.dealItem.findUnique({
    where: { id: dealItemId },
    include: {
        deal: { include: { store: true } },
        variant: { include: { product: true } },
    },
});

export const getBranchForReservation = (tx, branchId) => tx.storeBranch.findUnique({
    where: { id: branchId },
    include: { store: true },
});

export const getReservationInventory = (tx, variantId, branchId) => tx.inventory.findUnique({
    where: { variantId_branchId: { variantId, branchId } },
});

export const countCustomerReservations = (tx, userId, dealItemId, now) => tx.reservation.findMany({
    where: {
        userId,
        dealItemId,
        status: { in: ['PENDING', 'CONFIRMED', 'READY'] },
        expiresAt: { gt: now },
    },
    select: { quantity: true },
});

export const countCustomerDealOrders = (tx, userId, dealItemId) => tx.orderItem.aggregate({
    where: {
        dealItemId,
        order: { userId, status: { notIn: ['CANCELLED', 'FAILED', 'REFUNDED'] } },
    },
    _sum: { quantity: true },
});

export const getReservation = (where) => prisma.reservation.findFirst({
    where,
    include: { store: { select: { id: true, name: true } }, deal: true, dealItem: true, branch: true },
});

export const listReservations = async ({ where, page, limit }) => {
    const [reservations, total] = await Promise.all([
        prisma.reservation.findMany({
            where,
            include: { store: { select: { id: true, name: true } }, deal: true, dealItem: true, branch: true },
            orderBy: { createdAt: 'desc' },
            skip: (page - 1) * limit,
            take: limit,
        }),
        prisma.reservation.count({ where }),
    ]);
    return { reservations, total, page, limit };
};

export const listStoreReservations = async ({ storeId, page, limit, status }) => {
    const where = { storeId, ...(status ? { status } : {}) };
    const [reservations, total] = await Promise.all([
        prisma.reservation.findMany({
            where,
            include: { store: { select: { id: true, name: true } }, deal: true, dealItem: true, branch: true },
            orderBy: { createdAt: 'desc' },
            skip: (page - 1) * limit,
            take: limit,
        }),
        prisma.reservation.count({ where }),
    ]);
    return { reservations, total, page, limit };
};

export const getReservationInTransaction = (tx, reservationId) => tx.reservation.findUnique({
    where: { id: reservationId },
    include: { dealItem: true },
});

export const transitionReservation = (tx, reservationId, status, now) => tx.reservation.update({
    where: { id: reservationId },
    data: { status, ...(status === 'COLLECTED' ? { collectedAt: now } : {}) },
});

export const findReservationAccess = (reservationId, userId) => prisma.reservation.findFirst({
    where: {
        id: reservationId,
        store: { OR: [{ merchant: { userId } }, { employees: { some: { userId } } }] },
    },
    select: { id: true },
});

export const findReservationAccessInTransaction = (tx, reservationId, userId) => tx.reservation.findFirst({
    where: {
        id: reservationId,
        store: { OR: [{ merchant: { userId } }, { employees: { some: { userId } } }] },
    },
    select: { id: true },
});

export const withTransaction = (callback, options = {}) => prisma.$transaction(callback, {
    isolationLevel: 'Serializable',
    ...options,
});

export const getPrismaClient = () => prisma;

