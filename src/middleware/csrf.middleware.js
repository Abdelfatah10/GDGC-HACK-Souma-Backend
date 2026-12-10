import { ENV } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const trustedOrigins = new Set([
    ...(ENV.FRONTEND_URL ? [new URL(ENV.FRONTEND_URL).origin] : []),
    ...ENV.CORS_ORIGINS,
]);

export const requireTrustedOrigin = (req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
        return next();
    }

    const origin = req.get('origin');
    const hasAuthCookies = Boolean(req.cookies?.accessToken || req.cookies?.refreshToken);
    if (
        (origin && !trustedOrigins.has(origin))
        || (!origin && hasAuthCookies)
    ) {
        return next(new AppError('Request origin is not allowed.', 403, 'CSRF_VALIDATION_FAILED'));
    }

    next();
};
