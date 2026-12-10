import crypto from 'node:crypto';

const envelopeVersion = 1;

const keyFromEnvironment = () => {
    const value = process.env.DELIVERY_CREDENTIALS_ENCRYPTION_KEY;
    if (!value) {
        throw new Error('DELIVERY_CREDENTIALS_ENCRYPTION_KEY is required for delivery credentials.');
    }

    if (!/^[a-fA-F0-9]{64}$/.test(value)) {
        throw new Error('DELIVERY_CREDENTIALS_ENCRYPTION_KEY must be exactly 64 hexadecimal characters.');
    }
    return Buffer.from(value, 'hex');
};

export const encryptCredentials = (credentials) => {
    const key = keyFromEnvironment();
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const plaintext = Buffer.from(JSON.stringify(credentials), 'utf8');
    const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);

    return {
        v: envelopeVersion,
        alg: 'aes-256-gcm',
        iv: iv.toString('base64'),
        tag: cipher.getAuthTag().toString('base64'),
        ciphertext: encrypted.toString('base64'),
    };
};

export const decryptCredentials = (envelope) => {
    if (
        !envelope
        || envelope.v !== envelopeVersion
        || envelope.alg !== 'aes-256-gcm'
        || typeof envelope.iv !== 'string'
        || typeof envelope.tag !== 'string'
        || typeof envelope.ciphertext !== 'string'
    ) {
        throw new Error('Invalid encrypted delivery credentials.');
    }

    const key = keyFromEnvironment();
    const decipher = crypto.createDecipheriv(
        'aes-256-gcm',
        key,
        Buffer.from(envelope.iv, 'base64'),
    );
    decipher.setAuthTag(Buffer.from(envelope.tag, 'base64'));
    const decrypted = Buffer.concat([
        decipher.update(Buffer.from(envelope.ciphertext, 'base64')),
        decipher.final(),
    ]);
    return JSON.parse(decrypted.toString('utf8'));
};
