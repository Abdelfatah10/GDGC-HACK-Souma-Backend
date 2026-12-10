import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getPresignedUrl } from '../src/services/storage.service.js';

test('storage operations fail explicitly when object storage is not configured', async () => {
    process.env.CLOUDFLARE_ACCOUNT_ID = '';
    process.env.R2_ACCOUNT_ID = '';
    process.env.R2_ACCESS_KEY_ID = '';
    process.env.R2_SECRET_ACCESS_KEY = '';
    process.env.BUCKET_NAME = '';
    process.env.R2_BUCKET_NAME = '';

    await assert.rejects(
        getPresignedUrl('merchant-documents/test/document.pdf'),
        { statusCode: 503, code: 'STORAGE_NOT_CONFIGURED' },
    );
});
