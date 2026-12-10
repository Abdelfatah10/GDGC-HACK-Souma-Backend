import { asyncHandler } from '../../utils/asyncHandler.js';
import * as service from './deals.service.js';

const respondWithPage = (res, field, result) => res.status(200).json({
    success: true,
    data: { [field]: result[field] },
    meta: { pagination: { page: result.page, limit: result.limit, total: result.total } },
});

export const listDeals = asyncHandler(async (req, res) => {
    const result = await service.listDeals(req.validated.query);
    respondWithPage(res, 'deals', result);
});
export const listManagedDeals = asyncHandler(async (req, res) => {
    const result = await service.listDeals(req.validated.query, req.user, true);
    respondWithPage(res, 'deals', result);
});
export const getDeal = asyncHandler(async (req, res) => {
    const deal = await service.getDeal(req.validated.params.dealId);
    res.status(200).json({ success: true, data: { deal } });
});
export const getManagedDeal = asyncHandler(async (req, res) => {
    const deal = await service.getDeal(req.validated.params.dealId, req.user, true);
    res.status(200).json({ success: true, data: { deal } });
});
export const createDeal = asyncHandler(async (req, res) => {
    const deal = await service.createDeal(req.user, req.validated.body);
    res.status(201).json({ success: true, message: 'Deal created successfully.', data: { deal } });
});
export const updateDeal = asyncHandler(async (req, res) => {
    const deal = await service.updateDeal(req.user, req.validated.params.dealId, req.validated.body);
    res.status(200).json({ success: true, message: 'Deal updated successfully.', data: { deal } });
});
export const submitDeal = asyncHandler(async (req, res) => {
    const deal = await service.submitDeal(req.user, req.validated.params.dealId);
    res.status(200).json({ success: true, message: 'Deal submitted for review.', data: { deal } });
});
export const moderateDeal = asyncHandler(async (req, res) => {
    const deal = await service.moderateDeal(req.validated.params.dealId, req.validated.body);
    res.status(200).json({ success: true, message: 'Deal moderation completed.', data: { deal } });
});
export const expireEndedDeals = asyncHandler(async (_req, res) => {
    const result = await service.expireEndedDeals();
    res.status(200).json({ success: true, message: 'Expired deals updated.', data: result });
});
export const changeDealStatus = asyncHandler(async (req, res) => {
    const deal = await service.changeDealStatus(
        req.user,
        req.validated.params.dealId,
        req.validated.body.status,
    );
    res.status(200).json({ success: true, message: 'Deal status updated.', data: { deal } });
});
export const addDealItem = asyncHandler(async (req, res) => {
    const item = await service.addDealItem(
        req.user,
        req.validated.params.dealId,
        req.validated.body,
    );
    res.status(201).json({ success: true, message: 'Deal item added.', data: { item } });
});
export const updateDealItem = asyncHandler(async (req, res) => {
    const item = await service.updateDealItem(
        req.user,
        req.validated.params.dealId,
        req.validated.params.itemId,
        req.validated.body,
    );
    res.status(200).json({ success: true, message: 'Deal item updated.', data: { item } });
});
export const deleteDealItem = asyncHandler(async (req, res) => {
    await service.deleteDealItem(
        req.user,
        req.validated.params.dealId,
        req.validated.params.itemId,
    );
    res.status(200).json({ success: true, message: 'Deal item removed.', data: {} });
});

export const listCampaigns = asyncHandler(async (req, res) => {
    const result = await service.listCampaigns(req.validated.query);
    respondWithPage(res, 'campaigns', result);
});
export const listManagedCampaigns = asyncHandler(async (req, res) => {
    const result = await service.listCampaigns(req.validated.query, req.user, true);
    respondWithPage(res, 'campaigns', result);
});
export const createCampaign = asyncHandler(async (req, res) => {
    const campaign = await service.createCampaign(req.user, req.validated.body);
    res.status(201).json({ success: true, message: 'Campaign created successfully.', data: { campaign } });
});
export const updateCampaign = asyncHandler(async (req, res) => {
    const campaign = await service.updateCampaign(
        req.user,
        req.validated.params.campaignId,
        req.validated.body,
    );
    res.status(200).json({ success: true, message: 'Campaign updated successfully.', data: { campaign } });
});
export const changeCampaignStatus = asyncHandler(async (req, res) => {
    const campaign = await service.changeCampaignStatus(
        req.user,
        req.validated.params.campaignId,
        req.validated.body.status,
    );
    res.status(200).json({ success: true, message: 'Campaign status updated.', data: { campaign } });
});

export const listCoupons = asyncHandler(async (req, res) => {
    const result = await service.listCoupons(req.user, req.validated.query);
    respondWithPage(res, 'coupons', result);
});
export const createCoupon = asyncHandler(async (req, res) => {
    const coupon = await service.createCoupon(req.user, req.validated.body);
    res.status(201).json({ success: true, message: 'Coupon created successfully.', data: { coupon } });
});
export const updateCoupon = asyncHandler(async (req, res) => {
    const coupon = await service.updateCoupon(
        req.user,
        req.validated.params.couponId,
        req.validated.body,
    );
    res.status(200).json({ success: true, message: 'Coupon updated successfully.', data: { coupon } });
});
export const validateCoupon = asyncHandler(async (req, res) => {
    const result = await service.validateCoupon(req.user, req.validated.body);
    res.status(200).json({ success: true, data: { coupon: result } });
});

export const listBanners = asyncHandler(async (req, res) => {
    const result = await service.listBanners(req.validated.query);
    respondWithPage(res, 'banners', result);
});
export const listManagedBanners = asyncHandler(async (req, res) => {
    const result = await service.listBanners(req.validated.query, req.user, true);
    respondWithPage(res, 'banners', result);
});
export const createBanner = asyncHandler(async (req, res) => {
    const banner = await service.createBanner(req.user, req.validated.body);
    res.status(201).json({ success: true, message: 'Banner created successfully.', data: { banner } });
});
export const updateBanner = asyncHandler(async (req, res) => {
    const banner = await service.updateBanner(
        req.user,
        req.validated.params.bannerId,
        req.validated.body,
    );
    res.status(200).json({ success: true, message: 'Banner updated successfully.', data: { banner } });
});
export const deleteBanner = asyncHandler(async (req, res) => {
    await service.deleteBanner(req.user, req.validated.params.bannerId);
    res.status(200).json({ success: true, message: 'Banner deleted successfully.', data: {} });
});
