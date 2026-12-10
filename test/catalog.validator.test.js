import test from 'node:test';
import assert from 'node:assert/strict';
import {
    createCategorySchema,
    createProductSchema,
    createVariantSchema,
    publicProductQuerySchema,
    updateCategorySchema,
} from '../src/modules/catalog/catalog.validator.js';

test('category schema rejects unknown fields and invalid parent UUID', () => {
    assert.equal(createCategorySchema.safeParse({ name: 'Phones', unknown: true }).success, false);
    assert.equal(createCategorySchema.safeParse({ name: 'Phones', parentId: 'bad-id' }).success, false);
});

test('category update requires at least one field', () => {
    assert.equal(updateCategorySchema.safeParse({}).success, false);
});

test('product schema requires an existing category UUID shape', () => {
    assert.equal(createProductSchema.safeParse({ name: 'Phone', categoryId: 'not-a-uuid' }).success, false);
});

test('variant validates normalized SKU and strict barcode digits', () => {
    const valid = createVariantSchema.safeParse({
        name: '128 GB',
        sku: '  sku-128  ',
        barcode: '12345678',
        attributes: { storage: '128 GB' },
    });
    assert.equal(valid.success, true);
    assert.equal(valid.data.sku, 'SKU-128');
    assert.equal(createVariantSchema.safeParse({ name: 'Bad', barcode: '1234' }).success, false);
});

test('public product query has bounded pagination and rejects status filtering', () => {
    assert.equal(publicProductQuerySchema.safeParse({ page: 1, limit: 101 }).success, false);
    assert.equal(publicProductQuerySchema.safeParse({ status: 'INACTIVE' }).success, false);
});
