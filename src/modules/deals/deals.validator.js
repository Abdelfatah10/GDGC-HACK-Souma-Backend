import { z } from 'zod';

const uuid = z.uuid();
const date = z.iso.datetime({ offset: true }).transform((value) => new Date(value));
const positiveMoney = z.coerce.number().finite().positive().max(9999999999.99);
const nonNegativeMoney = z.coerce.number().finite().nonnegative().max(9999999999.99);
const pagination = {
    page: z.coerce.number().int().positive().optional().default(1),
    limit: z.coerce.number().int().positive().max(100).optional().default(20),
};
const dateRange = (value) => value.startAt < value.endAt;

export const dealIdParamsSchema = z.strictObject({ dealId: uuid });
export const dealItemPathParamsSchema = z.strictObject({ dealId: uuid, itemId: uuid });
export const campaignIdParamsSchema = z.strictObject({ campaignId: uuid });
export const couponIdParamsSchema = z.strictObject({ couponId: uuid });
export const bannerIdParamsSchema = z.strictObject({ bannerId: uuid });

export const dealItemSchema = z.strictObject({
    variantId: uuid,
    dealPrice: positiveMoney,
    quantity: z.coerce.number().int().positive().max(2147483647),
    maxPerCustomer: z.coerce.number().int().positive().max(2147483647).nullable().optional(),
}).refine((item) => item.maxPerCustomer == null || item.maxPerCustomer <= item.quantity, {
    message: 'maxPerCustomer cannot exceed the deal item quantity.',
    path: ['maxPerCustomer'],
});

export const createDealSchema = z.strictObject({
    storeId: uuid,
    campaignId: uuid.nullable().optional(),
    title: z.string().trim().min(1).max(200),
    slug: z.string().trim().toLowerCase().min(1).max(160)
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
    description: z.string().trim().max(5000).nullable().optional(),
    type: z.enum([
        'FLASH_SALE', 'CLEARANCE', 'OVERSTOCK', 'SEASONAL', 'NEAR_EXPIRY',
        'BUNDLE', 'QUANTITY', 'GROUP_BUY', 'LAST_PIECES', 'EXCLUSIVE',
    ]),
    startAt: date,
    endAt: date,
    terms: z.string().trim().max(5000).nullable().optional(),
    fulfillmentMethods: z.array(z.enum(['PICKUP', 'DELIVERY'])).min(1).max(2).optional(),
    isExclusive: z.boolean().optional(),
    items: z.array(dealItemSchema).min(1).max(100),
}).refine(dateRange, { message: 'startAt must be before endAt.', path: ['endAt'] });

export const updateDealSchema = z.strictObject({
    campaignId: uuid.nullable().optional(),
    title: z.string().trim().min(1).max(200).optional(),
    slug: z.string().trim().toLowerCase().min(1).max(160)
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
    description: z.string().trim().max(5000).nullable().optional(),
    type: z.enum([
        'FLASH_SALE', 'CLEARANCE', 'OVERSTOCK', 'SEASONAL', 'NEAR_EXPIRY',
        'BUNDLE', 'QUANTITY', 'GROUP_BUY', 'LAST_PIECES', 'EXCLUSIVE',
    ]).optional(),
    startAt: date.optional(),
    endAt: date.optional(),
    terms: z.string().trim().max(5000).nullable().optional(),
    fulfillmentMethods: z.array(z.enum(['PICKUP', 'DELIVERY'])).min(1).max(2).optional(),
    isExclusive: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one deal field to update.',
}).refine((value) => (
    value.startAt === undefined
    || value.endAt === undefined
    || value.startAt < value.endAt
), { message: 'startAt must be before endAt.', path: ['endAt'] });

export const addDealItemSchema = dealItemSchema;
export const updateDealItemSchema = z.strictObject({
    dealPrice: positiveMoney.optional(),
    quantity: z.coerce.number().int().positive().max(2147483647).optional(),
    maxPerCustomer: z.coerce.number().int().positive().max(2147483647).nullable().optional(),
}).refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one deal item field to update.',
});
export const dealListQuerySchema = z.strictObject({
    ...pagination,
    storeId: uuid.optional(),
    campaignId: uuid.optional(),
    type: createDealSchema.shape.type.optional(),
    q: z.string().trim().min(1).max(200).optional(),
});
export const manageDealListQuerySchema = z.strictObject({
    ...pagination,
    storeId: uuid,
    status: z.enum(['DRAFT', 'PENDING_REVIEW', 'ACTIVE', 'PAUSED', 'SOLD_OUT', 'EXPIRED', 'REJECTED', 'CANCELLED']).optional(),
});
export const dealSubmissionSchema = z.strictObject({}).optional().default({});
export const moderationSchema = z.strictObject({
    decision: z.enum(['APPROVE', 'REJECT']),
    isFeatured: z.boolean().optional(),
});
export const dealStatusSchema = z.strictObject({
    status: z.enum(['PAUSED', 'CANCELLED']),
});

export const createCampaignSchema = z.strictObject({
    storeId: uuid,
    name: z.string().trim().min(1).max(200),
    description: z.string().trim().max(5000).nullable().optional(),
    startAt: date,
    endAt: date,
}).refine(dateRange, { message: 'startAt must be before endAt.', path: ['endAt'] });
export const updateCampaignSchema = z.strictObject({
    name: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(5000).nullable().optional(),
    startAt: date.optional(),
    endAt: date.optional(),
}).refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one campaign field to update.',
}).refine((value) => (
    value.startAt === undefined
    || value.endAt === undefined
    || value.startAt < value.endAt
), { message: 'startAt must be before endAt.', path: ['endAt'] });
export const campaignStatusSchema = z.strictObject({
    status: z.enum(['ACTIVE', 'COMPLETED', 'CANCELLED']),
});
export const campaignListQuerySchema = z.strictObject({
    ...pagination,
    storeId: uuid.optional(),
});

export const createCouponSchema = z.strictObject({
    storeId: uuid.optional(),
    campaignId: uuid.optional(),
    code: z.string().trim().toUpperCase().min(3).max(64).regex(/^[A-Z0-9_-]+$/),
    discountType: z.enum(['PERCENTAGE', 'FIXED']),
    discountValue: positiveMoney,
    minimumOrderAmount: nonNegativeMoney.nullable().optional(),
    maximumDiscount: positiveMoney.nullable().optional(),
    usageLimit: z.coerce.number().int().positive().max(2147483647).nullable().optional(),
    usagePerCustomer: z.coerce.number().int().positive().max(2147483647).nullable().optional(),
    startAt: date,
    endAt: date,
}).refine((value) => Boolean(value.storeId) !== Boolean(value.campaignId), {
    message: 'Specify exactly one of storeId or campaignId.',
    path: ['campaignId'],
}).refine(dateRange, { message: 'startAt must be before endAt.', path: ['endAt'] })
    .refine((value) => value.discountType !== 'PERCENTAGE' || value.discountValue <= 100, {
        message: 'Percentage discount cannot exceed 100.',
        path: ['discountValue'],
    });
export const updateCouponSchema = z.strictObject({
    discountType: z.enum(['PERCENTAGE', 'FIXED']).optional(),
    discountValue: positiveMoney.optional(),
    minimumOrderAmount: nonNegativeMoney.nullable().optional(),
    maximumDiscount: positiveMoney.nullable().optional(),
    usageLimit: z.coerce.number().int().positive().max(2147483647).nullable().optional(),
    usagePerCustomer: z.coerce.number().int().positive().max(2147483647).nullable().optional(),
    startAt: date.optional(),
    endAt: date.optional(),
    isActive: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one coupon field to update.',
}).refine((value) => (
    value.startAt === undefined
    || value.endAt === undefined
    || value.startAt < value.endAt
), { message: 'startAt must be before endAt.', path: ['endAt'] })
    .refine((value) => (
        value.discountType !== 'PERCENTAGE'
        || value.discountValue === undefined
        || value.discountValue <= 100
    ), { message: 'Percentage discount cannot exceed 100.', path: ['discountValue'] });
export const couponValidationSchema = z.strictObject({
    code: z.string().trim().toUpperCase().min(3).max(64).regex(/^[A-Z0-9_-]+$/),
    storeId: uuid,
    subtotal: positiveMoney,
});
export const couponListQuerySchema = z.strictObject({
    ...pagination,
    storeId: uuid.optional(),
    campaignId: uuid.optional(),
});

const httpUrl = z.url().refine((value) => ['http:', 'https:'].includes(new URL(value).protocol));
export const createBannerSchema = z.strictObject({
    storeId: uuid.nullable().optional(),
    title: z.string().trim().min(1).max(200),
    imageUrl: httpUrl,
    linkUrl: httpUrl.nullable().optional(),
    startAt: date.nullable().optional(),
    endAt: date.nullable().optional(),
    sortOrder: z.coerce.number().int().min(-2147483648).max(2147483647).optional(),
    isActive: z.boolean().optional(),
}).refine((value) => (
    value.startAt === undefined || value.startAt === null
    || value.endAt === undefined || value.endAt === null
    || value.startAt < value.endAt
), { message: 'startAt must be before endAt.', path: ['endAt'] });
export const updateBannerSchema = z.strictObject({
    title: z.string().trim().min(1).max(200).optional(),
    imageUrl: httpUrl.optional(),
    linkUrl: httpUrl.nullable().optional(),
    startAt: date.nullable().optional(),
    endAt: date.nullable().optional(),
    sortOrder: z.coerce.number().int().min(-2147483648).max(2147483647).optional(),
    isActive: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one banner field to update.',
}).refine((value) => (
    value.startAt === undefined || value.startAt === null
    || value.endAt === undefined || value.endAt === null
    || value.startAt < value.endAt
), { message: 'startAt must be before endAt.', path: ['endAt'] });
export const bannerListQuerySchema = z.strictObject({
    ...pagination,
    storeId: uuid.optional(),
});
