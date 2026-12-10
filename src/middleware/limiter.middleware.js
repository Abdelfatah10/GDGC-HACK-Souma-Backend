
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { createHash } from 'node:crypto';
import { logger } from '../utils/logger.js';

const getIpKey = (req) => ipKeyGenerator(req.ip);

const getAccountIpKey = (req) => {
    const identifier = String(req.body?.identifier || req.body?.email || req.body?.phone || '')
        .trim()
        .toLowerCase();

    const ip = ipKeyGenerator(req.ip);
    const accountHash = identifier
        ? createHash('sha256').update(identifier).digest('hex')
        : 'unknown';

    return `${ip}:${accountHash}`;
};

const createLimiter = ({
    windowMs,
    max,
    message,
    code = 'TOO_MANY_REQUESTS',
    keyGenerator,
}) =>
    rateLimit({
        windowMs,
        max,
        keyGenerator,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        handler: (req, res) => {
            logger.warn('Rate limit exceeded', {
                requestId: req.id,
                path: req.originalUrl,
            });

            res.status(429).json({
                success: false,
                code,
                message,
                errors: [
                    {
                        field: 'global',
                        message,
                    },
                ],
            });
        },
    });

// General API protection
export const GlobalLimiter = createLimiter({
    windowMs: 60 * 1000,
    max: 300,
    message: 'Too many requests. Please try again in a minute.',
    keyGenerator: getIpKey,
});

export const RegistrationLimiter = createLimiter({
    windowMs: 60 * 60 * 1000,
    max: 5,
    message: 'Too many registration attempts. Please try again later.',
    keyGenerator: getIpKey,
});

// Login: IP protection
export const LoginIpLimiter = createLimiter({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: 'Too many login attempts. Please try again later.',
    keyGenerator: getIpKey,
});

// Login: Account protection
export const LoginAccountLimiter = createLimiter({
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: 'Too many login attempts for this account.',
    keyGenerator: getAccountIpKey,
});

// Password reset
export const ForgetPasswordLimiter = createLimiter({
    windowMs: 60 * 60 * 1000,
    max: 5,
    message: 'Too many password reset requests. Please try again later.',
    keyGenerator: getIpKey,
});

export const ResendVerificationLimiter = createLimiter({
    windowMs: 60 * 60 * 1000,
    max: 5,
    message: 'Too many verification requests. Please try again later.',
    keyGenerator: getAccountIpKey,
});
