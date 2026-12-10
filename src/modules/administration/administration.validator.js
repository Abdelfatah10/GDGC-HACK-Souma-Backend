import { z } from 'zod';

const pagination = {
    page: z.coerce.number().int().positive().max(100000).default(1),
    limit: z.coerce.number().int().positive().max(100).default(25),
};

export const reportIdSchema = z.strictObject({ reportId: z.uuid() });

export const createReportSchema = z.strictObject({
    storeId: z.uuid().optional(),
    productId: z.uuid().optional(),
    dealId: z.uuid().optional(),
    reason: z.string().trim().min(3).max(120),
    description: z.string().trim().max(3000).nullable().optional(),
}).refine((value) => (
    Number(Boolean(value.storeId))
    + Number(Boolean(value.productId))
    + Number(Boolean(value.dealId)) === 1
), {
    message: 'A report must target exactly one store, product, or deal.',
});

export const ownReportsQuerySchema = z.strictObject({
    ...pagination,
});

export const adminReportsQuerySchema = z.strictObject({
    ...pagination,
    status: z.enum(['PENDING', 'REVIEWING', 'RESOLVED', 'DISMISSED']).optional(),
    targetType: z.enum(['STORE', 'PRODUCT', 'DEAL']).optional(),
});

export const reportStatusUpdateSchema = z.strictObject({
    status: z.enum(['REVIEWING', 'RESOLVED', 'DISMISSED']),
    resolution: z.string().trim().min(3).max(3000).optional(),
}).refine((value) => (
    value.status === 'REVIEWING' || Boolean(value.resolution)
), {
    message: 'A resolution is required when resolving or dismissing a report.',
    path: ['resolution'],
});

export const moderationActionSchema = z.strictObject({
    targetType: z.enum(['STORE', 'PRODUCT', 'DEAL']),
    targetId: z.uuid(),
    action: z.enum(['SUSPEND', 'RESTORE', 'REMOVE']),
    reason: z.string().trim().min(3).max(2000),
});

export const moderationQuerySchema = z.strictObject({
    ...pagination,
    targetType: z.enum(['STORE', 'PRODUCT', 'DEAL', 'REPORT']).optional(),
    targetId: z.uuid().optional(),
});

export const auditQuerySchema = z.strictObject({
    ...pagination,
    userId: z.uuid().optional(),
    resourceType: z.string().trim().min(1).max(100).optional(),
    action: z.string().trim().min(1).max(100).optional(),
});
