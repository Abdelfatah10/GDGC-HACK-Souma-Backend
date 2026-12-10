import assert from 'node:assert/strict';
import { test } from 'node:test';

if (!process.env.DATABASE_URL) {
    process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test';
}

const [validators, service] = await Promise.all([
    import('../src/modules/billing/billing.validator.js'),
    import('../src/modules/billing/billing.service.js'),
]);

test('billing validators reject client-controlled prices, ownership, and payment status', () => {
    assert.equal(validators.planCreateSchema.safeParse({
        name: 'Starter',
        monthlyPrice: 20,
        commissionRate: 4,
        aiInputPricePerMillionTokens: 1.2,
        aiOutputPricePerMillionTokens: 2.4,
        merchantId: 'b6f57519-1ed5-4efb-9503-3019b8fc882c',
    }).success, false);

    assert.equal(validators.billingPaymentCreateSchema.safeParse({
        method: 'CASH_AT_STORE',
        amount: 0.01,
        status: 'PAID',
    }).success, false);
    assert.equal(validators.emptyRequestSchema.safeParse({ status: 'PAID' }).success, false);
    assert.equal(validators.emptyRequestSchema.safeParse(undefined).success, true);
    assert.equal(validators.aiUsageCreateSchema.safeParse({
        model: 'model-v1',
        inputTokens: 100,
        outputTokens: 200,
        amount: 0,
        inputPricePerMillionTokens: 0,
    }).success, false);
});

test('AI usage charge uses server rates and rounds to stored six-decimal precision', () => {
    assert.equal(service.calculateAIUsageAmount(500000, 250000, '1.250000', '2.000000'), '1.125000');
    assert.equal(service.calculateAIUsageAmount(1, 0, '0.500000', '0.000000'), '0.000001');
});

test('subscription month calculation clamps month-end dates without overflowing', () => {
    assert.equal(
        service.addCalendarMonth(new Date('2024-01-31T12:30:00.000Z')).toISOString(),
        '2024-02-29T12:30:00.000Z',
    );
    assert.equal(
        service.addCalendarMonth(new Date('2024-02-29T12:30:00.000Z')).toISOString(),
        '2024-03-29T12:30:00.000Z',
    );
});
