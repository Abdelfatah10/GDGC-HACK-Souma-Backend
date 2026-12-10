import prisma from '../config/prisma.js';

const authUserSelect = {
    id: true,
    fullName: true,
    email: true,
    phone: true,
    passwordHash: true,
    avatar: true,
    authProvider: true,
    googleId: true,
    role: true,
    status: true,
    tokenVersion: true,
    emailVerifiedAt: true,
    phoneVerifiedAt: true,
    createdAt: true,
    updatedAt: true,
};

export const findAuthUserByEmail = (email) => prisma.user.findUnique({
    where: { email },
    select: authUserSelect,
});

export const findAuthUserByGoogleId = (googleId) => prisma.user.findUnique({
    where: { googleId },
    select: authUserSelect,
});

export const findAuthUserByIdentifier = (identifier) => {
    const isEmail = identifier.includes('@');
    return prisma.user.findUnique({
        where: isEmail ? { email: identifier } : { phone: identifier },
        select: authUserSelect,
    });
};

export const findAuthUserById = (id) => prisma.user.findUnique({
    where: { id },
    select: authUserSelect,
});

export const createLocalUser = ({ merchantProfile, ...data }) => prisma.user.create({
    data: {
        ...data,
        preferences: { create: {} },
        ...(merchantProfile ? { merchant: { create: merchantProfile } } : {}),
    },
    select: authUserSelect,
});

export const createGoogleUser = (data) => prisma.user.create({
    data: {
        ...data,
        preferences: { create: {} },
    },
    select: authUserSelect,
});

export const linkGoogleAccount = (id, googleId) => prisma.user.update({
    where: { id, googleId: null },
    data: { googleId, authProvider: 'GOOGLE' },
    select: authUserSelect,
});

export const replaceActionToken = async ({ userId, token, type, expiresAt }) => (
    prisma.$transaction(async (tx) => {
        await tx.token.deleteMany({ where: { userId, type } });
        return tx.token.create({
            data: { userId, token, type, expiresAt },
        });
    })
);

export const findActionToken = (token, type) => prisma.token.findFirst({
    where: { token, type },
    select: { id: true, userId: true, expiresAt: true },
});

export const deleteActionToken = (token) => prisma.token.deleteMany({
    where: { token },
});

export const completeEmailVerification = async ({ tokenId, userId, now }) => (
    prisma.$transaction(async (tx) => {
        const consumed = await tx.token.deleteMany({
            where: {
                id: tokenId,
                type: 'EMAIL_VERIFICATION',
                expiresAt: { gt: now },
            },
        });
        if (consumed.count !== 1) {
            return null;
        }

        const activeUser = await tx.user.findFirst({
            where: { id: userId, status: 'ACTIVE' },
            select: { id: true },
        });
        if (!activeUser) {
            return null;
        }

        const user = await tx.user.update({
            where: { id: userId },
            data: { emailVerifiedAt: now },
            select: authUserSelect,
        });
        await tx.token.deleteMany({
            where: { userId, type: 'EMAIL_VERIFICATION' },
        });
        return user;
    })
);

export const completePasswordReset = async ({ tokenId, userId, passwordHash, now }) => (
    prisma.$transaction(async (tx) => {
        const consumed = await tx.token.deleteMany({
            where: {
                id: tokenId,
                type: 'PASSWORD_RESET',
                expiresAt: { gt: now },
            },
        });
        if (consumed.count !== 1) {
            return false;
        }

        const activeUser = await tx.user.findFirst({
            where: { id: userId, status: 'ACTIVE' },
            select: { id: true },
        });
        if (!activeUser) {
            return false;
        }

        await tx.user.update({
            where: { id: userId },
            data: {
                passwordHash,
                tokenVersion: { increment: 1 },
            },
        });
        await tx.token.deleteMany({
            where: { userId, type: 'PASSWORD_RESET' },
        });
        return true;
    })
);

export const rotateTokenVersion = async ({ userId, currentVersion }) => (
    prisma.$transaction(async (tx) => {
        const updated = await tx.user.updateMany({
            where: {
                id: userId,
                status: 'ACTIVE',
                tokenVersion: currentVersion,
            },
            data: { tokenVersion: { increment: 1 } },
        });
        if (updated.count !== 1) {
            return null;
        }
        return tx.user.findUnique({
            where: { id: userId },
            select: authUserSelect,
        });
    })
);
