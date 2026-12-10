import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware.js';
import { requireTrustedOrigin } from '../../middleware/csrf.middleware.js';
import validate from '../../middleware/validate.middleware.js';
import * as controller from './deals.controller.js';
import {
    addDealItemSchema,
    bannerIdParamsSchema,
    bannerListQuerySchema,
    campaignIdParamsSchema,
    campaignListQuerySchema,
    campaignStatusSchema,
    couponIdParamsSchema,
    couponListQuerySchema,
    couponValidationSchema,
    createBannerSchema,
    createCampaignSchema,
    createCouponSchema,
    createDealSchema,
    dealItemPathParamsSchema,
    dealIdParamsSchema,
    dealListQuerySchema,
    dealStatusSchema,
    dealSubmissionSchema,
    manageDealListQuerySchema,
    moderationSchema,
    updateBannerSchema,
    updateCampaignSchema,
    updateCouponSchema,
    updateDealItemSchema,
    updateDealSchema,
} from './deals.validator.js';

const router = Router();
const authenticateWrite = [authenticate, requireTrustedOrigin];
const adminWrite = [authenticate, authorize('ADMIN'), requireTrustedOrigin];

router.get('/', validate(dealListQuerySchema, 'query'), controller.listDeals);
router.get('/manage', authenticate, validate(manageDealListQuerySchema, 'query'), controller.listManagedDeals);
router.get('/campaigns', validate(campaignListQuerySchema, 'query'), controller.listCampaigns);
router.get('/campaigns/manage', authenticate, validate(campaignListQuerySchema, 'query'), controller.listManagedCampaigns);
router.get('/coupons', authenticate, validate(couponListQuerySchema, 'query'), controller.listCoupons);
router.get('/banners', validate(bannerListQuerySchema, 'query'), controller.listBanners);
router.get('/banners/manage', authenticate, validate(bannerListQuerySchema, 'query'), controller.listManagedBanners);
router.post('/', ...authenticateWrite, validate(createDealSchema), controller.createDeal);
router.get('/:dealId', validate(dealIdParamsSchema, 'params'), controller.getDeal);
router.get('/:dealId/manage', authenticate, validate(dealIdParamsSchema, 'params'), controller.getManagedDeal);
router.patch('/:dealId', ...authenticateWrite, validate(dealIdParamsSchema, 'params'), validate(updateDealSchema), controller.updateDeal);
router.post('/:dealId/submit', ...authenticateWrite, validate(dealIdParamsSchema, 'params'), validate(dealSubmissionSchema), controller.submitDeal);
router.patch('/:dealId/status', ...authenticateWrite, validate(dealIdParamsSchema, 'params'), validate(dealStatusSchema), controller.changeDealStatus);
router.post('/:dealId/items', ...authenticateWrite, validate(dealIdParamsSchema, 'params'), validate(addDealItemSchema), controller.addDealItem);
router.patch('/:dealId/items/:itemId', ...authenticateWrite, validate(dealItemPathParamsSchema, 'params'), validate(updateDealItemSchema), controller.updateDealItem);
router.delete('/:dealId/items/:itemId', ...authenticateWrite, validate(dealItemPathParamsSchema, 'params'), controller.deleteDealItem);
router.post('/admin/:dealId/moderate', ...adminWrite, validate(dealIdParamsSchema, 'params'), validate(moderationSchema), controller.moderateDeal);
router.post('/admin/expire-ended', ...adminWrite, controller.expireEndedDeals);

router.post('/campaigns', ...authenticateWrite, validate(createCampaignSchema), controller.createCampaign);
router.patch('/campaigns/:campaignId', ...authenticateWrite, validate(campaignIdParamsSchema, 'params'), validate(updateCampaignSchema), controller.updateCampaign);
router.patch('/campaigns/:campaignId/status', ...authenticateWrite, validate(campaignIdParamsSchema, 'params'), validate(campaignStatusSchema), controller.changeCampaignStatus);

router.post('/coupons/validate', ...authenticateWrite, validate(couponValidationSchema), controller.validateCoupon);
router.post('/coupons', ...authenticateWrite, validate(createCouponSchema), controller.createCoupon);
router.patch('/coupons/:couponId', ...authenticateWrite, validate(couponIdParamsSchema, 'params'), validate(updateCouponSchema), controller.updateCoupon);

router.post('/banners', ...authenticateWrite, validate(createBannerSchema), controller.createBanner);
router.patch('/banners/:bannerId', ...authenticateWrite, validate(bannerIdParamsSchema, 'params'), validate(updateBannerSchema), controller.updateBanner);
router.delete('/banners/:bannerId', ...authenticateWrite, validate(bannerIdParamsSchema, 'params'), controller.deleteBanner);

export default router;
