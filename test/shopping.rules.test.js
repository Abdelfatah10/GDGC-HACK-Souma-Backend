import test from 'node:test';
import assert from 'node:assert/strict';
import {
    availableQuantity,
    calculateCouponDiscount,
    canTransitionOrder,
    canTransitionReservation,
    roundMoney,
} from '../src/modules/shopping/shopping.rules.js';
import {
    checkoutSchema,
    idempotencyKeySchema,
} from '../src/modules/shopping/shopping.validator.js';

test('checkout rules keep money rounded and cap discounts at the subtotal', () => {
    assert.equal(roundMoney(2.675), 2.68);
    assert.equal(calculateCouponDiscount({
        discountType: 'PERCENTAGE',
        discountValue: 25,
        maximumDiscount: 10,
    }, 60), 10);
    assert.equal(calculateCouponDiscount({
        discountType: 'FIXED',
        discountValue: 100,
    }, 60), 60);
    assert.equal(calculateCouponDiscount({ discountType: 'UNKNOWN', discountValue: 5 }, 60), null);
});

test('stock safety never reports reserved units as available', () => {
    assert.equal(availableQuantity(9, 4), 5);
    assert.equal(availableQuantity(2, 5), 0);
});

test('order and reservation state machines reject terminal or skipped transitions', () => {
    assert.equal(canTransitionOrder('PENDING', 'CONFIRMED'), true);
    assert.equal(canTransitionOrder('PENDING', 'DELIVERED'), false);
    assert.equal(canTransitionOrder('COMPLETED', 'CANCELLED'), false);
    assert.equal(canTransitionReservation('READY', 'COLLECTED'), true);
    assert.equal(canTransitionReservation('EXPIRED', 'CONFIRMED'), false);
});

test('checkout rejects client totals, missing delivery addresses, and duplicate branch assignments', () => {
    const checkout = {
        fulfillmentMethod: 'DELIVERY',
        paymentMethod: 'CASH_ON_DELIVERY',
    };
    assert.equal(checkoutSchema.safeParse(checkout).success, false);
    assert.equal(checkoutSchema.safeParse({
        ...checkout,
        addressId: '123e4567-e89b-42d3-a456-426614174000',
        subtotal: 1,
    }).success, false);
    assert.equal(checkoutSchema.safeParse({
        ...checkout,
        addressId: '123e4567-e89b-42d3-a456-426614174000',
        branchSelections: [
            { itemId: '123e4567-e89b-42d3-a456-426614174001', branchId: '123e4567-e89b-42d3-a456-426614174002' },
            { itemId: '123e4567-e89b-42d3-a456-426614174001', branchId: '123e4567-e89b-42d3-a456-426614174003' },
        ],
    }).success, false);
});

test('idempotency keys are bounded and strictly validated', () => {
    assert.equal(idempotencyKeySchema.safeParse({ idempotencyKey: 'checkout-123' }).success, true);
    assert.equal(idempotencyKeySchema.safeParse({ idempotencyKey: 'short' }).success, false);
    assert.equal(idempotencyKeySchema.safeParse({ idempotencyKey: 'valid-key-123', extra: true }).success, false);
});

