import { OAuth2Client } from 'google-auth-library';
import { ENV } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { Errors } from '../errors/errors.js';

const getClient = () => {
    if (!ENV.GOOGLE_CLIENT_ID) {
        throw new AppError('Google sign-in is not configured.', 503, 'GOOGLE_AUTH_UNAVAILABLE');
    }
    return new OAuth2Client(ENV.GOOGLE_CLIENT_ID);
};

export async function verifyGoogleToken(token) {
    if (!token) {
        throw Errors.MISSING_GOOGLE_TOKEN();
    }
    if (!ENV.GOOGLE_CLIENT_ID) {
        throw new AppError('Google sign-in is not configured.', 503, 'GOOGLE_AUTH_UNAVAILABLE');
    }

    let payload;
    try {
        const ticket = await getClient().verifyIdToken({
            idToken: token,
            audience: ENV.GOOGLE_CLIENT_ID,
        });
        payload = ticket.getPayload();
    } catch {
        throw Errors.INVALID_GOOGLE_TOKEN();
    }

    if (!payload?.sub || !payload.email || payload.email_verified !== true) {
        throw Errors.INVALID_GOOGLE_TOKEN_PAYLOAD();
    }

    return {
        email: payload.email,
        googleId: payload.sub,
        fullName: payload.name
            || [payload.given_name, payload.family_name].filter(Boolean).join(' ')
            || payload.email,
        avatar: payload.picture || null,
    };
}