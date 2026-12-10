import { AppError } from '../../utils/AppError.js';
import * as inventoryRepository from './inventory.repository.js';

const conflict = (message, code) => new AppError(message, 409, code);
const notFound = (message, code) => new AppError(message, 404, code);

export const withAvailability = (inventory) => {
    if (!inventory) return inventory;
    const quantity = Number(inventory.quantity);
    const reservedQuantity = Number(inventory.reservedQuantity);
    return {
        ...inventory,
        availableQuantity: Math.max(0, quantity - reservedQuantity),
    };
};

const ensureScopeBranch = async (user, branchId, permission = 'VIEW_INVENTORY') => {
    const scope = await inventoryRepository.actorScope(user, permission);
    const branch = await inventoryRepository.getAccessibleBranch(scope, branchId);
    if (!branch) throw new AppError('You do not have access to this branch.', 403, 'FORBIDDEN');
    return { scope, branch };
};

const ensureInventoryAccess = async (user, inventory, permission = 'VIEW_INVENTORY') => {
    if (!inventory) return;
    await ensureScopeBranch(user, inventory.branchId, permission);
};

const ensureInventoryScope = (scope) => {
    if (!scope.admin && scope.storeIds.length === 0) {
        throw new AppError('Inventory access is required.', 403, 'FORBIDDEN');
    }
};

export const createInventory = async (user, data) => {
    await ensureScopeBranch(user, data.branchId, 'MANAGE_INVENTORY');
    const variant = await inventoryRepository.findVariant(data.variantId);
    if (!variant || !variant.isActive) {
        throw notFound('Active product variant not found.', 'VARIANT_NOT_FOUND');
    }

    const existing = await inventoryRepository.findInventoryByVariantAndBranch(data.variantId, data.branchId);
    if (existing) throw conflict('Inventory already exists for this variant and branch.', 'INVENTORY_EXISTS');

    try {
        const inventory = await inventoryRepository.createInventory({ ...data, createdById: user.id });
        return withAvailability(inventory);
    } catch (error) {
        if (error?.code === 'P2002') {
            throw conflict('Inventory already exists for this variant and branch.', 'INVENTORY_EXISTS');
        }
        throw error;
    }
};

export const getInventory = async (user, inventoryId) => {
    const inventory = await inventoryRepository.findInventoryById(inventoryId);
    if (!inventory) throw notFound('Inventory not found.', 'INVENTORY_NOT_FOUND');
    await ensureInventoryAccess(user, inventory);
    return withAvailability(inventory);
};

export const listInventory = async (user, query) => {
    const scope = await inventoryRepository.actorScope(user, 'VIEW_INVENTORY');
    ensureInventoryScope(scope);
    if (query.branchId) await ensureScopeBranch(user, query.branchId, 'VIEW_INVENTORY');

    const filters = {
        ...query,
        ...(!scope.admin ? { storeIds: scope.storeIds } : {}),
    };
    const records = await inventoryRepository.listInventories(filters);
    const total = await inventoryRepository.countInventories(filters);
    return {
        records: records.map(withAvailability),
        total,
        page: filters.page,
        limit: filters.limit,
    };
};

export const updateInventory = async (user, inventoryId, data) => {
    const current = await inventoryRepository.findInventoryById(inventoryId);
    if (!current) throw notFound('Inventory not found.', 'INVENTORY_NOT_FOUND');
    await ensureInventoryAccess(user, current, 'MANAGE_INVENTORY');

    const nextSelling = data.sellingPrice ?? current.sellingPrice;
    const nextMinimum = data.minimumPrice !== undefined ? data.minimumPrice : current.minimumPrice;
    if (nextMinimum !== null && Number(nextSelling) < Number(nextMinimum)) {
        throw conflict('Selling price cannot be below minimum price.', 'SELLING_BELOW_MINIMUM');
    }
    if (data.quantity !== undefined && data.quantity < current.reservedQuantity) {
        throw conflict('Quantity cannot be below reserved quantity.', 'QUANTITY_BELOW_RESERVED');
    }

    const inventory = await inventoryRepository.updateInventory({
        inventoryId,
        data,
        createdById: user.id,
    });
    if (!inventory) throw notFound('Inventory not found.', 'INVENTORY_NOT_FOUND');
    return withAvailability(inventory);
};

export const adjustInventory = async (user, inventoryId, data) => {
    const current = await inventoryRepository.findInventoryById(inventoryId);
    if (!current) throw notFound('Inventory not found.', 'INVENTORY_NOT_FOUND');
    await ensureInventoryAccess(user, current, 'MANAGE_INVENTORY');

    const result = await inventoryRepository.adjustInventory({
        inventoryId,
        data,
        createdById: user.id,
    });
    if (result.status === 'QUANTITY_CONFLICT') {
        throw conflict('Quantity cannot be negative or below reserved quantity.', 'QUANTITY_BELOW_RESERVED');
    }
    if (result.status === 'CONFLICT') {
        throw conflict('Inventory changed concurrently. Retry the adjustment.', 'INVENTORY_CONFLICT');
    }
    if (result.status === 'NOT_FOUND') throw notFound('Inventory not found.', 'INVENTORY_NOT_FOUND');
    return withAvailability(result.inventory);
};

export const transferInventory = async (user, data) => {
    const scope = await inventoryRepository.actorScope(user, 'MANAGE_INVENTORY');
    const source = await inventoryRepository.getAccessibleBranch(scope, data.fromBranchId);
    const destination = await inventoryRepository.getAccessibleBranch(scope, data.toBranchId);
    if (!source || !destination) {
        throw new AppError('You do not have access to both branches.', 403, 'FORBIDDEN');
    }
    if (source.storeId !== destination.storeId) {
        throw conflict('Inventory transfers must be within the same store.', 'CROSS_STORE_TRANSFER');
    }

    const result = await inventoryRepository.transferInventory({ ...data, createdById: user.id });
    if (result.status === 'SOURCE_NOT_FOUND') {
        throw notFound('Source inventory not found.', 'INVENTORY_NOT_FOUND');
    }
    if (result.status === 'INSUFFICIENT_AVAILABLE') {
        throw conflict('Quantity exceeds available stock.', 'INSUFFICIENT_AVAILABLE');
    }
    if (result.status === 'CONFLICT') {
        throw conflict('Inventory changed concurrently. Retry the transfer.', 'INVENTORY_CONFLICT');
    }
    return {
        source: withAvailability(result.source),
        target: withAvailability(result.target),
    };
};

export const listMovements = async (user, query) => {
    const scope = await inventoryRepository.actorScope(user, 'VIEW_INVENTORY');
    ensureInventoryScope(scope);
    if (query.branchId) await ensureScopeBranch(user, query.branchId, 'VIEW_INVENTORY');
    if (query.inventoryId) {
        const inventory = await inventoryRepository.findInventoryById(query.inventoryId);
        if (!inventory) throw notFound('Inventory not found.', 'INVENTORY_NOT_FOUND');
        await ensureInventoryAccess(user, inventory, 'VIEW_INVENTORY');
    }
    const scopedQuery = {
        ...query,
        ...(!scope.admin ? { storeIds: scope.storeIds } : {}),
    };
    const movements = await inventoryRepository.listMovements(scopedQuery);
    const total = await inventoryRepository.countMovements(scopedQuery);
    return { movements, total, page: scopedQuery.page, limit: scopedQuery.limit };
};
