import { z } from 'zod';

export const dealIdSchema = z.strictObject({
    dealId: z.uuid(),
});

export const trackEventSchema = z.strictObject({
    source: z.enum(['HOME', 'SEARCH', 'CAMPAIGN', 'SOCIAL', 'DIRECT']).optional(),
}).optional().transform((value) => value || {});

export const analyticsQuerySchema = z.strictObject({
    storeId: z.uuid().optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
}).refine((value) => !value.from || !value.to || value.from < value.to, {
    message: 'from must be earlier than to.',
    path: ['from'],
});
