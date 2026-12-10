import { asyncHandler } from '../../utils/asyncHandler.js';
import * as analyticsService from './analytics.service.js';

const trackInput = (req) => ({
    dealId: req.validated.params.dealId,
    userId: req.user?.id,
    ip: req.ip,
    userAgent: req.get('user-agent'),
    source: req.validated.body.source,
});

export const recordDealView = asyncHandler(async (req, res) => {
    const result = await analyticsService.recordDealView(trackInput(req));
    res.status(200).json({
        success: true,
        data: result,
    });
});

export const recordDealClick = asyncHandler(async (req, res) => {
    const result = await analyticsService.recordDealClick(trackInput(req));
    res.status(200).json({
        success: true,
        data: result,
    });
});

export const getMerchantDashboard = asyncHandler(async (req, res) => {
    const analytics = await analyticsService.getDashboard({
        user: req.user,
        ...req.validated.query,
    });
    res.status(200).json({ success: true, data: analytics });
});

export const getAdminDashboard = asyncHandler(async (req, res) => {
    const analytics = await analyticsService.getDashboard({
        user: req.user,
        ...req.validated.query,
    });
    res.status(200).json({ success: true, data: analytics });
});
