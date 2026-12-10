import { z } from 'zod';

const uuid = z.uuid();
const credentials = z.record(z.string(), z.unknown()).refine(
    (value) => Object.keys(value).length > 0,
    'Credentials must contain at least one field.',
);

export const providerIdParamSchema = z.strictObject({ providerId: uuid });
export const accountIdParamSchema = z.strictObject({ accountId: uuid });
export const shipmentIdParamSchema = z.strictObject({ shipmentId: uuid });
export const orderIdParamSchema = z.strictObject({ orderId: uuid });
export const providerCodeParamSchema = z.strictObject({
    providerCode: z.string().trim().toLowerCase().min(1).max(80),
});

export const createProviderSchema = z.strictObject({
    name: z.string().trim().min(1).max(160),
    code: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80),
    description: z.string().trim().max(2000).nullable().optional(),
    logoUrl: z.url().nullable().optional(),
    websiteUrl: z.url().nullable().optional(),
    apiBaseUrl: z.url().nullable().optional(),
    isActive: z.boolean().optional(),
});

export const updateProviderSchema = z.strictObject({
    name: z.string().trim().min(1).max(160).optional(),
    code: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80).optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    logoUrl: z.url().nullable().optional(),
    websiteUrl: z.url().nullable().optional(),
    apiBaseUrl: z.url().nullable().optional(),
    isActive: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0, 'Provide at least one provider field.');

export const createAccountSchema = z.strictObject({
    merchantId: uuid.optional(),
    accountName: z.string().trim().min(1).max(160).nullable().optional(),
    credentials,
    isActive: z.boolean().optional(),
});

export const updateAccountSchema = z.strictObject({
    accountName: z.string().trim().min(1).max(160).nullable().optional(),
    credentials: credentials.optional(),
    isActive: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0, 'Provide at least one account field.');

export const createShipmentSchema = z.strictObject({
    orderId: uuid,
    providerId: uuid,
    merchantDeliveryAccountId: uuid.optional(),
});

export const shipmentStatusSchema = z.strictObject({
    status: z.enum(['PENDING', 'LABEL_CREATED', 'IN_TRANSIT', 'DELIVERED', 'FAILED', 'RETURNED', 'CANCELLED']),
});

export const trackingWebhookSchema = z.strictObject({
    trackingNumber: z.string().trim().min(1).max(255),
    status: z.enum(['PENDING', 'LABEL_CREATED', 'IN_TRANSIT', 'DELIVERED', 'FAILED', 'RETURNED', 'CANCELLED']),
});

export const ratesSchema = z.strictObject({
    providerId: uuid,
    merchantDeliveryAccountId: uuid.optional(),
    orderId: uuid.optional(),
});
