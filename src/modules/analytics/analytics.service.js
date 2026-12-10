import { createHmac } from 'node:crypto';
import { ENV } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { assertStoreAccess } from '../../utils/store-authorization.js';
import * as analyticsRepository from './analytics.repository.js';

const SESSION_WINDOW_MS = 24 * 60 * 60 * 1000;

const createSessionId = ({ ip, userAgent, now }) => {
    const day = Math.floor(now.getTime() / SESSION_WINDOW_MS);
    return createHmac('sha256', ENV.JWT_ACCESS_SECRET)
        .update(`${ip || 'unknown'}|${userAgent || 'unknown'}|${day}`)
        .digest('hex');
};

const decimalToNumber = (value) => Number(value || 0);

const resolveStoreIds = async (user, requestedStoreId) => {
    if (requestedStoreId) {
        await assertStoreAccess(user, requestedStoreId, 'VIEW_ANALYTICS');
        return [requestedStoreId];
    }

    if (user.role === 'ADMIN') {
        return (await analyticsRepository.listAllStores()).map(({ id }) => id);
    }

    const merchant = await analyticsRepository.findMerchant(user.id);
    if (!merchant) {
        throw new AppError(
            'A storeId is required for employee analytics access.',
            403,
            'STORE_ACCESS_DENIED',
        );
    }

    return (await analyticsRepository.listMerchantStores(merchant.id)).map(({ id }) => id);
};

const ensureTrackableDeal = async (dealId, now) => {
    const deal = await analyticsRepository.findPublicDeal(dealId, now);
    if (!deal) {
        throw new AppError('Deal not found.', 404, 'DEAL_NOT_FOUND');
    }
};

const recordEvent = async ({
    kind,
    dealId,
    userId,
    ip,
    userAgent,
    source,
    now = new Date(),
}) => {
    await ensureTrackableDeal(dealId, now);
    const sessionId = createSessionId({ ip, userAgent, now });
    const since = new Date(now.getTime() - SESSION_WINDOW_MS);
    const findRecent = kind === 'view'
        ? analyticsRepository.findRecentDealView
        : analyticsRepository.findRecentDealClick;
    const create = kind === 'view'
        ? analyticsRepository.createDealView
        : analyticsRepository.createDealClick;
    const existing = await findRecent(dealId, sessionId, since);
    if (existing) {
        return { recorded: false };
    }

    try {
        await create({
            dealId,
            userId,
            sessionId,
            source,
            ...(kind === 'view' ? { viewedAt: now } : { clickedAt: now }),
        });
        return { recorded: true };
    } catch (error) {
        if (error?.code === 'P2002') {
            return { recorded: false };
        }
        throw error;
    }
};

export const recordDealView = (input) => recordEvent({ ...input, kind: 'view' });
export const recordDealClick = (input) => recordEvent({ ...input, kind: 'click' });

export const getDashboard = async ({ user, storeId, from, to }) => {
    const end = to || new Date();
    const start = from || new Date(end.getTime() - 30 * SESSION_WINDOW_MS);
    if (start >= end) {
        throw new AppError('The analytics date range is invalid.', 400, 'INVALID_DATE_RANGE');
    }

    const storeIds = await resolveStoreIds(user, storeId);
    if (storeIds.length === 0) {
        return {
            period: { from: start, to: end },
            totals: {
                orderCount: 0,
                settledRevenue: 0,
                dealViews: 0,
                dealClicks: 0,
                conversionRate: 0,
            },
            ordersByStatus: [],
            storePerformance: [],
            topProducts: [],
            campaignPerformance: [],
        };
    }

    const [
        orders,
        settledOrders,
        ordersByStatus,
        storeOrders,
        dealViews,
        dealClicks,
        topProducts,
        viewGroups,
        clickGroups,
    ] = await Promise.all([
        analyticsRepository.aggregateOrders(storeIds, start, end),
        analyticsRepository.aggregateSettledOrders(storeIds, start, end),
        analyticsRepository.groupOrdersByStatus(storeIds, start, end),
        analyticsRepository.groupOrdersByStore(storeIds, start, end),
        analyticsRepository.countDealViews(storeIds, start, end),
        analyticsRepository.countDealClicks(storeIds, start, end),
        analyticsRepository.topSellingVariants(storeIds, start, end),
        analyticsRepository.dealViewGroups(storeIds, start, end),
        analyticsRepository.dealClickGroups(storeIds, start, end),
    ]);

    const deals = await analyticsRepository.findDealsByIds([
        ...new Set([
            ...viewGroups.map(({ dealId }) => dealId),
            ...clickGroups.map(({ dealId }) => dealId),
        ]),
    ]);
    const dealById = new Map(deals.map((deal) => [deal.id, deal]));
    const campaignMetrics = new Map();
    for (const [groups, metric] of [[viewGroups, 'views'], [clickGroups, 'clicks']]) {
        for (const group of groups) {
            const deal = dealById.get(group.dealId);
            if (!deal?.campaignId) {
                continue;
            }
            const current = campaignMetrics.get(deal.campaignId) || {
                campaignId: deal.campaignId,
                views: 0,
                clicks: 0,
            };
            current[metric] += group._count._all;
            campaignMetrics.set(deal.campaignId, current);
        }
    }

    const orderCount = orders._count._all;
    const completedOrderCount = ordersByStatus
        .filter(({ status }) => status === 'DELIVERED' || status === 'COMPLETED')
        .reduce((count, row) => count + row._count._all, 0);
    const storeNames = new Map(
        (await analyticsRepository.listStoresByIds(storeIds)).map((store) => [store.id, store.name]),
    );

    return {
        period: { from: start, to: end },
        totals: {
            orderCount,
            settledRevenue: decimalToNumber(settledOrders._sum.total),
            dealViews,
            dealClicks,
            conversionRate: dealClicks === 0
                ? 0
                : Number(((completedOrderCount / dealClicks) * 100).toFixed(2)),
        },
        ordersByStatus: ordersByStatus.map(({ status, _count }) => ({
            status,
            count: _count._all,
        })),
        storePerformance: storeOrders.map((row) => ({
            storeId: row.storeId,
            storeName: storeNames.get(row.storeId) || null,
            orderCount: row._count._all,
        })),
        topProducts: topProducts.map((row) => ({
            variantId: row.variantId,
            productName: row.productName,
            variantName: row.variantName,
            sku: row.sku,
            quantitySold: row._sum.quantity || 0,
            revenue: decimalToNumber(row._sum.total),
        })),
        campaignPerformance: [...campaignMetrics.values()],
    };
};
