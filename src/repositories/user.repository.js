import prisma from '../config/prisma.js';

const userProfileSelect = {
    id: true,
    fullName: true,
    email: true,
    phone: true,
    avatar: true,
    role: true,
    status: true,
    emailVerifiedAt: true,
    phoneVerifiedAt: true,
    createdAt: true,
    updatedAt: true,
    preferences: {
        select: {
            pushEnabled: true,
            emailEnabled: true,
            dealsEnabled: true,
            priceDropsEnabled: true,
            orderUpdatesEnabled: true,
            aiRecommendationsEnabled: true,
        },
    },
};

const addressInclude = {
    commune: {
        select: {
            id: true,
            name: true,
            nameAr: true,
            nameFr: true,
            wilaya: {
                select: {
                    id: true,
                    name: true,
                    nameAr: true,
                    nameFr: true,
                },
            },
        },
    },
};

export const findUserProfile = (userId) => prisma.user.findUnique({
    where: { id: userId },
    select: userProfileSelect,
});

export const updateUserProfile = (userId, data) => prisma.user.update({
    where: { id: userId },
    data,
    select: userProfileSelect,
});

export const deactivateUser = (userId) => prisma.$transaction(async (tx) => {
    const user = await tx.user.update({
        where: { id: userId },
        data: {
            status: 'DELETED',
            tokenVersion: { increment: 1 },
        },
        select: { id: true, status: true },
    });
    await tx.token.deleteMany({ where: { userId } });
    return user;
});

export const listUserAddresses = (userId) => prisma.address.findMany({
    where: { userId },
    include: addressInclude,
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
});

export const findCommune = (communeId) => prisma.commune.findUnique({
    where: { id: communeId },
    select: { id: true },
});

export const createUserAddress = async (userId, data) => (
    prisma.$transaction(async (tx) => {
        const addressCount = await tx.address.count({ where: { userId } });
        const isDefault = data.isDefault === true || addressCount === 0;
        if (isDefault) {
            await tx.address.updateMany({
                where: { userId },
                data: { isDefault: false },
            });
        }

        return tx.address.create({
            data: { ...data, userId, isDefault },
            include: addressInclude,
        });
    })
);

export const updateUserAddress = async (userId, addressId, data) => (
    prisma.$transaction(async (tx) => {
        const address = await tx.address.findFirst({
            where: { id: addressId, userId },
            select: { id: true },
        });
        if (!address) {
            return null;
        }

        if (data.isDefault === true) {
            await tx.address.updateMany({
                where: { userId },
                data: { isDefault: false },
            });
        }

        return tx.address.update({
            where: { id: addressId },
            data,
            include: addressInclude,
        });
    })
);

export const deleteUserAddress = async (userId, addressId) => {
    const deleted = await prisma.address.deleteMany({
        where: { id: addressId, userId },
    });
    return deleted.count === 1;
};

export const getNotificationPreferences = (userId) => prisma.notificationPreference.upsert({
    where: { userId },
    create: { userId },
    update: {},
    select: {
        pushEnabled: true,
        emailEnabled: true,
        dealsEnabled: true,
        priceDropsEnabled: true,
        orderUpdatesEnabled: true,
        aiRecommendationsEnabled: true,
    },
});

export const updateNotificationPreferences = (userId, data) => prisma.notificationPreference.upsert({
    where: { userId },
    create: { userId, ...data },
    update: data,
    select: {
        pushEnabled: true,
        emailEnabled: true,
        dealsEnabled: true,
        priceDropsEnabled: true,
        orderUpdatesEnabled: true,
        aiRecommendationsEnabled: true,
    },
});

export const listWilayas = () => prisma.wilaya.findMany({
    select: { id: true, name: true, nameAr: true, nameFr: true },
    orderBy: { id: 'asc' },
});

export const findWilaya = (id) => prisma.wilaya.findUnique({
    where: { id },
    select: { id: true },
});

export const listCommunes = (wilayaId) => prisma.commune.findMany({
    where: { wilayaId },
    select: {
        id: true,
        name: true,
        nameAr: true,
        nameFr: true,
        wilayaId: true,
    },
    orderBy: { name: 'asc' },
});
