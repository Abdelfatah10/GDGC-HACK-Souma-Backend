import prisma from '../../config/prisma.js';

const reportInclude = {
    reporter: { select: { id: true, fullName: true, email: true } },
    store: { select: { id: true, name: true, status: true } },
    product: { select: { id: true, name: true, status: true } },
    deal: { select: { id: true, title: true, status: true } },
};

export const reportTargetExists = async (target) => {
    if (target.storeId) {
        return Boolean(await prisma.store.findUnique({ where: { id: target.storeId }, select: { id: true } }));
    }
    if (target.productId) {
        return Boolean(await prisma.product.findUnique({ where: { id: target.productId }, select: { id: true } }));
    }
    return Boolean(await prisma.deal.findUnique({ where: { id: target.dealId }, select: { id: true } }));
};

export const createReport = (data) => prisma.report.create({
    data,
    include: reportInclude,
});

export const listOwnReports = (reporterId, { page, limit }) => prisma.report.findMany({
    where: { reporterId },
    include: {
        store: { select: { id: true, name: true } },
        product: { select: { id: true, name: true } },
        deal: { select: { id: true, title: true } },
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    skip: (page - 1) * limit,
    take: limit,
});

export const countOwnReports = (reporterId) => prisma.report.count({ where: { reporterId } });

export const listReports = ({ status, targetType, page, limit }) => {
    const targetFilter = targetType ? { [`${targetType.toLowerCase()}Id`]: { not: null } } : {};
    return prisma.report.findMany({
        where: { ...(status ? { status } : {}), ...targetFilter },
        include: reportInclude,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
    });
};

export const countReports = ({ status, targetType }) => {
    const targetFilter = targetType ? { [`${targetType.toLowerCase()}Id`]: { not: null } } : {};
    return prisma.report.count({
        where: { ...(status ? { status } : {}), ...targetFilter },
    });
};

export const updateReportStatus = async ({
    reportId,
    adminId,
    status,
    resolution,
    ipAddress,
    userAgent,
}) => prisma.$transaction(async (tx) => {
    const updated = await tx.report.updateMany({
        where: { id: reportId, status: { in: ['PENDING', 'REVIEWING'] } },
        data: {
            status,
            resolution: resolution ?? null,
        },
    });
    if (updated.count !== 1) {
        return null;
    }

    await tx.moderationAction.create({
        data: {
            adminId,
            targetType: 'REPORT',
            targetId: reportId,
            action: status,
            reason: resolution,
        },
    });
    await tx.auditLog.create({
        data: {
            userId: adminId,
            action: `REPORT_${status}`,
            resourceType: 'REPORT',
            resourceId: reportId,
            details: resolution ? { resolution } : undefined,
            ipAddress,
            userAgent,
        },
    });

    return tx.report.findUnique({
        where: { id: reportId },
        include: reportInclude,
    });
});

const findTarget = async (tx, targetType, targetId) => {
    if (targetType === 'STORE') {
        return tx.store.findUnique({ where: { id: targetId }, select: { status: true } });
    }
    if (targetType === 'PRODUCT') {
        return tx.product.findUnique({ where: { id: targetId }, select: { status: true } });
    }
    return tx.deal.findUnique({ where: { id: targetId }, select: { status: true } });
};

const updateTargetStatus = async (tx, targetType, targetId, status) => {
    if (targetType === 'STORE') {
        return tx.store.update({ where: { id: targetId }, data: { status } });
    }
    if (targetType === 'PRODUCT') {
        return tx.product.update({ where: { id: targetId }, data: { status } });
    }
    return tx.deal.update({ where: { id: targetId }, data: { status } });
};

export const moderateTarget = async ({
    adminId,
    targetType,
    targetId,
    action,
    reason,
    ipAddress,
    userAgent,
}) => prisma.$transaction(async (tx) => {
    const target = await findTarget(tx, targetType, targetId);
    if (!target) {
        return { missing: true };
    }

    let nextStatus;
    if (action === 'SUSPEND') {
        nextStatus = targetType === 'STORE'
            ? 'SUSPENDED'
            : targetType === 'PRODUCT'
                ? 'INACTIVE'
                : 'PAUSED';
    } else if (action === 'REMOVE') {
        nextStatus = targetType === 'STORE'
            ? 'INACTIVE'
            : targetType === 'PRODUCT'
                ? 'ARCHIVED'
                : 'CANCELLED';
    } else {
        const latestAction = await tx.moderationAction.findFirst({
            where: { targetType, targetId },
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            select: { action: true, details: true },
        });
        const previousStatus = latestAction?.details?.previousStatus;
        if (latestAction?.action !== 'SUSPEND' || !previousStatus) {
            return { cannotRestore: true };
        }
        nextStatus = previousStatus;
    }

    await updateTargetStatus(tx, targetType, targetId, nextStatus);
    const details = {
        previousStatus: target.status,
        newStatus: nextStatus,
    };
    const moderationAction = await tx.moderationAction.create({
        data: {
            adminId,
            targetType,
            targetId,
            action,
            reason,
            details,
        },
    });
    await tx.auditLog.create({
        data: {
            userId: adminId,
            action: `MODERATION_${action}`,
            resourceType: targetType,
            resourceId: targetId,
            details: { ...details, reason },
            ipAddress,
            userAgent,
        },
    });
    return { moderationAction, previousStatus: target.status, newStatus: nextStatus };
});

export const listModerationActions = ({ targetType, targetId, page, limit }) => prisma.moderationAction.findMany({
    where: {
        ...(targetType ? { targetType } : {}),
        ...(targetId ? { targetId } : {}),
    },
    include: { admin: { select: { id: true, fullName: true } } },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    skip: (page - 1) * limit,
    take: limit,
});

export const countModerationActions = ({ targetType, targetId }) => prisma.moderationAction.count({
    where: {
        ...(targetType ? { targetType } : {}),
        ...(targetId ? { targetId } : {}),
    },
});

export const listAuditLogs = ({ userId, resourceType, action, page, limit }) => prisma.auditLog.findMany({
    where: {
        ...(userId ? { userId } : {}),
        ...(resourceType ? { resourceType } : {}),
        ...(action ? { action: { contains: action, mode: 'insensitive' } } : {}),
    },
    include: { user: { select: { id: true, fullName: true } } },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    skip: (page - 1) * limit,
    take: limit,
});

export const countAuditLogs = ({ userId, resourceType, action }) => prisma.auditLog.count({
    where: {
        ...(userId ? { userId } : {}),
        ...(resourceType ? { resourceType } : {}),
        ...(action ? { action: { contains: action, mode: 'insensitive' } } : {}),
    },
});
