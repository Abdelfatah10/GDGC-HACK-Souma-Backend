import prisma from '../../config/prisma.js';

const dealInclude = {
    store: { select: { id: true, name: true, slug: true, status: true } },
    campaign: { select: { id: true, name: true, status: true, startAt: true, endAt: true } },
    items: {
        include: {
            variant: {
                select: {
                    id: true,
                    name: true,
                    sku: true,
                    product: { select: { id: true, name: true, slug: true, status: true } },
                },
            },
        },
    },
};
const publicDealInclude = {
    ...dealInclude,
    items: {
        where: { variant: { isActive: true, product: { status: 'ACTIVE' } } },
        include: {
            variant: {
                select: {
                    id: true,
                    name: true,
                    sku: true,
                    product: { select: { id: true, name: true, slug: true, status: true } },
                },
            },
        },
    },
};

export const listDeals = ({ page, limit, storeId, campaignId, type, status, q, now, publicOnly }) => prisma.deal.findMany({
    where: {
        ...(publicOnly ? {
            status: 'ACTIVE',
            startAt: { lte: now },
            endAt: { gt: now },
            store: { status: 'ACTIVE' },
            items: { some: { variant: { isActive: true, product: { status: 'ACTIVE' } } } },
            AND: [{
                OR: [
                    { campaignId: null },
                    { campaign: { status: 'ACTIVE', startAt: { lte: now }, endAt: { gt: now } } },
                ],
            }],
        } : {}),
        ...(storeId ? { storeId } : {}),
        ...(campaignId ? { campaignId } : {}),
        ...(type ? { type } : {}),
        ...(!publicOnly && status ? { status } : {}),
        ...(q ? { OR: [{ title: { contains: q, mode: 'insensitive' } }, { description: { contains: q, mode: 'insensitive' } }] } : {}),
    },
    include: publicOnly ? publicDealInclude : dealInclude,
    orderBy: [{ startAt: 'asc' }, { createdAt: 'desc' }],
    skip: (page - 1) * limit,
    take: limit,
});
export const withSerializableTransaction = async (operation) => {
    for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
            return await prisma.$transaction(operation, { isolationLevel: 'Serializable' });
        } catch (error) {
            if (error?.code !== 'P2034' || attempt === 2) throw error;
        }
    }
    throw new Error('Serializable transaction retry limit exceeded.');
};

export const countDeals = ({ storeId, campaignId, type, status, q, now, publicOnly }) => prisma.deal.count({
    where: {
        ...(publicOnly ? {
            status: 'ACTIVE',
            startAt: { lte: now },
            endAt: { gt: now },
            store: { status: 'ACTIVE' },
            items: { some: { variant: { isActive: true, product: { status: 'ACTIVE' } } } },
            AND: [{
                OR: [
                    { campaignId: null },
                    { campaign: { status: 'ACTIVE', startAt: { lte: now }, endAt: { gt: now } } },
                ],
            }],
        } : {}),
        ...(storeId ? { storeId } : {}),
        ...(campaignId ? { campaignId } : {}),
        ...(type ? { type } : {}),
        ...(!publicOnly && status ? { status } : {}),
        ...(q ? { OR: [{ title: { contains: q, mode: 'insensitive' } }, { description: { contains: q, mode: 'insensitive' } }] } : {}),
    },
});

export const findDeal = (dealId, client = prisma) => client.deal.findUnique({
    where: { id: dealId },
    include: dealInclude,
});
export const findPublicDeal = (dealId, now) => prisma.deal.findFirst({
    where: {
        id: dealId,
        status: 'ACTIVE',
        startAt: { lte: now },
        endAt: { gt: now },
        store: { status: 'ACTIVE' },
        items: { some: { variant: { isActive: true, product: { status: 'ACTIVE' } } } },
        AND: [{
            OR: [
                { campaignId: null },
                { campaign: { status: 'ACTIVE', startAt: { lte: now }, endAt: { gt: now } } },
            ],
        }],
    },
    include: publicDealInclude,
});

export const findCampaign = (campaignId, client = prisma) => client.campaign.findUnique({ where: { id: campaignId } });
export const createDeal = async (tx, data) => {
    const { items, ...dealData } = data;
    const deal = await tx.deal.create({ data: dealData });
    await tx.dealItem.createMany({
        data: items.map((item) => ({
            dealId: deal.id,
            variantId: item.variantId,
            originalPrice: item.originalPrice,
            dealPrice: item.dealPrice,
            quantity: item.quantity,
            maxPerCustomer: item.maxPerCustomer ?? null,
        })),
    });
    return tx.deal.findUnique({ where: { id: deal.id }, include: dealInclude });
};
export const updateDeal = (dealId, data, client = prisma) => client.deal.update({
    where: { id: dealId },
    data,
    include: dealInclude,
});
export const updateDealStatus = (dealId, status, client = prisma) => client.deal.update({
    where: { id: dealId },
    data: { status },
    include: dealInclude,
});
export const transitionDealStatus = async (dealId, fromStatuses, status, extraData = {}) => {
    const updated = await prisma.deal.updateMany({
        where: { id: dealId, status: { in: fromStatuses } },
        data: { status, ...extraData },
    });
    if (updated.count !== 1) return null;
    return prisma.deal.findUnique({ where: { id: dealId }, include: dealInclude });
};
export const expireEndedDeals = (now) => prisma.deal.updateMany({
    where: {
        endAt: { lte: now },
        status: { in: ['DRAFT', 'PENDING_REVIEW', 'ACTIVE', 'PAUSED', 'REJECTED'] },
    },
    data: { status: 'EXPIRED' },
});
export const createDealItem = (data, client = prisma) => client.dealItem.create({
    data,
    include: { variant: { select: { id: true, name: true, sku: true } } },
});
export const findDealItem = (itemId, client = prisma) => client.dealItem.findUnique({ where: { id: itemId } });
export const updateDealItem = (itemId, data, client = prisma) => client.dealItem.update({
    where: { id: itemId },
    data,
});
export const deleteDealItem = (itemId, client = prisma) => client.dealItem.delete({ where: { id: itemId } });
export const findStoreVariantInventories = (storeId, variantIds, client = prisma) => client.inventory.findMany({
    where: {
        variantId: { in: variantIds },
        branch: { storeId, isActive: true, store: { status: 'ACTIVE' } },
        variant: { isActive: true, product: { status: 'ACTIVE' } },
    },
    select: {
        variantId: true,
        quantity: true,
        reservedQuantity: true,
        sellingPrice: true,
        minimumPrice: true,
    },
});
export const latestVariantPrices = (variantIds, client = prisma) => client.priceHistory.findMany({
    where: { variantId: { in: variantIds } },
    orderBy: [{ variantId: 'asc' }, { recordedAt: 'desc' }, { id: 'desc' }],
    distinct: ['variantId'],
    select: { variantId: true, price: true },
});
export const findStoreDealAllocations = (storeId, variantIds, now, client = prisma) => client.dealItem.findMany({
    where: {
        variantId: { in: variantIds },
        deal: {
            storeId,
            endAt: { gt: now },
            status: { notIn: ['CANCELLED', 'EXPIRED', 'SOLD_OUT'] },
        },
    },
    select: {
        variantId: true,
        dealId: true,
        quantity: true,
        soldQuantity: true,
        reservedQuantity: true,
    },
});

export const listCampaigns = ({ page, limit, storeId, now, publicOnly }) => prisma.campaign.findMany({
    where: {
        ...(publicOnly ? {
            status: 'ACTIVE',
            startAt: { lte: now },
            endAt: { gt: now },
            store: { status: 'ACTIVE' },
        } : {}),
        ...(storeId ? { storeId } : {}),
    },
    include: {
        store: { select: { id: true, name: true, slug: true } },
        deals: {
            where: publicOnly ? {
                status: 'ACTIVE',
                startAt: { lte: now },
                endAt: { gt: now },
                items: { some: { variant: { isActive: true, product: { status: 'ACTIVE' } } } },
            } : undefined,
            select: { id: true, title: true, status: true },
        },
    },
    orderBy: [{ startAt: 'asc' }, { createdAt: 'desc' }],
    skip: (page - 1) * limit,
    take: limit,
});
export const countCampaigns = ({ storeId, now, publicOnly }) => prisma.campaign.count({
    where: {
        ...(publicOnly ? {
            status: 'ACTIVE',
            startAt: { lte: now },
            endAt: { gt: now },
            store: { status: 'ACTIVE' },
        } : {}),
        ...(storeId ? { storeId } : {}),
    },
});
export const findCampaignWithDeals = (campaignId) => prisma.campaign.findUnique({
    where: { id: campaignId },
    include: { deals: { select: { id: true, startAt: true, endAt: true, status: true } } },
});
export const createCampaign = (data) => prisma.campaign.create({
    data,
    include: { deals: true },
});
export const updateCampaign = (campaignId, data) => prisma.campaign.update({
    where: { id: campaignId },
    data,
    include: { deals: true },
});
export const updateCampaignStatus = (campaignId, status) => prisma.$transaction(async (tx) => {
    const campaign = await tx.campaign.update({
        where: { id: campaignId },
        data: { status },
    });
    if (status === 'CANCELLED') {
        await tx.deal.updateMany({
            where: {
                campaignId,
                status: { notIn: ['CANCELLED', 'EXPIRED', 'SOLD_OUT'] },
            },
            data: { status: 'CANCELLED' },
        });
    }
    return tx.campaign.findUnique({
        where: { id: campaign.id },
        include: { deals: true },
    });
});

export const createCoupon = (data) => prisma.coupon.create({ data });
export const findCoupon = (couponId) => prisma.coupon.findUnique({
    where: { id: couponId },
    include: { campaign: { select: { id: true, storeId: true, name: true } } },
});
export const updateCoupon = async (couponId, data) => {
    if (data.usageLimit !== undefined && data.usageLimit !== null) {
        const result = await prisma.coupon.updateMany({
            where: { id: couponId, usedCount: { lte: data.usageLimit } },
            data,
        });
        if (result.count !== 1) return null;
        return prisma.coupon.findUnique({ where: { id: couponId } });
    }
    return prisma.coupon.update({ where: { id: couponId }, data });
};
export const listCoupons = ({ page, limit, storeId, campaignId }) => prisma.coupon.findMany({
    where: { ...(storeId ? { storeId } : {}), ...(campaignId ? { campaignId } : {}) },
    select: {
        id: true, storeId: true, campaignId: true, code: true, discountType: true,
        discountValue: true, minimumOrderAmount: true, maximumDiscount: true,
        usageLimit: true, usagePerCustomer: true, usedCount: true, startAt: true,
        endAt: true, isActive: true, createdAt: true,
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    skip: (page - 1) * limit,
    take: limit,
});
export const countCoupons = ({ storeId, campaignId }) => prisma.coupon.count({
    where: { ...(storeId ? { storeId } : {}), ...(campaignId ? { campaignId } : {}) },
});

export const listBanners = ({ page, limit, storeId, publicOnly, now }) => prisma.banner.findMany({
    where: {
        ...(publicOnly ? {
            isActive: true,
            AND: [
                { OR: [{ startAt: null }, { startAt: { lte: now } }] },
                { OR: [{ endAt: null }, { endAt: { gt: now } }] },
                { OR: [{ storeId: null }, { store: { status: 'ACTIVE' } }] },
            ],
        } : {}),
        ...(storeId ? { storeId } : {}),
    },
    include: { store: { select: { id: true, name: true, slug: true } } },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    skip: (page - 1) * limit,
    take: limit,
});
export const countBanners = ({ storeId, publicOnly, now }) => prisma.banner.count({
    where: {
        ...(publicOnly ? {
            isActive: true,
            AND: [
                { OR: [{ startAt: null }, { startAt: { lte: now } }] },
                { OR: [{ endAt: null }, { endAt: { gt: now } }] },
                { OR: [{ storeId: null }, { store: { status: 'ACTIVE' } }] },
            ],
        } : {}),
        ...(storeId ? { storeId } : {}),
    },
});
export const findBanner = (bannerId) => prisma.banner.findUnique({ where: { id: bannerId } });
export const createBanner = (data) => prisma.banner.create({
    data,
    include: { store: { select: { id: true, name: true, slug: true } } },
});
export const updateBanner = (bannerId, data) => prisma.banner.update({
    where: { id: bannerId },
    data,
    include: { store: { select: { id: true, name: true, slug: true } } },
});
export const deleteBanner = (bannerId) => prisma.banner.delete({ where: { id: bannerId } });
