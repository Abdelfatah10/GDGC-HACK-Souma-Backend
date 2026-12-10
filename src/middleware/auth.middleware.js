import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as authRepository from '../repositories/auth.repository.js';
import { verifyAccessToken } from '../services/jwt.service.js';

const invalidAccessToken = () => new AppError('Authentication is required.', 401, 'INVALID_ACCESS_TOKEN');

const requestToken = (req) => {
    const authorization = req.get('authorization');
    const bearerToken = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    return bearerToken || req.cookies?.accessToken;
};

const attachAuthenticatedUser = async (req, token) => {
    const payload = verifyAccessToken(token);
    const user = await authRepository.findAuthUserById(payload.sub);
    if (
        !user
        || user.status !== 'ACTIVE'
        || user.tokenVersion !== payload.tokenVersion
    ) {
        throw invalidAccessToken();
    }

    req.user = {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        avatar: user.avatar,
        role: user.role,
        status: user.status,
    };
};

export const authenticate = asyncHandler(async (req, res, next) => {
    const token = requestToken(req);
    if (!token) {
        return next(new AppError('Authentication is required.', 401, 'MISSING_ACCESS_TOKEN'));
    }

    await attachAuthenticatedUser(req, token);
    next();
});

export const optionalAuthenticate = asyncHandler(async (req, res, next) => {
    const token = requestToken(req);
    if (token) {
        await attachAuthenticatedUser(req, token);
    }
    next();
});

export const authorize = (...allowedRoles) => (req, res, next) => {
    if (!req.user) {
        return next(new AppError('Authentication is required.', 401, 'MISSING_ACCESS_TOKEN'));
    }
    if (!allowedRoles.includes(req.user.role)) {
        return next(new AppError('You do not have permission to perform this action.', 403, 'FORBIDDEN'));
    }
    next();
};
