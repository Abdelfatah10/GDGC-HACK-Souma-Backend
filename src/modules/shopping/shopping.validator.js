import { z } from 'zod';

const uuid = z.uuid();
const positiveInt = z.number().int().positive();
const pageQuery = z.strictObject({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
});

export const cartItemIdSchema = z.strictObject({ itemId: uuid });
export const orderIdSchema = z.strictObject({ orderId: uuid });
export const reservationIdSchema = z.strictObject({ reservationId: uuid });
export const storeIdSchema = z.strictObject({ storeId: uuid });
export const productIdSchema = z.strictObject({ productId: uuid });
export const watchlistIdSchema = z.strictObject({ watchlistId: uuid });

export const cartItemSchema = z.strictObject({
    variantId: uuid,
    dealItemId: uuid.optional(),
    quantity: positiveInt.max(100),
});
export const cartItemUpdateSchema = z.strictObject({
    quantity: positiveInt.max(100),
});

export const checkoutSchema = z.strictObject({
    idempotencyKey: z.string().trim().min(8).max(128).regex(/^[A-Za-z0-9._:-]+$/).optional(),
    fulfillmentMethod: z.enum(['PICKUP', 'DELIVERY']),
    paymentMethod: z.enum(['CASH_ON_DELIVERY', 'CASH_AT_STORE', 'ONLINE']),
    addressId: uuid.optional(),
    branchSelections: z.array(z.strictObject({
        itemId: uuid,
        branchId: uuid,
    })).max(100).default([]),
    couponCode: z.string().trim().min(1).max(64).optional(),
    customerNote: z.string().trim().max(1000).nullable().optional(),
}).refine((value) => (
    value.fulfillmentMethod !== 'DELIVERY' || Boolean(value.addressId)
), { message: 'A delivery address is required for delivery.', path: ['addressId'] })
    .refine((value) => (
        value.fulfillmentMethod !== 'PICKUP' || value.addressId === undefined
    ), { message: 'An address cannot be supplied for pickup.', path: ['addressId'] })
    .refine((value) => (
        new Set(value.branchSelections.map(({ itemId }) => itemId)).size === value.branchSelections.length
    ), { message: 'Branch selections must not contain duplicate cart item IDs.', path: ['branchSelections'] });

export const idempotencyKeySchema = z.strictObject({
    idempotencyKey: z.string().trim().min(8).max(128).regex(/^[A-Za-z0-9._:-]+$/),
});
export const orderListQuerySchema = pageQuery.extend({
    status: z.enum([
        'PENDING', 'CONFIRMED', 'PROCESSING', 'READY_FOR_PICKUP', 'SHIPPED',
        'DELIVERED', 'COMPLETED', 'CANCELLED', 'REFUNDED', 'FAILED',
    ]).optional(),
});
export const orderStatusSchema = z.strictObject({
    status: z.enum([
        'PENDING', 'CONFIRMED', 'PROCESSING', 'READY_FOR_PICKUP', 'SHIPPED',
        'DELIVERED', 'COMPLETED', 'CANCELLED', 'REFUNDED', 'FAILED',
    ]),
});

export const reservationCreateSchema = z.strictObject({
    dealItemId: uuid,
    branchId: uuid,
    quantity: positiveInt.max(100),
});
export const reservationStatusSchema = z.strictObject({
    status: z.enum(['CONFIRMED', 'READY', 'COLLECTED', 'CANCELLED', 'REJECTED']),
});
export const reservationListQuerySchema = pageQuery.extend({
    status: z.enum(['PENDING', 'CONFIRMED', 'READY', 'COLLECTED', 'EXPIRED', 'CANCELLED', 'REJECTED']).optional(),
});

export const watchlistCreateSchema = z.strictObject({
    productId: uuid.optional(),
    variantId: uuid.optional(),
    categoryId: uuid.optional(),
    targetPrice: z.number().positive().max(9999999999.99).optional(),
    isActive: z.boolean().optional(),
}).refine((value) => (
    [value.productId, value.variantId, value.categoryId].filter(Boolean).length === 1
), { message: 'Specify exactly one product, variant, or category.' });
export const watchlistUpdateSchema = z.strictObject({
    targetPrice: z.number().positive().max(9999999999.99).nullable().optional(),
    isActive: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one watchlist field to update.',
});
