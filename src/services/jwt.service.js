import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { ENV } from '../config/env.js';
import { Errors } from '../errors/errors.js';

const ISSUER = 'Souma';
const AUDIENCE = 'Souma Marketplace API';

const durationToMilliseconds = (duration) => {
    const [, amount, unit] = duration.match(/^(\d+)(s|m|h|d)$/);
    const unitMilliseconds = {
        s: 1000,
        m: 60 * 1000,
        h: 60 * 60 * 1000,
        d: 24 * 60 * 60 * 1000,
    };
    return Number(amount) * unitMilliseconds[unit];
};

// Access Token Functions
export const generateAccessToken = (payload) => {
    return jwt.sign(payload, ENV.JWT_ACCESS_SECRET, {
        algorithm: 'HS256',
        expiresIn: ENV.JWT_ACCESS_EXPIRES_IN,
        issuer: ISSUER,
        audience: AUDIENCE,
        jwtid: randomUUID(),
    });
};

export const verifyAccessToken = (token) => {
    if (!token) {
        throw Errors.MISSING_ACCESS_TOKEN();
    }
    try {
        const payload = jwt.verify(token, ENV.JWT_ACCESS_SECRET, {
            algorithms: ['HS256'],
            issuer: ISSUER,
            audience: AUDIENCE,
        });
        if (
            typeof payload !== 'object'
            || typeof payload.sub !== 'string'
            || !Number.isInteger(payload.tokenVersion)
        ) {
            throw Errors.INVALID_ACCESS_TOKEN();
        }
        return payload;
    } catch (error) {
        if (error?.code === 'INVALID_ACCESS_TOKEN') {
            throw error;
        }
        if (error?.name === 'TokenExpiredError') {
            throw Errors.EXPIRED_ACCESS_TOKEN();
        }
        throw Errors.INVALID_ACCESS_TOKEN();
    }
};

// Refresh Token Functions
export const generateRefreshToken = (payload) => {
    return jwt.sign(payload, ENV.JWT_REFRESH_SECRET, {
        algorithm: 'HS256',
        expiresIn: ENV.JWT_REFRESH_EXPIRES_IN,
        issuer: ISSUER,
        audience: AUDIENCE,
        jwtid: randomUUID(),
    });
};

export const verifyRefreshToken = (token) => {
    if (!token) {
        throw Errors.MISSING_REFRESH_TOKEN();
    }
    try {
        const payload = jwt.verify(token, ENV.JWT_REFRESH_SECRET, {
            algorithms: ['HS256'],
            issuer: ISSUER,
            audience: AUDIENCE,
        });
        if (
            typeof payload !== 'object'
            || typeof payload.sub !== 'string'
            || !Number.isInteger(payload.tokenVersion)
            || typeof payload.jti !== 'string'
        ) {
            throw Errors.INVALID_REFRESH_TOKEN();
        }
        return payload;
    } catch (error) {
        if (error?.code === 'INVALID_REFRESH_TOKEN') {
            throw error;
        }
        if (error?.name === 'TokenExpiredError') {
            throw Errors.EXPIRED_REFRESH_TOKEN();
        }
        throw Errors.INVALID_REFRESH_TOKEN();
    }
};


// Cookie Management Functions
export const setAuthCookies = (res, accessToken, refreshToken) => {
    const sharedCookieOptions = {
        httpOnly: true,
        sameSite: ENV.NODE_ENV === 'production' ? 'none' : 'lax',
        secure: ENV.NODE_ENV === 'production',
    };
    res.cookie('accessToken', accessToken, {
        ...sharedCookieOptions,
        path: '/',
        maxAge: durationToMilliseconds(ENV.JWT_ACCESS_EXPIRES_IN),
    });
    res.cookie('refreshToken', refreshToken, {
        ...sharedCookieOptions,
        path: '/api/v1/auth',
        maxAge: durationToMilliseconds(ENV.JWT_REFRESH_EXPIRES_IN),
    });
};

export const clearAuthCookies = (res) => {
    const sharedCookieOptions = {
        httpOnly: true,
        sameSite: ENV.NODE_ENV === 'production' ? 'none' : 'lax',
        secure: ENV.NODE_ENV === 'production',
    };
    res.clearCookie('accessToken', { ...sharedCookieOptions, path: '/' });
    res.clearCookie('refreshToken', { ...sharedCookieOptions, path: '/api/v1/auth' });
};
