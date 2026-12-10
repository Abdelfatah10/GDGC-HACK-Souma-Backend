import prisma from '../../config/prisma.js';

export const findPublicDeal = (dealId, now) => prisma.deal.findFirst({
    where: {
        id: dealId,
        status: 'ACTIVE',
        startAt: { lte: now },
        endAt: { gt: now },
        store: { status: 'ACTIVE' },
    },
    select: { id: true },
});

export const findRecentDealView = (dealId, sessionId, since) => prisma.dealView.findFirst({
    where: { dealId, sessionId, viewedAt: { gte: since } },
    select: { id: true },
});

export const createDealView = (data) => prisma.dealView.create({ data });

export const findRecentDealClick = (dealId, sessionId, since) => prisma.dealClick.findFirst({
    where: { dealId, sessionId, clickedAt: { gte: since } },
    select: { id: true },
});

export const createDealClick = (data) => prisma.dealClick.create({ data });

export const findMerchant = (userId) => prisma.merchant.findUnique({
    where: { userId },
    select: { id: true },
});

export const listMerchantStores = (merchantId) => prisma.store.findMany({
    where: { merchantId },
    select: { id: true, name: true, status: true },
    orderBy: { name: 'asc' },
});

export const listAllStores = () => prisma.store.findMany({
    select: { id: true, name: true, status: true },
    orderBy: { name: 'asc' },
});

export const listStoresByIds = (ids) => prisma.store.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true, status: true },
});

export const aggregateOrders = (storeIds, from, to) => prisma.order.aggregate({
    where: {
        storeId: { in: storeIds },
        createdAt: { gte: from, lt: to },
    },
    _count: { _all: true },
    _sum: { subtotal: true, discount: true, deliveryFee: true, total: true },
});

export const aggregateSettledOrders = (storeIds, from, to) => prisma.order.aggregate({
    where: {
        storeId: { in: storeIds },
        status: { in: ['DELIVERED', 'COMPLETED'] },
        createdAt: { gte: from, lt: to },
    },
    _sum: { total: true },
});

export const groupOrdersByStore = (storeIds, from, to) => prisma.order.groupBy({
    by: ['storeId'],
    where: {
        storeId: { in: storeIds },
        createdAt: { gte: from, lt: to },
    },
    _count: { _all: true },
    _sum: { total: true },
});

export const groupOrdersByStatus = (storeIds, from, to) => prisma.order.groupBy({
    by: ['status'],
    where: {
        storeId: { in: storeIds },
        createdAt: { gte: from, lt: to },
    },
    _count: { _all: true },
});

export const countDealViews = (storeIds, from, to) => prisma.dealView.count({
    where: {
        deal: { storeId: { in: storeIds } },
        viewedAt: { gte: from, lt: to },
    },
});

export const countDealClicks = (storeIds, from, to) => prisma.dealClick.count({
    where: {
        deal: { storeId: { in: storeIds } },
        clickedAt: { gte: from, lt: to },
    },
});

export const topSellingVariants = (storeIds, from, to) => prisma.orderItem.groupBy({
    by: ['variantId', 'productName', 'variantName', 'sku'],
    where: {
        order: {
            storeId: { in: storeIds },
            status: { in: ['DELIVERED', 'COMPLETED'] },
            createdAt: { gte: from, lt: to },
        },
    },
    _sum: { quantity: true, total: true },
    orderBy: { _sum: { quantity: 'desc' } },
    take: 10,
});

export const dealViewGroups = (storeIds, from, to) => prisma.dealView.groupBy({
    by: ['dealId'],
    where: {
        deal: { storeId: { in: storeIds } },
        viewedAt: { gte: from, lt: to },
    },
    _count: { _all: true },
});

export const dealClickGroups = (storeIds, from, to) => prisma.dealClick.groupBy({
    by: ['dealId'],
    where: {
        deal: { storeId: { in: storeIds } },
        clickedAt: { gte: from, lt: to },
    },
    _count: { _all: true },
});

export const findDealsByIds = (ids) => prisma.deal.findMany({
    where: { id: { in: ids } },
    select: { id: true, title: true, campaignId: true, status: true },
});

