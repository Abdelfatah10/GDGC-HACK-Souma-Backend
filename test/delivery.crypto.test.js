import test from 'node:test';
import assert from 'node:assert/strict';
import {
    decryptCredentials,
    encryptCredentials,
} from '../src/modules/delivery/credential.crypto.js';

test('delivery credential encryption is authenticated and round-trips', () => {
    const previousKey = process.env.DELIVERY_CREDENTIALS_ENCRYPTION_KEY;
    process.env.DELIVERY_CREDENTIALS_ENCRYPTION_KEY = '11'.repeat(32);
    try {
        const original = { apiKey: 'secret-key', accountId: 'A-123' };
        const encrypted = encryptCredentials(original);

        assert.equal(encrypted.alg, 'aes-256-gcm');
        assert.equal(encrypted.v, 1);
        assert.notEqual(encrypted.ciphertext, JSON.stringify(original));
        assert.deepEqual(decryptCredentials(encrypted), original);
    } finally {
        if (previousKey === undefined) delete process.env.DELIVERY_CREDENTIALS_ENCRYPTION_KEY;
        else process.env.DELIVERY_CREDENTIALS_ENCRYPTION_KEY = previousKey;
    }
});

test('delivery credential encryption requires the configured 64-character hex key', () => {
    const previousKey = process.env.DELIVERY_CREDENTIALS_ENCRYPTION_KEY;
    delete process.env.DELIVERY_CREDENTIALS_ENCRYPTION_KEY;
    try {
        assert.throws(
            () => encryptCredentials({ apiKey: 'secret' }),
            /DELIVERY_CREDENTIALS_ENCRYPTION_KEY is required/,
        );
    } finally {
        if (previousKey === undefined) delete process.env.DELIVERY_CREDENTIALS_ENCRYPTION_KEY;
        else process.env.DELIVERY_CREDENTIALS_ENCRYPTION_KEY = previousKey;
    }
});
