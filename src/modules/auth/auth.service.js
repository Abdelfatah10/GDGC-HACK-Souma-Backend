import bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'node:crypto';
import { ENV } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { assertEmailDeliveryConfigured, sendEmail } from '../../services/email.service.js';
import { verifyGoogleToken } from '../../services/google.service.js';
import { resetPasswordTemplate } from '../../services/templates/reset-password.template.js';
import { verifyEmailTemplate } from '../../services/templates/verify-email.template.js';
import {
    clearAuthCookies,
    generateAccessToken,
    generateRefreshToken,
    setAuthCookies,
    verifyRefreshToken,
} from '../../services/jwt.service.js';
import * as authRepository from '../../repositories/auth.repository.js';

const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;
const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;
const PASSWORD_HASH_ROUNDS = 12;
const TOKEN_TYPES = {
    EMAIL_VERIFICATION: 'EMAIL_VERIFICATION',
    PASSWORD_RESET: 'PASSWORD_RESET',
};

const dummyPasswordHash = bcrypt.hash('invalid-login-placeholder', PASSWORD_HASH_ROUNDS);

const authError = (message, statusCode, code) => new AppError(message, statusCode, code);

const assertAuthEmailConfigured = () => {
    assertEmailDeliveryConfigured();
    if (!ENV.FRONTEND_URL) {
        throw authError('FRONTEND_URL is required for email action links.', 503, 'EMAIL_LINKS_UNAVAILABLE');
    }
};

const toPublicUser = (user) => {
    if (!user) {
        return null;
    }

    const {
        id,
        fullName,
        email,
        phone,
        avatar,
        role,
        status,
        emailVerifiedAt,
        phoneVerifiedAt,
        createdAt,
        updatedAt,
    } = user;

    return {
        id,
        fullName,
        email,
        phone,
        avatar,
        role,
        status,
        emailVerifiedAt,
        phoneVerifiedAt,
        createdAt,
        updatedAt,
    };
};

const hashActionToken = (token) => createHash('sha256').update(token).digest('hex');
const normalizeEmail = (email) => email.trim().toLowerCase();
const normalizePhone = (phone) => phone.replace(/[\s()-]/g, '');

const createSession = (user) => {
    const payload = {
        sub: user.id,
        role: user.role,
        tokenVersion: user.tokenVersion,
    };
    return {
        user: toPublicUser(user),
        accessToken: generateAccessToken(payload),
        refreshToken: generateRefreshToken(payload),
    };
};

const storeAndSendActionToken = async ({ user, type, ttlMs, template }) => {
    const rawToken = randomBytes(32).toString('base64url');
    const tokenHash = hashActionToken(rawToken);
    await authRepository.replaceActionToken({
        userId: user.id,
        token: tokenHash,
        type,
        expiresAt: new Date(Date.now() + ttlMs),
    });

    try {
        await sendEmail(user.email, template(rawToken));
    } catch (error) {
        await authRepository.deleteActionToken(tokenHash);
        throw error;
    }
};

const findValidActionToken = async (rawToken, type) => {
    const record = await authRepository.findActionToken(hashActionToken(rawToken), type);
    if (!record || record.expiresAt <= new Date()) {
        throw authError('This link is invalid or has expired.', 400, 'INVALID_OR_EXPIRED_TOKEN');
    }
    return record;
};

const throwIfUnavailable = (user) => {
    if (!user || user.status !== 'ACTIVE') {
        throw authError('Invalid credentials.', 401, 'INVALID_CREDENTIALS');
    }
};

export const register = async ({
    fullName,
    email,
    phone,
    password,
    role,
    merchantProfile,
}) => {
    if (!email || phone) {
        throw authError(
            'Email registration is currently supported. Phone registration requires an SMS provider.',
            503,
            'PHONE_VERIFICATION_UNAVAILABLE',
        );
    }

    assertAuthEmailConfigured();
    const normalizedEmail = normalizeEmail(email);
    const normalizedPhone = phone ? normalizePhone(phone) : undefined;
    const passwordHash = await bcrypt.hash(password, PASSWORD_HASH_ROUNDS);

    let user;
    try {
        user = await authRepository.createLocalUser({
            fullName: fullName.trim(),
            email: normalizedEmail,
            phone: normalizedPhone,
            passwordHash,
            role,
            ...(merchantProfile ? { merchantProfile } : {}),
        });
    } catch (error) {
        if (error?.code === 'P2002') {
            throw authError('An account already uses this email or phone.', 409, 'ACCOUNT_ALREADY_EXISTS');
        }
        throw error;
    }

    await storeAndSendActionToken({
        user,
        type: TOKEN_TYPES.EMAIL_VERIFICATION,
        ttlMs: EMAIL_VERIFICATION_TTL_MS,
        template: verifyEmailTemplate,
    });

    return toPublicUser(user);
};

export const resendEmailVerification = async (email) => {
    assertAuthEmailConfigured();
    const user = await authRepository.findAuthUserByEmail(normalizeEmail(email));
    if (!user || user.status !== 'ACTIVE' || user.emailVerifiedAt) {
        return;
    }

    await storeAndSendActionToken({
        user,
        type: TOKEN_TYPES.EMAIL_VERIFICATION,
        ttlMs: EMAIL_VERIFICATION_TTL_MS,
        template: verifyEmailTemplate,
    });
};

export const verifyEmail = async (rawToken) => {
    const record = await findValidActionToken(rawToken, TOKEN_TYPES.EMAIL_VERIFICATION);
    const user = await authRepository.completeEmailVerification({
        tokenId: record.id,
        userId: record.userId,
        now: new Date(),
    });
    if (!user) {
        throw authError('This link is invalid or has expired.', 400, 'INVALID_OR_EXPIRED_TOKEN');
    }
    return toPublicUser(user);
};

export const login = async ({ identifier, password }) => {
    const isEmailLogin = identifier.includes('@');
    const normalizedIdentifier = isEmailLogin
        ? normalizeEmail(identifier)
        : normalizePhone(identifier);
    const user = await authRepository.findAuthUserByIdentifier(normalizedIdentifier);
    const passwordHash = user?.passwordHash || await dummyPasswordHash;
    const passwordMatches = await bcrypt.compare(password, passwordHash);

    if (!user || !passwordMatches || user.status !== 'ACTIVE') {
        throw authError('Invalid credentials.', 401, 'INVALID_CREDENTIALS');
    }
    if (isEmailLogin && user.email && !user.emailVerifiedAt) {
        throw authError('Verify your email address before signing in.', 403, 'EMAIL_NOT_VERIFIED');
    }
    if (!isEmailLogin && !user.phoneVerifiedAt) {
        throw authError('Verify your phone number before signing in.', 403, 'PHONE_NOT_VERIFIED');
    }

    return createSession(user);
};

export const loginWithGoogle = async (credential) => {
    const profile = await verifyGoogleToken(credential);
    const email = normalizeEmail(profile.email);
    let user = await authRepository.findAuthUserByGoogleId(profile.googleId);

    if (!user) {
        const existingUser = await authRepository.findAuthUserByEmail(email);
        if (existingUser) {
            if (!existingUser.emailVerifiedAt) {
                throw authError(
                    'Verify the existing email account before linking Google.',
                    409,
                    'EMAIL_NOT_VERIFIED',
                );
            }
            if (existingUser.googleId && existingUser.googleId !== profile.googleId) {
                throw authError('This email is already linked to another Google account.', 409, 'ACCOUNT_LINK_CONFLICT');
            }
            try {
                user = existingUser.googleId
                    ? existingUser
                    : await authRepository.linkGoogleAccount(existingUser.id, profile.googleId);
            } catch (error) {
                if (error?.code === 'P2002' || error?.code === 'P2025') {
                    throw authError('This Google account is already linked.', 409, 'ACCOUNT_LINK_CONFLICT');
                }
                throw error;
            }
            if (!user) {
                throw authError('This Google account is already linked.', 409, 'ACCOUNT_LINK_CONFLICT');
            }
        } else {
            try {
                user = await authRepository.createGoogleUser({
                    fullName: profile.fullName,
                    email,
                    googleId: profile.googleId,
                    authProvider: 'GOOGLE',
                    avatar: profile.avatar,
                    emailVerifiedAt: new Date(),
                });
            } catch (error) {
                if (error?.code === 'P2002') {
                    throw authError('This Google account is already linked.', 409, 'ACCOUNT_LINK_CONFLICT');
                }
                throw error;
            }
        }
    }

    throwIfUnavailable(user);
    return createSession(user);
};

export const requestPasswordReset = async (email) => {
    assertAuthEmailConfigured();
    const user = await authRepository.findAuthUserByEmail(normalizeEmail(email));
    if (!user || user.status !== 'ACTIVE') {
        return;
    }

    await storeAndSendActionToken({
        user,
        type: TOKEN_TYPES.PASSWORD_RESET,
        ttlMs: PASSWORD_RESET_TTL_MS,
        template: resetPasswordTemplate,
    });
};

export const resetPassword = async ({ token: rawToken, password }) => {
    const record = await findValidActionToken(rawToken, TOKEN_TYPES.PASSWORD_RESET);
    const passwordHash = await bcrypt.hash(password, PASSWORD_HASH_ROUNDS);
    const reset = await authRepository.completePasswordReset({
        tokenId: record.id,
        userId: record.userId,
        passwordHash,
        now: new Date(),
    });
    if (!reset) {
        throw authError('This link is invalid or has expired.', 400, 'INVALID_OR_EXPIRED_TOKEN');
    }
};

export const refreshSession = async (rawToken) => {
    const payload = verifyRefreshToken(rawToken);
    const user = await authRepository.rotateTokenVersion({
        userId: payload.sub,
        currentVersion: payload.tokenVersion,
    });
    if (!user) {
        throw authError('Refresh token is invalid or has been revoked.', 401, 'INVALID_REFRESH_TOKEN');
    }
    return createSession(user);
};

export const logout = async (rawToken) => {
    const payload = verifyRefreshToken(rawToken);
    const user = await authRepository.rotateTokenVersion({
        userId: payload.sub,
        currentVersion: payload.tokenVersion,
    });
    if (!user) {
        throw authError('Refresh token is invalid or has been revoked.', 401, 'INVALID_REFRESH_TOKEN');
    }
};

export const setSessionCookies = setAuthCookies;
export const clearSessionCookies = clearAuthCookies;
