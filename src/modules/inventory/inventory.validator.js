import { z } from 'zod';

const uuid = z.uuid();
const price = z.number().finite().min(0).max(9999999999);
const quantity = z.number().int().min(0).max(2147483647);

const expiryDate = z.string().trim().datetime({ offset: true }).transform((value) => new Date(value));

const movementTypes = z.enum([
    'PURCHASE',
    'SALE',
    'RETURN',
    'ADJUSTMENT',
    'TRANSFER_IN',
    'TRANSFER_OUT',
    'DAMAGED',
    'EXPIRED',
]);

export const inventoryCreateSchema = z.strictObject({
    variantId: uuid,
    branchId: uuid,
    quantity: quantity.optional().default(0),
    costPrice: price.optional(),
    sellingPrice: price,
    minimumPrice: price.optional(),
    expiryDate: expiryDate.optional(),
}).superRefine((value, context) => {
    if (value.minimumPrice !== undefined && value.sellingPrice < value.minimumPrice) {
        context.addIssue({ code: 'custom', path: ['sellingPrice'], message: 'Selling price cannot be below minimum price.' });
    }
});

export const inventoryUpdateSchema = z.strictObject({
    quantity: quantity.optional(),
    costPrice: price.optional(),
    sellingPrice: price.optional(),
    minimumPrice: price.optional(),
    expiryDate: expiryDate.nullable().optional(),
}).refine((value) => Object.keys(value).length > 0, 'Provide at least one field.')
    .superRefine((value, context) => {
        if (value.sellingPrice !== undefined && value.minimumPrice !== undefined
            && value.sellingPrice < value.minimumPrice) {
            context.addIssue({ code: 'custom', path: ['sellingPrice'], message: 'Selling price cannot be below minimum price.' });
        }
    });

export const inventoryAdjustSchema = z.strictObject({
    quantity: z.number().int().positive().max(2147483647),
    type: z.enum(['PURCHASE', 'SALE', 'RETURN', 'ADJUSTMENT', 'DAMAGED', 'EXPIRED']).optional(),
    direction: z.enum(['IN', 'OUT']).optional(),
    reference: z.string().trim().min(1).max(200).optional(),
    note: z.string().trim().max(2000).nullable().optional(),
}).superRefine((value, context) => {
    if (value.type === 'ADJUSTMENT' && !value.direction) {
        context.addIssue({ code: 'custom', path: ['direction'], message: 'Direction is required for ADJUSTMENT.' });
    }
});

export const inventoryDeltaAdjustSchema = z.strictObject({
    delta: z.number().int().min(-2147483647).max(2147483647).refine((value) => value !== 0),
    type: z.enum(['PURCHASE', 'SALE', 'RETURN', 'ADJUSTMENT', 'DAMAGED', 'EXPIRED']).optional(),
    reference: z.string().trim().min(1).max(200).optional(),
    note: z.string().trim().max(2000).nullable().optional(),
});

export const inventoryAdjustInputSchema = z.union([
    inventoryAdjustSchema,
    inventoryDeltaAdjustSchema,
]);

export const inventoryTransferSchema = z.strictObject({
    variantId: uuid,
    fromBranchId: uuid,
    toBranchId: uuid,
    quantity: z.number().int().positive().max(2147483647),
    reference: z.string().trim().min(1).max(200).optional(),
    note: z.string().trim().max(2000).nullable().optional(),
}).refine((value) => value.fromBranchId !== value.toBranchId, {
    message: 'Source and destination branches must be different.',
    path: ['toBranchId'],
});

export const inventoryIdSchema = z.strictObject({ inventoryId: uuid });
export const branchIdSchema = z.strictObject({ branchId: uuid });

export const inventoryListSchema = z.strictObject({
    branchId: uuid.optional(),
    variantId: uuid.optional(),
    page: z.coerce.number().int().positive().max(100000).optional().default(1),
    limit: z.coerce.number().int().positive().max(100).optional().default(50),
});

export const movementListSchema = z.strictObject({
    inventoryId: uuid.optional(),
    branchId: uuid.optional(),
    type: movementTypes.optional(),
    page: z.coerce.number().int().positive().max(100000).optional().default(1),
    limit: z.coerce.number().int().positive().max(100).optional().default(50),
});
