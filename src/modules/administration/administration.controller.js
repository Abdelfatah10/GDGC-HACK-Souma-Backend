import { asyncHandler } from '../../utils/asyncHandler.js';
import * as administrationService from './administration.service.js';

const requestContext = (req) => ({
    ipAddress: req.ip,
    userAgent: req.get('user-agent'),
});

export const createReport = asyncHandler(async (req, res) => {
    const report = await administrationService.createReport(req.user.id, req.validated.body);
    res.status(201).json({
        success: true,
        message: 'Report submitted successfully.',
        data: { report },
    });
});

export const listOwnReports = asyncHandler(async (req, res) => {
    const result = await administrationService.listOwnReports(req.user.id, req.validated.query);
    res.status(200).json({ success: true, data: result });
});

export const listReports = asyncHandler(async (req, res) => {
    const result = await administrationService.listReports(req.validated.query);
    res.status(200).json({ success: true, data: result });
});

export const updateReportStatus = asyncHandler(async (req, res) => {
    const report = await administrationService.updateReportStatus(
        req.validated.params.reportId,
        req.user.id,
        req.validated.body,
        requestContext(req),
    );
    res.status(200).json({
        success: true,
        message: 'Report status updated.',
        data: { report },
    });
});

export const moderateTarget = asyncHandler(async (req, res) => {
    const result = await administrationService.moderateTarget(
        req.user.id,
        req.validated.body,
        requestContext(req),
    );
    res.status(200).json({
        success: true,
        message: 'Moderation action applied.',
        data: result,
    });
});

export const listModerationActions = asyncHandler(async (req, res) => {
    const result = await administrationService.listModerationActions(req.validated.query);
    res.status(200).json({ success: true, data: result });
});

export const listAuditLogs = asyncHandler(async (req, res) => {
    const result = await administrationService.listAuditLogs(req.validated.query);
    res.status(200).json({ success: true, data: result });
});
