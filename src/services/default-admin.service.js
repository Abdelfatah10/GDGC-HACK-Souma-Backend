import bcrypt from 'bcrypt';
import { ENV } from '../config/env.js';
import * as authRepository from '../repositories/auth.repository.js';

const PASSWORD_HASH_ROUNDS = 12;

const adminSetupError = (code, message) => Object.assign(new Error(message), { code });

export const createDefaultAdmin = async () => {
    if (!ENV.ADMIN_EMAIL || !ENV.ADMIN_PASSWORD) {
        return { status: 'not_configured' };
    }
    if (
        ENV.ADMIN_PASSWORD.length < 10
        || Buffer.byteLength(ENV.ADMIN_PASSWORD, 'utf8') > 72
    ) {
        throw adminSetupError(
            'ADMIN_PASSWORD_INVALID',
            'ADMIN_PASSWORD must be at least 10 characters and no more than 72 UTF-8 bytes.',
        );
    }

    const email = ENV.ADMIN_EMAIL.toLowerCase();
    const existingUser = await authRepository.findAuthUserByEmail(email);

    if (existingUser) {
        if (existingUser.role !== 'ADMIN') {
            throw adminSetupError(
                'ADMIN_EMAIL_IN_USE',
                'ADMIN_EMAIL belongs to a non-admin account; refusing to promote it.',
            );
        }
        return { status: 'already_exists' };
    }

    const passwordHash = await bcrypt.hash(ENV.ADMIN_PASSWORD, PASSWORD_HASH_ROUNDS);

    try {
        await authRepository.createLocalUser({
            fullName: ENV.ADMIN_NAME?.trim() || 'Administrator',
            email,
            passwordHash,
            role: 'ADMIN',
            emailVerifiedAt: new Date(),
        });
        return { status: 'created' };
    } catch (error) {
        if (error?.code !== 'P2002') {
            throw error;
        }

        const conflictingUser = await authRepository.findAuthUserByEmail(email);
        if (conflictingUser?.role === 'ADMIN') {
            return { status: 'already_exists' };
        }
        throw error;
    }
};
