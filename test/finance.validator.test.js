import test from 'node:test';
import assert from 'node:assert/strict';
import {
    payoutTransitionSchema,
    refundDecisionSchema,
    requestRefundSchema,
} from '../src/modules/finance/finance.validator.js';

test('refund requests accept bounded money and reject extra client-controlled state', () => {
    assert.equal(requestRefundSchema.safeParse({ amount: '12.50', reason: 'Damaged' }).success, true);
    assert.equal(requestRefundSchema.safeParse({ amount: 12.501 }).success, false);
    assert.equal(requestRefundSchema.safeParse({ amount: 12, status: 'COMPLETED' }).success, false);
});

test('refund decisions only accept the explicit refund workflow states', () => {
    assert.equal(refundDecisionSchema.safeParse({ status: 'APPROVED' }).success, true);
    assert.equal(refundDecisionSchema.safeParse({ status: 'PAID' }).success, false);
});

test('payout transitions cannot set an amount or arbitrary status', () => {
    assert.equal(payoutTransitionSchema.safeParse({ status: 'PROCESSING' }).success, true);
    assert.equal(payoutTransitionSchema.safeParse({ status: 'PAID' }).success, false);
    assert.equal(payoutTransitionSchema.safeParse({ status: 'COMPLETED', amount: 1 }).success, false);
});
