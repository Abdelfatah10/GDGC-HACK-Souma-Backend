import prisma from '../../config/prisma.js';

const employeeHasPermission = (permissions, permission) => (
    Array.isArray(permissions)
    && (
        permissions.includes(permission)
        || permissions.includes('MANAGE_INVENTORY')
    )
);

export const actorScope = async (user, permission = 'VIEW_INVENTORY') => {
    if (user.role === 'ADMIN') return { admin: true, storeIds: [] };

    const [merchant, employeeAssignments] = await Promise.all([
        prisma.merchant.findUnique({
            where: { userId: user.id },
            select: { id: true },
        }),
        prisma.storeEmployee.findMany({
            where: { userId: user.id },
            select: { storeId: true, permissions: true },
        }),
    ]);
    const merchantStores = merchant
        ? await prisma.store.findMany({
            where: { merchantId: merchant.id },
            select: { id: true },
        })
        : [];
    const storeIds = new Set(merchantStores.map(({ id }) => id));
    for (const employee of employeeAssignments) {
        if (employeeHasPermission(employee.permissions, permission)) {
            storeIds.add(employee.storeId);
        }
    }

    return {
        admin: false,
        storeIds: [...storeIds],
    };
};

export const getAccessibleBranch = async (scope, branchId) => {
    if (scope.admin) {
        return prisma.storeBranch.findUnique({
            where: { id: branchId },
            include: { store: { select: { id: true, merchantId: true } } },
        });
    }

    if (scope.storeIds.length) {
        return prisma.storeBranch.findFirst({
            where: { id: branchId, storeId: { in: scope.storeIds } },
            include: { store: { select: { id: true, merchantId: true } } },
        });
    }
    return null;
};

export const findVariant = (variantId) => prisma.productVariant.findUnique({
    where: { id: variantId },
    select: { id: true, isActive: true },
});

export const findInventoryById = (inventoryId) => prisma.inventory.findUnique({
    where: { id: inventoryId },
    include: inventoryInclude,
});

export const findInventoryByVariantAndBranch = (variantId, branchId) => prisma.inventory.findUnique({
    where: { variantId_branchId: { variantId, branchId } },
    include: inventoryInclude,
});

const inventoryInclude = {
    variant: { select: { id: true, name: true, sku: true, barcode: true, productId: true } },
    branch: {
        select: {
            id: true,
            name: true,
            isActive: true,
            storeId: true,
            store: { select: { id: true, name: true, merchantId: true } },
        },
    },
};

export const createInventory = (data) => prisma.$transaction(async (tx) => {
    const created = await tx.inventory.create({
        data: {
            variantId: data.variantId,
            branchId: data.branchId,
            quantity: data.quantity,
            reservedQuantity: 0,
            costPrice: data.costPrice,
            sellingPrice: data.sellingPrice,
            minimumPrice: data.minimumPrice,
            expiryDate: data.expiryDate,
        },
        include: inventoryInclude,
    });
    await tx.inventoryMovement.create({
        data: {
            inventoryId: created.id,
            createdById: data.createdById,
            type: data.quantity > 0 ? 'PURCHASE' : 'ADJUSTMENT',
            quantity: data.quantity,
            reference: data.reference,
            note: data.note ?? 'Initial inventory record',
            metadata: { delta: data.quantity, source: 'CREATE' },
        },
    });
    if (data.sellingPrice !== undefined) {
        await tx.priceHistory.create({
            data: {
                variantId: data.variantId,
                price: data.sellingPrice,
                source: 'INVENTORY_CREATE',
            },
        });
    }
    return created;
});

export const listInventories = ({ branchId, variantId, storeIds, page, limit }) => {
    const branchWhere = {
        ...(branchId ? { id: branchId } : {}),
        ...(storeIds ? { storeId: { in: storeIds } } : {}),
    };
    return prisma.inventory.findMany({
    where: {
        ...(variantId ? { variantId } : {}),
        ...(Object.keys(branchWhere).length ? { branch: branchWhere } : {}),
    },
    include: inventoryInclude,
    orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
    skip: (page - 1) * limit,
    take: limit,
    });
};

export const countInventories = ({ branchId, variantId, storeIds }) => {
    const branchWhere = {
        ...(branchId ? { id: branchId } : {}),
        ...(storeIds ? { storeId: { in: storeIds } } : {}),
    };
    return prisma.inventory.count({
    where: {
        ...(variantId ? { variantId } : {}),
        ...(Object.keys(branchWhere).length ? { branch: branchWhere } : {}),
    },
    });
};

export const updateInventory = ({ inventoryId, data, createdById }) => prisma.$transaction(async (tx) => {
    const current = await tx.inventory.findUnique({ where: { id: inventoryId } });
    if (!current) return null;

    if (data.quantity !== undefined && data.quantity < current.reservedQuantity) {
        throw Object.assign(new Error('Quantity cannot be below reserved quantity.'), {
            statusCode: 409,
            code: 'QUANTITY_BELOW_RESERVED',
        });
    }

    const nextSelling = data.sellingPrice ?? current.sellingPrice;
    const nextMinimum = data.minimumPrice !== undefined ? data.minimumPrice : current.minimumPrice;
    if (nextMinimum !== null && Number(nextSelling) < Number(nextMinimum)) {
        throw Object.assign(new Error('Selling price cannot be below minimum price.'), {
            statusCode: 409,
            code: 'SELLING_BELOW_MINIMUM',
        });
    }

    const updateData = { ...data };
    if (Object.prototype.hasOwnProperty.call(updateData, 'expiryDate') && updateData.expiryDate === null) {
        updateData.expiryDate = null;
    }

    const updatedResult = await tx.inventory.updateMany({
        where: {
            id: inventoryId,
            updatedAt: current.updatedAt,
        },
        data: updateData,
    });
    if (updatedResult.count !== 1) {
        throw Object.assign(new Error('Inventory changed concurrently. Retry the update.'), {
            statusCode: 409,
            code: 'INVENTORY_CONFLICT',
        });
    }
    const updated = await tx.inventory.findUnique({
        where: { id: inventoryId },
        include: inventoryInclude,
    });

    if (data.quantity !== undefined && data.quantity !== current.quantity) {
        const delta = data.quantity - current.quantity;
        await tx.inventoryMovement.create({
            data: {
                inventoryId,
                createdById,
                type: 'ADJUSTMENT',
                quantity: Math.abs(delta),
                reference: data.reference,
                note: data.note ?? 'Inventory quantity updated',
                metadata: { delta, source: 'UPDATE' },
            },
        });
    }
    if (data.sellingPrice !== undefined && Number(data.sellingPrice) !== Number(current.sellingPrice)) {
        await tx.priceHistory.create({
            data: {
                variantId: current.variantId,
                price: data.sellingPrice,
                source: 'INVENTORY_UPDATE',
            },
        });
    }
    return updated;
});

export const adjustInventory = ({ inventoryId, data, createdById }) => prisma.$transaction(async (tx) => {
    const current = await tx.inventory.findUnique({ where: { id: inventoryId } });
    if (!current) return { status: 'NOT_FOUND' };

    const outTypes = new Set(['SALE', 'DAMAGED', 'EXPIRED']);
    let delta;
    let type;
    if (Object.prototype.hasOwnProperty.call(data, 'delta')) {
        delta = data.delta;
        type = data.type ?? 'ADJUSTMENT';
    } else {
        const isOut = data.direction
            ? data.direction === 'OUT'
            : outTypes.has(data.type ?? 'ADJUSTMENT');
        delta = isOut ? -data.quantity : data.quantity;
        type = data.type ?? 'ADJUSTMENT';
    }

    const nextQuantity = current.quantity + delta;
    if (nextQuantity < 0 || nextQuantity < current.reservedQuantity) {
        return { status: 'QUANTITY_CONFLICT', reservedQuantity: current.reservedQuantity };
    }

    const result = await tx.inventory.updateMany({
        where: {
            id: inventoryId,
            ...(delta < 0 ? { quantity: { gte: current.reservedQuantity + Math.abs(delta) } } : {}),
        },
        data: { quantity: { increment: delta } },
    });
    if (result.count !== 1) return { status: 'CONFLICT' };

    await tx.inventoryMovement.create({
        data: {
            inventoryId,
            createdById,
            type,
            quantity: Math.abs(delta),
            reference: data.reference,
            note: data.note,
            metadata: { delta, source: 'ADJUSTMENT' },
        },
    });

    const inventory = await tx.inventory.findUnique({ where: { id: inventoryId }, include: inventoryInclude });
    return { status: 'OK', inventory };
});

export const transferInventory = ({ fromBranchId, toBranchId, variantId, quantity, reference, note, createdById }) => (
    prisma.$transaction(async (tx) => {
        const source = await tx.inventory.findUnique({
            where: { variantId_branchId: { variantId, branchId: fromBranchId } },
        });
        if (!source) return { status: 'SOURCE_NOT_FOUND' };
        if (quantity > source.quantity - source.reservedQuantity) {
            return { status: 'INSUFFICIENT_AVAILABLE', availableQuantity: source.quantity - source.reservedQuantity };
        }

        const sourceResult = await tx.inventory.updateMany({
            where: {
                id: source.id,
                quantity: { gte: source.reservedQuantity + quantity },
            },
            data: { quantity: { decrement: quantity } },
        });
        if (sourceResult.count !== 1) return { status: 'CONFLICT' };

        let target = await tx.inventory.findUnique({
            where: { variantId_branchId: { variantId, branchId: toBranchId } },
        });
        if (!target) {
            target = await tx.inventory.create({
                data: {
                    variantId,
                    branchId: toBranchId,
                    quantity,
                    reservedQuantity: 0,
                    costPrice: source.costPrice,
                    sellingPrice: source.sellingPrice,
                    minimumPrice: source.minimumPrice,
                    expiryDate: source.expiryDate,
                },
            });
        } else {
            await tx.inventory.update({
                where: { id: target.id },
                data: { quantity: { increment: quantity } },
            });
        }

        await tx.inventoryMovement.createMany({
            data: [
                {
                    inventoryId: source.id,
                    createdById,
                    type: 'TRANSFER_OUT',
                    quantity,
                    reference,
                    note,
                    metadata: { fromBranchId, toBranchId, transferQuantity: quantity },
                },
                {
                    inventoryId: target.id,
                    createdById,
                    type: 'TRANSFER_IN',
                    quantity,
                    reference,
                    note,
                    metadata: { fromBranchId, toBranchId, transferQuantity: quantity },
                },
            ],
        });

        return {
            status: 'OK',
            source: await tx.inventory.findUnique({ where: { id: source.id }, include: inventoryInclude }),
            target: await tx.inventory.findUnique({ where: { id: target.id }, include: inventoryInclude }),
        };
    })
);

export const listMovements = ({ inventoryId, branchId, type, storeIds, page, limit }) => {
    const branchWhere = {
        ...(branchId ? { id: branchId } : {}),
        ...(storeIds ? { storeId: { in: storeIds } } : {}),
    };
    return prisma.inventoryMovement.findMany({
    where: {
        ...(inventoryId ? { inventoryId } : {}),
        ...(type ? { type } : {}),
        ...(Object.keys(branchWhere).length ? { inventory: { branch: branchWhere } } : {}),
    },
    include: {
        createdBy: { select: { id: true, fullName: true } },
        inventory: {
            select: {
                id: true,
                variantId: true,
                branchId: true,
                variant: { select: { name: true, sku: true } },
                branch: { select: { name: true, storeId: true } },
            },
        },
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    skip: (page - 1) * limit,
    take: limit,
    });
};

export const countMovements = ({ inventoryId, branchId, type, storeIds }) => {
    const branchWhere = {
        ...(branchId ? { id: branchId } : {}),
        ...(storeIds ? { storeId: { in: storeIds } } : {}),
    };
    return prisma.inventoryMovement.count({
    where: {
        ...(inventoryId ? { inventoryId } : {}),
        ...(type ? { type } : {}),
        ...(Object.keys(branchWhere).length ? { inventory: { branch: branchWhere } } : {}),
    },
    });
};
