import test from 'node:test';
import assert from 'node:assert/strict';
import {
    createBannerSchema,
    createCouponSchema,
    createDealSchema,
    dealSubmissionSchema,
    dealItemSchema,
    updateDealItemSchema,
} from '../src/modules/deals/deals.validator.js';

const uuid = '3b12f1df-5232-4e3a-9a9d-4c62b4e8c1f1';
const validDeal = {
    storeId: uuid,
    title: 'Weekend sale',
    type: 'CLEARANCE',
    startAt: '2026-12-10T10:00:00.000Z',
    endAt: '2026-12-11T10:00:00.000Z',
    items: [{ variantId: uuid, dealPrice: 10, quantity: 2 }],
};

test('deal inputs are strict, scheduled, and never accept client-supplied original price', () => {
    assert.equal(createDealSchema.safeParse(validDeal).success, true);
    assert.equal(createDealSchema.safeParse({
        ...validDeal,
        startAt: '2026-12-12T10:00:00.000Z',
    }).success, false);
    assert.equal(dealItemSchema.safeParse({
        variantId: uuid,
        dealPrice: 10,
        originalPrice: 100,
        quantity: 1,
    }).success, false);
    assert.equal(createDealSchema.safeParse({ ...validDeal, unexpected: true }).success, false);
});

test('deal item updates reject empty and non-positive prices', () => {
    assert.equal(updateDealItemSchema.safeParse({}).success, false);
    assert.equal(updateDealItemSchema.safeParse({ dealPrice: 0 }).success, false);
    assert.equal(updateDealItemSchema.safeParse({ quantity: 2 }).success, true);
});

test('deal submission accepts an empty action body but rejects extra state', () => {
    assert.equal(dealSubmissionSchema.safeParse(undefined).success, true);
    assert.equal(dealSubmissionSchema.safeParse({ status: 'ACTIVE' }).success, false);
});

test('coupons require exactly one scope and enforce percentage bounds', () => {
    const coupon = {
        storeId: uuid,
        code: ' save10 ',
        discountType: 'PERCENTAGE',
        discountValue: 10,
        startAt: '2026-12-10T10:00:00.000Z',
        endAt: '2026-12-11T10:00:00.000Z',
    };
    const valid = createCouponSchema.safeParse(coupon);
    assert.equal(valid.success, true);
    assert.equal(valid.data.code, 'SAVE10');
    assert.equal(createCouponSchema.safeParse({ ...coupon, campaignId: uuid }).success, false);
    assert.equal(createCouponSchema.safeParse({ ...coupon, discountValue: 101 }).success, false);
});

test('banner input permits only web URLs and valid schedules', () => {
    const banner = {
        title: 'Promo',
        imageUrl: 'https://example.com/banner.jpg',
        startAt: '2026-12-10T10:00:00.000Z',
        endAt: '2026-12-11T10:00:00.000Z',
    };
    assert.equal(createBannerSchema.safeParse(banner).success, true);
    assert.equal(createBannerSchema.safeParse({ ...banner, imageUrl: 'javascript:alert(1)' }).success, false);
    assert.equal(createBannerSchema.safeParse({
        ...banner,
        endAt: '2026-12-09T10:00:00.000Z',
    }).success, false);
});
