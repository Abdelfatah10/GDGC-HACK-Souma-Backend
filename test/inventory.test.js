import assert from 'node:assert/strict';
import { test } from 'node:test';

if (!process.env.DATABASE_URL) process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test';

const [
    { inventoryCreateSchema, inventoryUpdateSchema, inventoryAdjustInputSchema, inventoryTransferSchema },
    { withAvailability },
] = await Promise.all([
    import('../src/modules/inventory/inventory.validator.js'),
    import('../src/modules/inventory/inventory.service.js'),
]);

const id = '0d723dde-cf15-41c5-825d-839c916716d1';

test('inventory create validation protects minimum and reserved fields', () => {
    const valid = inventoryCreateSchema.safeParse({
        variantId: id,
        branchId: id,
        quantity: 5,
        sellingPrice: 100,
        minimumPrice: 80,
    });
    assert.equal(valid.success, true);

    assert.equal(inventoryCreateSchema.safeParse({
        variantId: id,
        branchId: id,
        sellingPrice: 50,
        minimumPrice: 80,
    }).success, false);

    assert.equal(inventoryCreateSchema.safeParse({
        variantId: id,
        branchId: id,
        quantity: 5,
        reservedQuantity: 2,
        sellingPrice: 100,
    }).success, false);
});

test('inventory update rejects below-reserved quantity and below-minimum price', () => {
    assert.equal(inventoryUpdateSchema.safeParse({ quantity: 0 }).success, true);
    assert.equal(inventoryUpdateSchema.safeParse({ reservedQuantity: 2 }).success, false);
    assert.equal(inventoryUpdateSchema.safeParse({
        sellingPrice: 40,
        minimumPrice: 50,
    }).success, false);
});

test('stock adjustment accepts signed delta or positive quantity with direction', () => {
    assert.equal(inventoryAdjustInputSchema.safeParse({ delta: -3, type: 'SALE' }).success, true);
    assert.equal(inventoryAdjustInputSchema.safeParse({ quantity: 3, type: 'PURCHASE', direction: 'IN' }).success, true);
    assert.equal(inventoryAdjustInputSchema.safeParse({ quantity: 3, type: 'ADJUSTMENT' }).success, false);
    assert.equal(inventoryAdjustInputSchema.safeParse({ quantity: -3 }).success, false);
});

test('transfers reject the same branch', () => {
    assert.equal(inventoryTransferSchema.safeParse({
        variantId: id,
        fromBranchId: id,
        toBranchId: id,
        quantity: 2,
    }).success, false);
});

test('available quantity is server-derived and never negative', () => {
    assert.equal(withAvailability({
        quantity: 10,
        reservedQuantity: 3,
    }).availableQuantity, 7);
    assert.equal(withAvailability({
        quantity: 2,
        reservedQuantity: 5,
    }).availableQuantity, 0);
});
