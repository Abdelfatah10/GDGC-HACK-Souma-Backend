import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const emptyToUndefined = (value) => (
    typeof value === 'string' && value.trim() === '' ? undefined : value
);

const optionalText = z.preprocess(
    emptyToUndefined,
    z.string().optional(),
);

const optionalUrl = z.preprocess(
    emptyToUndefined,
    z.string().url().optional(),
);

const booleanFromEnv = z.preprocess((value) => {
    if (value === undefined || value === 'false' || value === false) {
        return false;
    }
    if (value === 'true' || value === true) {
        return true;
    }
    return value;
}, z.boolean());

const optionalPort = z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(65535).optional(),
);

const tokenDuration = z.string().regex(/^\d+(s|m|h|d)$/, 'Use a duration such as 15m or 7d.');
const tokenExpiry = (legacyName, defaultValue) => z.preprocess(
    (value) => emptyToUndefined(value) ?? emptyToUndefined(process.env[legacyName]),
    tokenDuration.default(defaultValue),
);

const corsOrigin = z.string().url().refine((value) => {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && url.origin === value;
}, 'CORS origins must be bare HTTP(S) origins.');

const envSchema = z.object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(9000),
    DATABASE_URL: z.string().trim().min(1, 'DATABASE_URL is required'),
    ADMIN_EMAIL: z.preprocess(
        emptyToUndefined,
        z.string().trim().email('ADMIN_EMAIL must be a valid email address.').optional(),
    ),
    ADMIN_PASSWORD: z.preprocess(
        emptyToUndefined,
        z.string().optional(),
    ),
    ADMIN_NAME: optionalText,
    FRONTEND_URL: optionalUrl,
    CORS_ORIGINS: z.preprocess(
        (value) => (
            typeof value === 'string'
                ? value.split(',').map((origin) => origin.trim()).filter(Boolean)
                : []
        ),
        z.array(corsOrigin),
    ),
    MAINTENANCE_MODE: booleanFromEnv,

    GOOGLE_CLIENT_ID: optionalText,
    GOOGLE_CLIENT_SECRET: optionalText,
    RECAPTCHA_SECRET: optionalText,

    EMAIL_USER: optionalText,
    EMAIL_PASSWORD: optionalText,
    EMAIL_FROM: optionalText,
    EMAIL_PASS: optionalText,
    EMAIL_HOST: optionalText,
    EMAIL_PORT: optionalPort,
    EMAIL_SECURE: booleanFromEnv,
    IS_USING_BREVO: booleanFromEnv,
    BREVO_API_KEY: optionalText,
    BREVO_SENDER_EMAIL: optionalText,
    BREVO_SENDER_NAME: optionalText,

    JWT_ACCESS_SECRET: z.string().trim().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters.'),
    JWT_REFRESH_SECRET: z.string().trim().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters.'),
    JWT_ACCESS_EXPIRES_IN: tokenExpiry('JWT_EXPIRES_IN_ACCESS', '15m'),
    JWT_REFRESH_EXPIRES_IN: tokenExpiry('JWT_EXPIRES_IN_REFRESH', '7d'),
    JWT_EXPIRES_IN_ACCESS: optionalText,
    JWT_EXPIRES_IN_REFRESH: optionalText,

    R2_ACCOUNT_ID: optionalText,
    R2_BUCKET_NAME: optionalText,
    R2_PUBLIC_URL: optionalUrl,
    CLOUDFLARE_ACCOUNT_ID: optionalText,
    R2_ACCESS_KEY_ID: optionalText,
    R2_SECRET_ACCESS_KEY: optionalText,
    BUCKET_NAME: optionalText,
    PUBLIC_URL: optionalUrl,

    REDIS_URL: optionalUrl,
    AI_PROVIDER: optionalText,
    AI_API_KEY: optionalText,
    AI_MODEL: optionalText,
    GEMINI_API_KEY: optionalText,
    GEMINI_MODEL: optionalText,
    PAYMENT_PROVIDER: optionalText,
    PAYMENT_API_KEY: optionalText,
    PAYMENT_WEBHOOK_SECRET: optionalText,
    DELIVERY_PROVIDER: optionalText,
    DELIVERY_CREDENTIALS_ENCRYPTION_KEY: z.preprocess(
        emptyToUndefined,
        z.string().regex(/^[0-9a-fA-F]{64}$/, 'Use a 64-character hexadecimal AES-256 key.').optional(),
    ),
    SMS_PROVIDER: optionalText,
    SMS_API_KEY: optionalText,
    SMS_SENDER_ID: optionalText,
}).superRefine((config, context) => {
    if (Boolean(config.ADMIN_EMAIL) !== Boolean(config.ADMIN_PASSWORD)) {
        context.addIssue({
            code: 'custom',
            message: 'ADMIN_EMAIL and ADMIN_PASSWORD must both be configured to create the default admin.',
            path: ['ADMIN_EMAIL'],
        });
    }
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
    const details = parsedEnv.error.issues
        .map(({ path, message }) => `${path.join('.') || 'environment'}: ${message}`)
        .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
}

export const ENV = parsedEnv.data;
