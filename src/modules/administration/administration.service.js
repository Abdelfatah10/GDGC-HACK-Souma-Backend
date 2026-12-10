import { AppError } from '../../utils/AppError.js';
import * as administrationRepository from './administration.repository.js';

const notFound = (message, code) => new AppError(message, 404, code);
const conflict = (message, code) => new AppError(message, 409, code);

export const createReport = async (reporterId, data) => {
    const target = {
        storeId: data.storeId,
        productId: data.productId,
        dealId: data.dealId,
    };
    if (!await administrationRepository.reportTargetExists(target)) {
        throw notFound('The reported resource was not found.', 'REPORT_TARGET_NOT_FOUND');
    }

    return administrationRepository.createReport({
        ...target,
        reporterId,
        reason: data.reason,
        description: data.description,
    });
};

export const listOwnReports = async (reporterId, pagination) => {
    const [reports, total] = await Promise.all([
        administrationRepository.listOwnReports(reporterId, pagination),
        administrationRepository.countOwnReports(reporterId),
    ]);
    return { reports, pagination: { ...pagination, total } };
};

export const listReports = async (filters) => {
    const [reports, total] = await Promise.all([
        administrationRepository.listReports(filters),
        administrationRepository.countReports(filters),
    ]);
    return { reports, pagination: { page: filters.page, limit: filters.limit, total } };
};

export const updateReportStatus = async (reportId, adminId, data, requestContext) => {
    const report = await administrationRepository.updateReportStatus({
        reportId,
        adminId,
        ...data,
        ...requestContext,
    });
    if (!report) {
        throw conflict('Report was already updated or does not exist.', 'REPORT_STATE_CONFLICT');
    }
    return report;
};

export const moderateTarget = async (adminId, data, requestContext) => {
    const result = await administrationRepository.moderateTarget({
        adminId,
        ...data,
        ...requestContext,
    });
    if (result.missing) {
        throw notFound('Moderation target not found.', 'MODERATION_TARGET_NOT_FOUND');
    }
    if (result.cannotRestore) {
        throw conflict('Target has no active suspension to restore.', 'MODERATION_STATE_CONFLICT');
    }
    return result;
};

export const listModerationActions = async (filters) => {
    const [actions, total] = await Promise.all([
        administrationRepository.listModerationActions(filters),
        administrationRepository.countModerationActions(filters),
    ]);
    return { actions, pagination: { page: filters.page, limit: filters.limit, total } };
};

export const listAuditLogs = async (filters) => {
    const [logs, total] = await Promise.all([
        administrationRepository.listAuditLogs(filters),
        administrationRepository.countAuditLogs(filters),
    ]);
    return { logs, pagination: { page: filters.page, limit: filters.limit, total } };
};
