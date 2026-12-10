import { z } from 'zod';

const uuid = z.uuid();
const targetPrice = z.coerce.number()
    .positive()
    .finite()
    .max(9999999999.99)
    .refine((value) => Math.abs((value * 100) - Math.round(value * 100)) < 1e-8, {
        message: 'Target price can have at most two decimal places.',
    });

export const paginationSchema = z.strictObject({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const productIdSchema = z.strictObject({ productId: uuid });
export const storeIdSchema = z.strictObject({ storeId: uuid });
export const watchlistIdSchema = z.strictObject({ watchlistId: uuid });
export const reviewIdSchema = z.strictObject({ reviewId: uuid });
export const notificationIdSchema = z.strictObject({ notificationId: uuid });

export const favoriteSchema = z.strictObject({ productId: uuid });
export const followSchema = z.strictObject({ storeId: uuid });

export const createWatchlistSchema = z.strictObject({
    productId: uuid.optional(),
    variantId: uuid.optional(),
    categoryId: uuid.optional(),
    targetPrice: targetPrice.nullable().optional(),
}).refine(
    (value) => [value.productId, value.variantId, value.categoryId].filter(Boolean).length === 1,
    { message: 'Specify exactly one product, variant, or category.', path: ['productId'] },
);

export const updateWatchlistSchema = z.strictObject({
    targetPrice: targetPrice.nullable().optional(),
    isActive: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0, {
    message: 'Provide a target price or active state to update.',
});

export const createReviewSchema = z.strictObject({
    storeId: uuid,
    dealId: uuid.optional(),
    rating: z.number().int().min(1).max(5),
    comment: z.string().trim().min(1).max(2000).nullable().optional(),
});

export const publicReviewQuerySchema = paginationSchema;

export const adminReviewQuerySchema = z.strictObject({
    ...paginationSchema.shape,
    status: z.enum(['PENDING', 'APPROVED', 'REJECTED']).optional(),
});

export const moderateReviewSchema = z.strictObject({
    status: z.enum(['APPROVED', 'REJECTED']),
    reason: z.string().trim().min(1).max(500).optional(),
}).refine((value) => value.status !== 'REJECTED' || Boolean(value.reason), {
    message: 'A reason is required when rejecting a review.',
    path: ['reason'],
});

export const notificationQuerySchema = z.strictObject({
    ...paginationSchema.shape,
    unreadOnly: z.enum(['true', 'false']).transform((value) => value === 'true').optional(),
});
