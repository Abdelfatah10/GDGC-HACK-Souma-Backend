import { randomUUID } from 'node:crypto';
import { AppError } from '../../utils/AppError.js';
import { assertStoreAccess } from '../../utils/store-authorization.js';
import * as repository from './deals.repository.js';
import { validateCouponForOrder } from './coupon.service.js';
export { reserveCouponUsage } from './coupon.service.js';

const notFound = (message, code) => new AppError(message, 404, code);
const conflict = (message, code) => new AppError(message, 409, code);
const invalid = (message, code) => new AppError(message, 422, code);
const numeric = (value) => Number(value);
const slugify = (value) => value.normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 160);
const translateUniqueError = (error, entity) => {
    if (error?.code === 'P2002') {
        throw conflict(`${entity} already exists.`, `${entity.toUpperCase()}_CONFLICT`);
    }
    if (error?.code === 'P2003') {
        throw conflict(`${entity} is in use and cannot be changed.`, `${entity.toUpperCase()}_IN_USE`);
    }
    throw error;
};

const authorizeStore = (user, storeId, permission) => assertStoreAccess(user, storeId, permission);

const getDealForStoreManager = async (user, dealId) => {
    const deal = await repository.findDeal(dealId);
    if (!deal) throw notFound('Deal not found.', 'DEAL_NOT_FOUND');
    await authorizeStore(user, deal.storeId, 'MANAGE_STORE');
    return deal;
};

const getCampaignForStoreManager = async (user, campaignId) => {
    const campaign = await repository.findCampaign(campaignId);
    if (!campaign) throw notFound('Campaign not found.', 'CAMPAIGN_NOT_FOUND');
    await authorizeStore(user, campaign.storeId, 'MANAGE_STORE');
    return campaign;
};

const getCouponForStoreManager = async (user, couponId) => {
    const coupon = await repository.findCoupon(couponId);
    if (!coupon) throw notFound('Coupon not found.', 'COUPON_NOT_FOUND');
    const storeId = coupon.storeId ?? coupon.campaign?.storeId;
    if (!storeId) throw conflict('Coupon has no valid store scope.', 'COUPON_SCOPE_INVALID');
    await authorizeStore(user, storeId, 'MANAGE_STORE');
    return { coupon, storeId };
};

const loadPricingData = async (storeId, variantIds, client) => {
    const [inventories, histories, allocations] = await Promise.all([
        repository.findStoreVariantInventories(storeId, variantIds, client),
        repository.latestVariantPrices(variantIds, client),
        repository.findStoreDealAllocations(storeId, variantIds, new Date(), client),
    ]);
    const groupByVariant = (rows) => rows.reduce((groups, row) => {
        if (!groups.has(row.variantId)) groups.set(row.variantId, []);
        groups.get(row.variantId).push(row);
        return groups;
    }, new Map());
    return {
        inventories: groupByVariant(inventories),
        histories: new Map(histories.map((history) => [history.variantId, history])),
        allocations: groupByVariant(allocations),
    };
};

const inventoryPricingFromData = (
    variantId,
    requestedQuantity,
    dealPrice,
    pricingData,
    { excludeDealId = null, committedQuantity = 0 } = {},
) => {
    const inventories = pricingData.inventories.get(variantId) ?? [];
    const usable = inventories.filter((inventory) => (
        inventory.quantity > inventory.reservedQuantity
        && numeric(inventory.sellingPrice) > 0
    ));
    if (!usable.length) {
        throw invalid('Variant is not available in this store.', 'DEAL_VARIANT_UNAVAILABLE');
    }

    const availableQuantity = usable.reduce(
        (total, inventory) => total + inventory.quantity - inventory.reservedQuantity,
        0,
    );
    const allocations = pricingData.allocations.get(variantId) ?? [];
    const allocatedElsewhere = allocations
        .filter((item) => item.dealId !== excludeDealId)
        .reduce((total, item) => total + item.quantity - item.soldQuantity - item.reservedQuantity, 0);
    if (requestedQuantity - committedQuantity > availableQuantity - allocatedElsewhere) {
        throw invalid('Deal quantity exceeds available store inventory.', 'DEAL_QUANTITY_UNAVAILABLE');
    }

    const priceHistory = pricingData.histories.get(variantId);
    const currentPrices = usable.map((inventory) => numeric(inventory.sellingPrice));
    const referencePrices = priceHistory
        ? [...currentPrices, numeric(priceHistory.price)]
        : currentPrices;
    const originalPrice = Math.min(...referencePrices);
    if (!Number.isFinite(originalPrice) || originalPrice <= 0) {
        throw invalid('A reliable original price is unavailable.', 'DEAL_ORIGINAL_PRICE_UNAVAILABLE');
    }
    if (dealPrice >= originalPrice) {
        throw invalid('Deal price must be lower than the verified original price.', 'DEAL_PRICE_NOT_DISCOUNTED');
    }

    const priceFloor = Math.max(
        0,
        ...usable
            .filter((inventory) => inventory.minimumPrice !== null)
            .map((inventory) => numeric(inventory.minimumPrice)),
    );
    if (dealPrice < priceFloor) {
        throw invalid('Deal price cannot be below the store minimum price.', 'DEAL_PRICE_BELOW_MINIMUM');
    }

    return Number(originalPrice.toFixed(2));
};

const getInventoryPricing = async (
    storeId,
    variantId,
    requestedQuantity,
    dealPrice,
    options = {},
    client,
) => {
    const data = await loadPricingData(storeId, [variantId], client);
    return inventoryPricingFromData(variantId, requestedQuantity, dealPrice, data, options);
};

const validateDealItems = async (storeId, items, client) => {
    const variantIds = items.map((item) => item.variantId);
    if (new Set(variantIds).size !== variantIds.length) {
        throw invalid('A variant may only be included once in a deal.', 'DUPLICATE_DEAL_VARIANT');
    }
    const pricingData = await loadPricingData(storeId, variantIds, client);
    return items.map((item) => ({
        ...item,
        originalPrice: inventoryPricingFromData(
            item.variantId,
            item.quantity,
            item.dealPrice,
            pricingData,
        ),
    }));
};

const validateCampaignForDeal = async (user, campaignId, storeId, startAt, endAt, client) => {
    if (!campaignId) return;
    const campaign = await repository.findCampaign(campaignId, client);
    if (!campaign) throw notFound('Campaign not found.', 'CAMPAIGN_NOT_FOUND');
    if (campaign.storeId !== storeId) {
        throw invalid('Deal and campaign must belong to the same store.', 'CAMPAIGN_STORE_MISMATCH');
    }
    await authorizeStore(user, storeId, 'MANAGE_STORE');
    if (campaign.status === 'CANCELLED' || campaign.status === 'COMPLETED') {
        throw conflict('Deals cannot be associated with a completed or cancelled campaign.', 'CAMPAIGN_NOT_EDITABLE');
    }
    if (campaign.startAt > startAt || campaign.endAt < endAt) {
        throw invalid('Deal dates must be within the campaign schedule.', 'DEAL_OUTSIDE_CAMPAIGN_DATES');
    }
};

export const listDeals = async (query, user = null, managed = false) => {
    if (managed) {
        await authorizeStore(user, query.storeId, 'MANAGE_STORE');
    }
    const filters = {
        ...query,
        now: new Date(),
        publicOnly: !managed,
    };
    const [deals, total] = await Promise.all([
        repository.listDeals(filters),
        repository.countDeals(filters),
    ]);
    return { deals, total, page: query.page, limit: query.limit };
};

export const getDeal = async (dealId, user = null, managed = false) => {
    const deal = managed
        ? await getDealForStoreManager(user, dealId)
        : await repository.findPublicDeal(dealId, new Date());
    if (!deal) throw notFound('Deal not found.', 'DEAL_NOT_FOUND');
    return deal;
};

export const createDeal = async (user, data) => {
    await authorizeStore(user, data.storeId, 'MANAGE_STORE');
    if (data.endAt <= new Date()) {
        throw invalid('Deal endAt must be in the future.', 'DEAL_SCHEDULE_EXPIRED');
    }
    const { items: _items, ...dealData } = data;
    try {
        return await repository.withSerializableTransaction(async (tx) => {
            await validateCampaignForDeal(
                user,
                data.campaignId,
                data.storeId,
                data.startAt,
                data.endAt,
                tx,
            );
            const items = await validateDealItems(data.storeId, data.items, tx);
            return repository.createDeal(tx, {
                ...dealData,
                slug: data.slug || slugify(data.title) || `deal-${randomUUID()}`,
                status: 'DRAFT',
                fulfillmentMethods: data.fulfillmentMethods ?? ['PICKUP'],
                isExclusive: data.isExclusive ?? false,
                items,
            });
        });
    } catch (error) {
        translateUniqueError(error, 'Deal');
    }
};

export const updateDeal = async (user, dealId, data) => {
    await getDealForStoreManager(user, dealId);
    try {
        return await repository.withSerializableTransaction(async (tx) => {
            const deal = await repository.findDeal(dealId, tx);
            if (!deal) throw notFound('Deal not found.', 'DEAL_NOT_FOUND');
            if (['CANCELLED', 'EXPIRED', 'SOLD_OUT'].includes(deal.status)) {
                throw conflict('This deal can no longer be edited.', 'DEAL_NOT_EDITABLE');
            }
            const next = {
                startAt: data.startAt ?? deal.startAt,
                endAt: data.endAt ?? deal.endAt,
                campaignId: data.campaignId !== undefined ? data.campaignId : deal.campaignId,
            };
            if (next.startAt >= next.endAt) {
                throw invalid('startAt must be before endAt.', 'INVALID_DEAL_SCHEDULE');
            }
            if (next.endAt <= new Date()) {
                throw invalid('Deal endAt must be in the future.', 'DEAL_SCHEDULE_EXPIRED');
            }
            await validateCampaignForDeal(
                user,
                next.campaignId,
                deal.storeId,
                next.startAt,
                next.endAt,
                tx,
            );
            const updateData = {
                ...data,
                ...(data.slug ? {} : data.title ? { slug: slugify(data.title) || `deal-${randomUUID()}` } : {}),
                ...(deal.status === 'ACTIVE' || deal.status === 'PAUSED' ? { status: 'PENDING_REVIEW' } : {}),
            };
            return repository.updateDeal(dealId, updateData, tx);
        });
    } catch (error) {
        translateUniqueError(error, 'Deal');
    }
};

export const submitDeal = async (user, dealId) => {
    const deal = await getDealForStoreManager(user, dealId);
    if (!['DRAFT', 'REJECTED'].includes(deal.status)) {
        throw conflict('Only draft or rejected deals can be submitted for review.', 'DEAL_INVALID_TRANSITION');
    }
    if (!deal.items.length) throw invalid('A deal must contain at least one item.', 'DEAL_ITEMS_REQUIRED');
    if (deal.endAt <= new Date()) throw invalid('Expired deals cannot be submitted.', 'DEAL_SCHEDULE_EXPIRED');
    const updated = await repository.transitionDealStatus(dealId, ['DRAFT', 'REJECTED'], 'PENDING_REVIEW');
    if (!updated) throw conflict('Deal state changed. Reload and retry.', 'DEAL_INVALID_TRANSITION');
    return updated;
};

export const moderateDeal = async (dealId, { decision, isFeatured }) => {
    const deal = await repository.findDeal(dealId);
    if (!deal) throw notFound('Deal not found.', 'DEAL_NOT_FOUND');
    if (deal.status !== 'PENDING_REVIEW') {
        throw conflict('Only deals awaiting review can be moderated.', 'DEAL_NOT_PENDING_REVIEW');
    }
    if (decision === 'REJECT') {
        const rejected = await repository.transitionDealStatus(dealId, ['PENDING_REVIEW'], 'REJECTED');
        if (!rejected) throw conflict('Deal state changed during moderation.', 'DEAL_INVALID_TRANSITION');
        return rejected;
    }
    if (deal.endAt <= new Date()) {
        throw conflict('Expired deals cannot be approved.', 'DEAL_SCHEDULE_EXPIRED');
    }
    const approved = await repository.transitionDealStatus(
        dealId,
        ['PENDING_REVIEW'],
        'ACTIVE',
        isFeatured === undefined ? {} : { isFeatured },
    );
    if (!approved) throw conflict('Deal state changed during moderation.', 'DEAL_INVALID_TRANSITION');
    return approved;
};

export const expireEndedDeals = async (now = new Date()) => {
    const result = await repository.expireEndedDeals(now);
    return { expiredCount: result.count };
};

export const changeDealStatus = async (user, dealId, status) => {
    const deal = await getDealForStoreManager(user, dealId);
    if (status === 'PAUSED') {
        if (deal.status !== 'ACTIVE') {
            throw conflict('Only active deals can be paused.', 'DEAL_INVALID_TRANSITION');
        }
    } else if (!['DRAFT', 'PENDING_REVIEW', 'REJECTED', 'PAUSED', 'ACTIVE'].includes(deal.status)) {
        throw conflict('This deal cannot be cancelled in its current state.', 'DEAL_INVALID_TRANSITION');
    }
    const fromStatuses = status === 'PAUSED'
        ? ['ACTIVE']
        : ['DRAFT', 'PENDING_REVIEW', 'REJECTED', 'PAUSED', 'ACTIVE'];
    const updated = await repository.transitionDealStatus(dealId, fromStatuses, status);
    if (!updated) throw conflict('Deal state changed. Reload and retry.', 'DEAL_INVALID_TRANSITION');
    return updated;
};

export const addDealItem = async (user, dealId, data) => {
    await getDealForStoreManager(user, dealId);
    try {
        return await repository.withSerializableTransaction(async (tx) => {
            const deal = await repository.findDeal(dealId, tx);
            if (!deal) throw notFound('Deal not found.', 'DEAL_NOT_FOUND');
            if (['CANCELLED', 'EXPIRED', 'SOLD_OUT'].includes(deal.status)) {
                throw conflict('Items cannot be changed for this deal.', 'DEAL_NOT_EDITABLE');
            }
            const originalPrice = await getInventoryPricing(
                deal.storeId,
                data.variantId,
                data.quantity,
                data.dealPrice,
                { excludeDealId: dealId },
                tx,
            );
            const item = await repository.createDealItem({
                dealId,
                variantId: data.variantId,
                originalPrice,
                dealPrice: data.dealPrice,
                quantity: data.quantity,
                maxPerCustomer: data.maxPerCustomer ?? null,
            }, tx);
            if (deal.status === 'ACTIVE' || deal.status === 'PAUSED') {
                await repository.updateDealStatus(dealId, 'PENDING_REVIEW', tx);
            }
            return item;
        });
    } catch (error) {
        translateUniqueError(error, 'Deal item');
    }
};

export const updateDealItem = async (user, dealId, itemId, data) => {
    await getDealForStoreManager(user, dealId);
    return repository.withSerializableTransaction(async (tx) => {
        const deal = await repository.findDeal(dealId, tx);
        if (!deal) throw notFound('Deal not found.', 'DEAL_NOT_FOUND');
        if (['CANCELLED', 'EXPIRED', 'SOLD_OUT'].includes(deal.status)) {
            throw conflict('Items cannot be changed for this deal.', 'DEAL_NOT_EDITABLE');
        }
        const item = await repository.findDealItem(itemId, tx);
        if (!item || item.dealId !== dealId) throw notFound('Deal item not found.', 'DEAL_ITEM_NOT_FOUND');
        const quantity = data.quantity ?? item.quantity;
        if (quantity < item.soldQuantity + item.reservedQuantity) {
            throw invalid('Deal quantity cannot be below sold and reserved quantities.', 'DEAL_QUANTITY_BELOW_COMMITTED');
        }
        const maxPerCustomer = data.maxPerCustomer !== undefined
            ? data.maxPerCustomer
            : item.maxPerCustomer;
        if (maxPerCustomer !== null && maxPerCustomer > quantity) {
            throw invalid('maxPerCustomer cannot exceed the deal item quantity.', 'INVALID_CUSTOMER_LIMIT');
        }
        const dealPrice = data.dealPrice ?? numeric(item.dealPrice);
        const originalPrice = await getInventoryPricing(
            deal.storeId,
            item.variantId,
            quantity,
            dealPrice,
            {
                excludeDealId: dealId,
                committedQuantity: item.soldQuantity + item.reservedQuantity,
            },
            tx,
        );
        const updated = await repository.updateDealItem(itemId, {
            ...data,
            originalPrice,
        }, tx);
        if (deal.status === 'ACTIVE' || deal.status === 'PAUSED') {
            await repository.updateDealStatus(dealId, 'PENDING_REVIEW', tx);
        }
        return updated;
    });
};

export const deleteDealItem = async (user, dealId, itemId) => {
    await getDealForStoreManager(user, dealId);
    return repository.withSerializableTransaction(async (tx) => {
        const deal = await repository.findDeal(dealId, tx);
        if (!deal) throw notFound('Deal not found.', 'DEAL_NOT_FOUND');
        if (['CANCELLED', 'EXPIRED', 'SOLD_OUT'].includes(deal.status)) {
            throw conflict('Items cannot be changed for this deal.', 'DEAL_NOT_EDITABLE');
        }
        const item = await repository.findDealItem(itemId, tx);
        if (!item || item.dealId !== dealId) throw notFound('Deal item not found.', 'DEAL_ITEM_NOT_FOUND');
        if (item.soldQuantity || item.reservedQuantity) {
            throw conflict('A deal item with sales or reservations cannot be removed.', 'DEAL_ITEM_COMMITTED');
        }
        await repository.deleteDealItem(itemId, tx);
        if (deal.status === 'ACTIVE' || deal.status === 'PAUSED') {
            await repository.updateDealStatus(dealId, 'PENDING_REVIEW', tx);
        }
    });
};

export const listCampaigns = async (query, user = null, managed = false) => {
    if (managed) {
        if (query.storeId) await authorizeStore(user, query.storeId, 'MANAGE_STORE');
        else if (user.role !== 'ADMIN') {
            throw invalid('A storeId is required to list managed campaigns.', 'CAMPAIGN_SCOPE_REQUIRED');
        }
    }
    const filters = { ...query, now: new Date(), publicOnly: !managed };
    const [campaigns, total] = await Promise.all([
        repository.listCampaigns(filters),
        repository.countCampaigns(filters),
    ]);
    return { campaigns, total, page: query.page, limit: query.limit };
};

export const createCampaign = async (user, data) => {
    await authorizeStore(user, data.storeId, 'MANAGE_STORE');
    if (data.endAt <= new Date()) throw invalid('Campaign endAt must be in the future.', 'CAMPAIGN_SCHEDULE_EXPIRED');
    try {
        return await repository.createCampaign({
            ...data,
            status: data.startAt > new Date() ? 'SCHEDULED' : 'ACTIVE',
        });
    } catch (error) {
        translateUniqueError(error, 'Campaign');
    }
};

export const updateCampaign = async (user, campaignId, data) => {
    const campaign = await getCampaignForStoreManager(user, campaignId);
    if (['COMPLETED', 'CANCELLED'].includes(campaign.status)) {
        throw conflict('This campaign can no longer be edited.', 'CAMPAIGN_NOT_EDITABLE');
    }
    const startAt = data.startAt ?? campaign.startAt;
    const endAt = data.endAt ?? campaign.endAt;
    if (startAt >= endAt) throw invalid('startAt must be before endAt.', 'INVALID_CAMPAIGN_SCHEDULE');
    if (endAt <= new Date()) throw invalid('Campaign endAt must be in the future.', 'CAMPAIGN_SCHEDULE_EXPIRED');
    const current = await repository.findCampaignWithDeals(campaignId);
    if (!current) throw notFound('Campaign not found.', 'CAMPAIGN_NOT_FOUND');
    if (current.deals.some((deal) => (
        !['CANCELLED', 'EXPIRED', 'SOLD_OUT'].includes(deal.status)
        && (deal.startAt < startAt || deal.endAt > endAt)
    ))) {
        throw invalid('Campaign schedule must contain all associated deal schedules.', 'CAMPAIGN_DEAL_SCHEDULE_MISMATCH');
    }
    return repository.updateCampaign(campaignId, {
        ...data,
        ...(data.startAt !== undefined || data.endAt !== undefined
            ? { status: startAt > new Date() ? 'SCHEDULED' : 'ACTIVE' }
            : {}),
    });
};

export const changeCampaignStatus = async (user, campaignId, status) => {
    const campaign = await getCampaignForStoreManager(user, campaignId);
    if (status === 'ACTIVE') {
        if (campaign.status !== 'SCHEDULED' && campaign.status !== 'DRAFT') {
            throw conflict('Only scheduled or draft campaigns can be activated.', 'CAMPAIGN_INVALID_TRANSITION');
        }
        if (campaign.startAt > new Date() || campaign.endAt <= new Date()) {
            throw invalid('Campaign is outside its activation schedule.', 'CAMPAIGN_OUTSIDE_SCHEDULE');
        }
    } else if (status === 'COMPLETED') {
        if (campaign.endAt > new Date() || campaign.status !== 'ACTIVE') {
            throw conflict('Only an ended active campaign can be completed.', 'CAMPAIGN_INVALID_TRANSITION');
        }
    } else if (campaign.status === 'COMPLETED' || campaign.status === 'CANCELLED') {
        throw conflict('This campaign cannot be cancelled in its current state.', 'CAMPAIGN_INVALID_TRANSITION');
    }
    return repository.updateCampaignStatus(campaignId, status);
};

export const listCoupons = async (user, query) => {
    if (user.role !== 'ADMIN' && !query.storeId && !query.campaignId) {
        throw invalid('A storeId or campaignId is required.', 'COUPON_SCOPE_REQUIRED');
    }
    if (query.storeId) await authorizeStore(user, query.storeId, 'MANAGE_STORE');
    if (query.campaignId) {
        const campaign = await getCampaignForStoreManager(user, query.campaignId);
        if (query.storeId && campaign.storeId !== query.storeId) {
            throw invalid('Campaign does not belong to the supplied store.', 'CAMPAIGN_STORE_MISMATCH');
        }
    }
    const [coupons, total] = await Promise.all([
        repository.listCoupons(query),
        repository.countCoupons(query),
    ]);
    return { coupons, total, page: query.page, limit: query.limit };
};

export const createCoupon = async (user, data) => {
    let storeId = data.storeId;
    if (data.campaignId) {
        const campaign = await getCampaignForStoreManager(user, data.campaignId);
        storeId = campaign.storeId;
        if (campaign.status === 'CANCELLED' || campaign.status === 'COMPLETED') {
            throw conflict('Coupons cannot be added to a completed or cancelled campaign.', 'CAMPAIGN_NOT_EDITABLE');
        }
        if (campaign.startAt > data.startAt || campaign.endAt < data.endAt) {
            throw invalid('Coupon dates must be within the campaign schedule.', 'COUPON_OUTSIDE_CAMPAIGN_DATES');
        }
    } else {
        await authorizeStore(user, storeId, 'MANAGE_STORE');
    }
    const now = new Date();
    if (data.endAt <= now) throw invalid('Coupon endAt must be in the future.', 'COUPON_SCHEDULE_EXPIRED');
    try {
        return await repository.createCoupon({ ...data, code: data.code.toUpperCase() });
    } catch (error) {
        translateUniqueError(error, 'Coupon');
    }
};

export const updateCoupon = async (user, couponId, data) => {
    const { coupon } = await getCouponForStoreManager(user, couponId);
    const discountType = data.discountType ?? coupon.discountType;
    const discountValue = data.discountValue ?? numeric(coupon.discountValue);
    if (discountType === 'PERCENTAGE' && discountValue > 100) {
        throw invalid('Percentage discount cannot exceed 100.', 'COUPON_DISCOUNT_INVALID');
    }
    const usageLimit = data.usageLimit !== undefined ? data.usageLimit : coupon.usageLimit;
    if (usageLimit !== null && usageLimit < coupon.usedCount) {
        throw invalid('Usage limit cannot be lower than the number of redemptions.', 'COUPON_LIMIT_BELOW_USAGE');
    }
    const startAt = data.startAt ?? coupon.startAt;
    const endAt = data.endAt ?? coupon.endAt;
    if (startAt >= endAt) throw invalid('startAt must be before endAt.', 'INVALID_COUPON_SCHEDULE');
    if (endAt <= new Date() && data.isActive === true) {
        throw invalid('An expired coupon cannot be activated.', 'COUPON_SCHEDULE_EXPIRED');
    }
    const updated = await repository.updateCoupon(couponId, data);
    if (!updated) {
        throw conflict('Usage limit changed concurrently or is below current usage.', 'COUPON_LIMIT_BELOW_USAGE');
    }
    return updated;
};

export const validateCoupon = async (user, data) => validateCouponForOrder({
    code: data.code,
    userId: user.id,
    storeId: data.storeId,
    subtotal: data.subtotal,
});

export const listBanners = async (query, user = null, managed = false) => {
    if (managed) {
        if (query.storeId) await authorizeStore(user, query.storeId, 'MANAGE_STORE');
        else if (user.role !== 'ADMIN') throw new AppError('Only administrators can list global banners.', 403, 'FORBIDDEN');
    }
    const filters = { ...query, now: new Date(), publicOnly: !managed };
    const [banners, total] = await Promise.all([
        repository.listBanners(filters),
        repository.countBanners(filters),
    ]);
    return { banners, total, page: query.page, limit: query.limit };
};

export const createBanner = async (user, data) => {
    if (data.storeId) await authorizeStore(user, data.storeId, 'MANAGE_STORE');
    else if (user.role !== 'ADMIN') throw new AppError('Only administrators can create global banners.', 403, 'FORBIDDEN');
    const now = new Date();
    if (data.endAt && data.endAt <= now) throw invalid('Banner endAt must be in the future.', 'BANNER_SCHEDULE_EXPIRED');
    return repository.createBanner({
        ...data,
        isActive: user.role === 'ADMIN' ? data.isActive ?? true : false,
        sortOrder: data.sortOrder ?? 0,
    });
};

export const updateBanner = async (user, bannerId, data) => {
    const banner = await repository.findBanner(bannerId);
    if (!banner) throw notFound('Banner not found.', 'BANNER_NOT_FOUND');
    if (banner.storeId) await authorizeStore(user, banner.storeId, 'MANAGE_STORE');
    else if (user.role !== 'ADMIN') throw new AppError('Only administrators can manage global banners.', 403, 'FORBIDDEN');

    const startAt = data.startAt !== undefined ? data.startAt : banner.startAt;
    const endAt = data.endAt !== undefined ? data.endAt : banner.endAt;
    if (startAt && endAt && startAt >= endAt) {
        throw invalid('startAt must be before endAt.', 'INVALID_BANNER_SCHEDULE');
    }
    if (endAt && endAt <= new Date() && data.isActive === true) {
        throw invalid('An expired banner cannot be activated.', 'BANNER_SCHEDULE_EXPIRED');
    }
    const updated = {
        ...data,
        ...(user.role === 'ADMIN' ? {} : { isActive: false }),
    };
    return repository.updateBanner(bannerId, updated);
};

export const deleteBanner = async (user, bannerId) => {
    const banner = await repository.findBanner(bannerId);
    if (!banner) throw notFound('Banner not found.', 'BANNER_NOT_FOUND');
    if (banner.storeId) await authorizeStore(user, banner.storeId, 'MANAGE_STORE');
    else if (user.role !== 'ADMIN') throw new AppError('Only administrators can manage global banners.', 403, 'FORBIDDEN');
    await repository.deleteBanner(bannerId);
};
