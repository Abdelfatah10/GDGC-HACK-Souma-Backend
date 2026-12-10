import { z } from 'zod';

const uuid = z.uuid();
const money = z.coerce.number()
    .finite()
    .positive()
    .max(9999999999.99)
    .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-8, 'Amount must have at most two decimal places.');

export const orderIdParamsSchema = z.strictObject({ orderId: uuid });
export const paymentIdParamsSchema = z.strictObject({ paymentId: uuid });
export const refundIdParamsSchema = z.strictObject({ refundId: uuid });
export const payoutIdParamsSchema = z.strictObject({ payoutId: uuid });
export const merchantIdParamsSchema = z.strictObject({ merchantId: uuid });

export const requestRefundSchema = z.strictObject({
    amount: money,
    reason: z.string().trim().min(1).max(1000).optional(),
    paymentId: uuid.optional(),
});

export const refundDecisionSchema = z.strictObject({
    status: z.enum(['APPROVED', 'REJECTED', 'COMPLETED']),
});

export const payoutTransitionSchema = z.strictObject({
    status: z.enum(['PROCESSING', 'COMPLETED', 'FAILED']),
    reference: z.string().trim().min(1).max(200).optional(),
    notes: z.string().trim().max(1000).optional(),
});
