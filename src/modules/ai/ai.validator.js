import { z } from 'zod';

const uuid = z.uuid();

export const storeIdSchema = z.strictObject({ storeId: uuid });
export const suggestionIdSchema = z.strictObject({ suggestionId: uuid });
export const emptyInputSchema = z.strictObject({});

export const listSchema = z.strictObject({
    page: z.coerce.number().int().positive().max(100000).optional().default(1),
    limit: z.coerce.number().int().positive().max(100).optional().default(50),
});

export const branchListSchema = listSchema.extend({ branchId: uuid.optional() });

export const inventoryInsightGenerationSchema = z.strictObject({
    branchId: uuid.optional(),
});

export const priceSuggestionGenerationSchema = z.strictObject({
    inventoryId: uuid.optional(),
});

export const demandForecastGenerationSchema = z.strictObject({
    branchId: uuid.optional(),
    variantId: uuid.optional(),
    horizonDays: z.number().int().positive().max(90).optional().default(30),
}).superRefine((value, context) => {
    if (value.branchId && !value.variantId) {
        context.addIssue({
            code: 'custom',
            path: ['variantId'],
            message: 'A variantId is required when branchId is provided.',
        });
    }
});

export const priceSuggestionDecisionSchema = z.strictObject({
    decision: z.enum(['APPROVED', 'REJECTED']),
});
