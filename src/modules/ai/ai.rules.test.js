import assert from 'node:assert/strict';
import test from 'node:test';
import { AppError } from '../../utils/AppError.js';
import { assertMinimumPrice, isReliableUsage, usageAmount } from './ai.rules.js';

test('price approval rejects prices below the inventory minimum', () => {
    assert.throws(
        () => assertMinimumPrice(9.99, 10),
        (error) => error instanceof AppError && error.code === 'PRICE_BELOW_MINIMUM',
    );
    assert.doesNotThrow(() => assertMinimumPrice(10, 10));
    assert.doesNotThrow(() => assertMinimumPrice(1, null));
});

test('usage is billable only when provider token counts and model are reliable', () => {
    assert.equal(isReliableUsage({ model: 'model-v1', inputTokens: 10, outputTokens: 5 }), true);
    assert.equal(isReliableUsage({ model: 'model-v1', inputTokens: 1.5, outputTokens: 5 }), false);
    assert.equal(isReliableUsage({ model: 'model-v1', inputTokens: 2147483648, outputTokens: 5 }), false);
    assert.equal(isReliableUsage({ model: ' ', inputTokens: 10, outputTokens: 5 }), false);
    assert.equal(isReliableUsage({ model: 'internal prompt', inputTokens: 10, outputTokens: 5 }), false);
    assert.equal(isReliableUsage(null), false);
});

test('merchant usage amount uses the subscription rates per million tokens', () => {
    assert.equal(usageAmount(500000, 250000, 2, 4), '2.000000');
});
