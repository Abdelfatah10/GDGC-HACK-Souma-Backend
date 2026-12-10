import { z } from 'zod';

const uuid = z.uuid();
const monthlyPrice = z.number().finite().min(0).max(9999999999.99);
const commissionRate = z.number().finite().min(0).max(100);
const tokenPrice = z.number().finite().min(0).max(999999.999999);

export const emptyRequestSchema = z.preprocess((value) => value ?? {}, z.strictObject({}));

export const planIdSchema = z.strictObject({ planId: uuid });
export const subscriptionIdSchema = z.strictObject({ subscriptionId: uuid });
export const invoiceIdSchema = z.strictObject({ invoiceId: uuid });

export const planCreateSchema = z.strictObject({
    name: z.string().trim().min(2).max(100),
    description: z.string().trim().max(2000).nullable().optional(),
    monthlyPrice,
    commissionRate,
    aiInputPricePerMillionTokens: tokenPrice,
    aiOutputPricePerMillionTokens: tokenPrice,
    isActive: z.boolean().optional(),
});

export const planUpdateSchema = z.strictObject({
    name: z.string().trim().min(2).max(100).optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    monthlyPrice: monthlyPrice.optional(),
    commissionRate: commissionRate.optional(),
    aiInputPricePerMillionTokens: tokenPrice.optional(),
    aiOutputPricePerMillionTokens: tokenPrice.optional(),
    isActive: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one plan field to update.',
});

export const subscriptionCreateSchema = z.strictObject({ planId: uuid });

export const aiUsageCreateSchema = z.strictObject({
    model: z.string().trim().min(1).max(120),
    inputTokens: z.number().int().min(0).max(1000000000),
    outputTokens: z.number().int().min(0).max(1000000000),
});

export const billingPaymentCreateSchema = z.strictObject({
    method: z.enum(['CASH_ON_DELIVERY', 'CASH_AT_STORE', 'ONLINE']),
});
