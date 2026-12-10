import prisma from '../config/prisma.js';
import { AppError } from './AppError.js';

const isAllowedByPermissions = (permissions, permission) => {
    if (Array.isArray(permissions)) {
        return permissions.includes(permission);
    }
    return Boolean(
        permissions
        && typeof permissions === 'object'
        && permissions[permission] === true,
    );
};

export const assertStoreAccess = async (user, storeId, permission) => {
    const store = await prisma.store.findUnique({
        where: { id: storeId },
        select: { id: true, merchantId: true },
    });
    if (!store) {
        throw new AppError('Store not found.', 404, 'STORE_NOT_FOUND');
    }
    if (user.role === 'ADMIN') {
        return store;
    }

    const merchant = await prisma.merchant.findUnique({
        where: { userId: user.id },
        select: { id: true },
    });
    if (merchant?.id === store.merchantId) {
        return store;
    }

    const employee = await prisma.storeEmployee.findUnique({
        where: { storeId_userId: { storeId, userId: user.id } },
        select: { permissions: true },
    });
    if (employee && isAllowedByPermissions(employee.permissions, permission)) {
        return store;
    }

    throw new AppError('You are not authorized to manage this store.', 403, 'STORE_ACCESS_DENIED');
};
