import prisma from '../config/prisma.js';

const merchantInclude = {
    user: { select: { id: true, fullName: true, email: true, phone: true } },
    documents: { orderBy: { createdAt: 'desc' } },
    stores: { orderBy: { createdAt: 'desc' } },
};

export const findMerchantByUserId = (userId) => prisma.merchant.findUnique({
    where: { userId },
    include: merchantInclude,
});

export const findMerchantById = (merchantId) => prisma.merchant.findUnique({
    where: { id: merchantId },
    include: merchantInclude,
});

export const registerMerchant = ({ userId, businessName, businessType, description, logo }) => (
    prisma.$transaction(async (tx) => {
        const existing = await tx.merchant.findUnique({ where: { userId } });
        if (existing) {
            await tx.user.update({ where: { id: userId }, data: { role: 'MERCHANT' } });
            return existing;
        }

        const merchant = await tx.merchant.create({
            data: { userId, businessName, businessType, description, logo },
            include: merchantInclude,
        });
        await tx.user.update({
            where: { id: userId },
            data: { role: 'MERCHANT' },
        });
        return merchant;
    })
);

export const updateMerchantProfile = (userId, data) => prisma.merchant.update({
    where: { userId },
    data,
    include: merchantInclude,
});

export const listMerchantDocuments = (merchantId) => prisma.merchantDocument.findMany({
    where: { merchantId },
    orderBy: { createdAt: 'desc' },
});

export const createMerchantDocument = (merchantId, data) => prisma.merchantDocument.create({
    data: { merchantId, ...data },
});

export const deleteMerchantDocument = async (merchantId, documentId) => {
    const document = await prisma.merchantDocument.findFirst({
        where: { id: documentId, merchantId },
    });
    if (!document) return null;
    const result = await prisma.merchantDocument.deleteMany({
        where: { id: documentId, merchantId },
    });
    return result.count === 1 ? document : null;
};

export const listPendingMerchants = () => prisma.merchant.findMany({
    where: { verificationStatus: 'PENDING' },
    include: merchantInclude,
    orderBy: { createdAt: 'desc' },
});

export const listMerchants = () => prisma.merchant.findMany({
    include: merchantInclude,
    orderBy: { createdAt: 'desc' },
});

export const setMerchantVerification = ({ merchantId, status, now, notes }) => (
    prisma.$transaction(async (tx) => {
        const merchant = await tx.merchant.update({
            where: { id: merchantId },
            data: {
                verificationStatus: status,
                verifiedAt: status === 'VERIFIED' ? now : null,
            },
            include: merchantInclude,
        });
        await tx.merchantDocument.updateMany({
            where: { merchantId },
            data: { status, ...(notes ? { notes } : {}) },
        });
        if (status === 'VERIFIED') {
            await tx.user.update({
                where: { id: merchant.userId },
                data: { role: 'MERCHANT' },
            });
        }
        return merchant;
    })
);

export const findCommune = (communeId) => prisma.commune.findUnique({
    where: { id: communeId },
    select: { id: true },
});

export const getStoreAccess = async (userId, storeId) => {
    const store = await prisma.store.findUnique({
        where: { id: storeId },
        include: {
            merchant: { select: { id: true, userId: true } },
            employees: {
                where: { userId },
                select: { role: true, permissions: true },
            },
        },
    });
    if (!store) return null;
    const owner = store.merchant.userId === userId;
    return { store, owner, employee: store.employees[0] || null };
};

const slugify = (value) => value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);

export const createStore = async (merchantId, data) => {
    const base = slugify(data.name) || 'store';
    for (let attempt = 0; attempt < 5; attempt += 1) {
        const suffix = attempt === 0 ? '' : `-${Math.random().toString(36).slice(2, 8)}`;
        try {
            return await prisma.store.create({
                data: { ...data, merchantId, slug: `${base}${suffix}` },
                include: { commune: true, branches: true, employees: true },
            });
        } catch (error) {
            if (error?.code !== 'P2002') throw error;
        }
    }
    throw new Error('Unable to generate a unique store slug.');
};

export const listMerchantStores = (merchantId) => prisma.store.findMany({
    where: { merchantId },
    include: { commune: true, branches: true },
    orderBy: { createdAt: 'desc' },
});

export const listAuthorizedStores = (userId) => prisma.store.findMany({
    where: {
        OR: [
            { merchant: { userId } },
            { employees: { some: { userId } } },
        ],
    },
    include: { commune: true, branches: true },
    orderBy: { createdAt: 'desc' },
});

export const findStoreById = (storeId) => prisma.store.findUnique({
    where: { id: storeId },
    include: { commune: true, branches: true, employees: true },
});

export const updateStore = (storeId, data) => prisma.store.update({
    where: { id: storeId },
    data,
    include: { commune: true, branches: true, employees: true },
});

export const deleteStore = (storeId) => prisma.store.deleteMany({ where: { id: storeId } });

export const listBranches = (storeId) => prisma.storeBranch.findMany({
    where: { storeId },
    include: { commune: true },
    orderBy: [{ isMain: 'desc' }, { createdAt: 'asc' }],
});

export const createBranch = async (storeId, data) => (
    prisma.$transaction(async (tx) => {
        if (data.isMain === true) {
            await tx.storeBranch.updateMany({ where: { storeId }, data: { isMain: false } });
        }
        return tx.storeBranch.create({
            data: { ...data, storeId },
            include: { commune: true },
        });
    })
);

export const findBranch = (storeId, branchId) => prisma.storeBranch.findFirst({
    where: { id: branchId, storeId },
    include: { commune: true },
});

export const updateBranch = async (storeId, branchId, data) => (
    prisma.$transaction(async (tx) => {
        const branch = await tx.storeBranch.findFirst({ where: { id: branchId, storeId } });
        if (!branch) return null;
        if (data.isMain === true) {
            await tx.storeBranch.updateMany({ where: { storeId }, data: { isMain: false } });
        }
        return tx.storeBranch.update({
            where: { id: branchId },
            data,
            include: { commune: true },
        });
    })
);

export const deleteBranch = (storeId, branchId) => prisma.storeBranch.deleteMany({
    where: { id: branchId, storeId },
});

export const findUserById = (userId) => prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, fullName: true, email: true, phone: true, status: true },
});

export const listEmployees = (storeId) => prisma.storeEmployee.findMany({
    where: { storeId },
    include: { user: { select: { id: true, fullName: true, email: true, phone: true, status: true } } },
    orderBy: { createdAt: 'asc' },
});

export const addEmployee = (storeId, data) => prisma.storeEmployee.create({
    data: { storeId, ...data },
    include: { user: { select: { id: true, fullName: true, email: true, phone: true, status: true } } },
});

export const findEmployee = (storeId, employeeId) => prisma.storeEmployee.findFirst({
    where: { id: employeeId, storeId },
    include: { user: { select: { id: true, fullName: true, email: true, phone: true, status: true } } },
});

export const updateEmployee = (storeId, employeeId, data) => prisma.storeEmployee.update({
    where: { id: employeeId },
    data,
    include: { user: { select: { id: true, fullName: true, email: true, phone: true, status: true } } },
});

export const deleteEmployee = (storeId, employeeId) => prisma.storeEmployee.deleteMany({
    where: { id: employeeId, storeId },
});
