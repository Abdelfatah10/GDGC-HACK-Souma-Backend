import { asyncHandler } from '../../utils/asyncHandler.js';
import * as inventoryService from './inventory.service.js';

export const createInventory = asyncHandler(async (req, res) => {
    const inventory = await inventoryService.createInventory(req.user, req.validated.body);
    res.status(201).json({ success: true, message: 'Inventory created successfully.', data: { inventory } });
});

export const getInventory = asyncHandler(async (req, res) => {
    const inventory = await inventoryService.getInventory(req.user, req.validated.params.inventoryId);
    res.status(200).json({ success: true, data: { inventory } });
});

export const listInventory = asyncHandler(async (req, res) => {
    const query = {
        ...req.validated.query,
        ...(req.validated.params?.branchId ? { branchId: req.validated.params.branchId } : {}),
    };
    const result = await inventoryService.listInventory(req.user, query);
    res.status(200).json({
        success: true,
        data: { inventories: result.records, movements: undefined },
        pagination: { total: result.total, page: result.page, limit: result.limit },
    });
});

export const updateInventory = asyncHandler(async (req, res) => {
    const inventory = await inventoryService.updateInventory(
        req.user,
        req.validated.params.inventoryId,
        req.validated.body,
    );
    res.status(200).json({ success: true, message: 'Inventory updated successfully.', data: { inventory } });
});

export const adjustInventory = asyncHandler(async (req, res) => {
    const inventory = await inventoryService.adjustInventory(
        req.user,
        req.validated.params.inventoryId,
        req.validated.body,
    );
    res.status(200).json({ success: true, message: 'Stock adjusted successfully.', data: { inventory } });
});

export const transferInventory = asyncHandler(async (req, res) => {
    const result = await inventoryService.transferInventory(req.user, req.validated.body);
    res.status(201).json({ success: true, message: 'Stock transferred successfully.', data: result });
});

export const listMovements = asyncHandler(async (req, res) => {
    const query = {
        ...req.validated.query,
        ...(req.validated.params?.inventoryId ? { inventoryId: req.validated.params.inventoryId } : {}),
    };
    const result = await inventoryService.listMovements(req.user, query);
    res.status(200).json({
        success: true,
        data: { movements: result.movements },
        pagination: { total: result.total, page: result.page, limit: result.limit },
    });
});
