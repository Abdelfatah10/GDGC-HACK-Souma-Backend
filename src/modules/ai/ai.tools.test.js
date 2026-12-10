import assert from 'node:assert/strict';
import test from 'node:test';
import { AppError } from '../../utils/AppError.js';
import { executeGeminiFunction } from './ai.tools.js';

test('catalog function rejects arguments outside its strict search schema', async () => {
    assert.deepEqual(
        await executeGeminiFunction('search_catalog_products', {
            query: 'laptop',
            includeInactive: true,
        }),
        { error: 'Provide a non-empty product search phrase of at most 200 characters.' },
    );
});

test('catalog function rejects function names outside the allowlist', async () => {
    await assert.rejects(
        executeGeminiFunction('delete_catalog_product', {}),
        (error) => error instanceof AppError && error.code === 'AI_FUNCTION_UNSUPPORTED',
    );
});
