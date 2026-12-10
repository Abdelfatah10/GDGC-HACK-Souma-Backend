import { asyncHandler } from '../../utils/asyncHandler.js';
import * as merchantService from './merchant.service.js';

export const registerMerchant = asyncHandler(async (req, res) => {
    const merchant = await merchantService.registerMerchant(req.user.id, req.validated.body);
    res.status(201).json({ success: true, message: 'Merchant registration submitted.', data: { merchant } });
});

export const getMerchant = asyncHandler(async (req, res) => {
    const merchant = await merchantService.getMerchant(req.user.id);
    res.status(200).json({ success: true, data: { merchant } });
});

export const updateMerchant = asyncHandler(async (req, res) => {
    const merchant = await merchantService.updateMerchant(req.user.id, req.validated.body);
    res.status(200).json({ success: true, message: 'Merchant profile updated.', data: { merchant } });
});

export const listDocuments = asyncHandler(async (req, res) => {
    const documents = await merchantService.listDocuments(req.user.id);
    res.status(200).json({ success: true, data: { documents } });
});

export const createDocument = asyncHandler(async (req, res) => {
    const document = await merchantService.createDocument(req.user.id, req.validated.body, req.file);
    res.status(201).json({ success: true, message: 'Verification document submitted.', data: { document } });
});

export const deleteDocument = asyncHandler(async (req, res) => {
    await merchantService.deleteDocument(req.user.id, req.validated.params.documentId);
    res.status(200).json({ success: true, message: 'Verification document deleted.', data: {} });
});

export const listPendingMerchants = asyncHandler(async (req, res) => {
    const merchants = await merchantService.listPendingMerchants();
    res.status(200).json({ success: true, data: { merchants } });
});

export const listMerchants = asyncHandler(async (req, res) => {
    const merchants = await merchantService.listMerchants();
    res.status(200).json({ success: true, data: { merchants } });
});

export const approveMerchant = asyncHandler(async (req, res) => {
    const merchant = await merchantService.setMerchantVerification(req.validated.params.merchantId, 'VERIFIED');
    res.status(200).json({ success: true, message: 'Merchant approved.', data: { merchant } });
});

export const rejectMerchant = asyncHandler(async (req, res) => {
    const merchant = await merchantService.setMerchantVerification(req.validated.params.merchantId, 'REJECTED');
    res.status(200).json({ success: true, message: 'Merchant rejected.', data: { merchant } });
});

export const setMerchantVerification = asyncHandler(async (req, res) => {
    const merchant = await merchantService.setMerchantVerification(
        req.validated.params.merchantId,
        req.validated.body.status,
        req.validated.body.notes,
    );
    res.status(200).json({ success: true, message: 'Merchant verification updated.', data: { merchant } });
});

export const listStores = asyncHandler(async (req, res) => {
    const stores = await merchantService.listStores(req.user.id);
    res.status(200).json({ success: true, data: { stores } });
});

export const getStore = asyncHandler(async (req, res) => {
    const store = await merchantService.getStore(req.user.id, req.validated.params.storeId);
    res.status(200).json({ success: true, data: { store } });
});

export const createStore = asyncHandler(async (req, res) => {
    const store = await merchantService.createStore(req.user.id, req.validated.body);
    res.status(201).json({ success: true, message: 'Store created.', data: { store } });
});

export const updateStore = asyncHandler(async (req, res) => {
    const store = await merchantService.updateStore(
        req.user.id,
        req.validated.params.storeId,
        req.validated.body,
    );
    res.status(200).json({ success: true, message: 'Store updated.', data: { store } });
});

export const deleteStore = asyncHandler(async (req, res) => {
    await merchantService.deleteStore(req.user.id, req.validated.params.storeId);
    res.status(200).json({ success: true, message: 'Store deleted.', data: {} });
});

export const listBranches = asyncHandler(async (req, res) => {
    const branches = await merchantService.listBranches(req.user.id, req.validated.params.storeId);
    res.status(200).json({ success: true, data: { branches } });
});

export const createBranch = asyncHandler(async (req, res) => {
    const branch = await merchantService.createBranch(
        req.user.id,
        req.validated.params.storeId,
        req.validated.body,
    );
    res.status(201).json({ success: true, message: 'Branch created.', data: { branch } });
});

export const updateBranch = asyncHandler(async (req, res) => {
    const branch = await merchantService.updateBranch(
        req.user.id,
        req.validated.params.storeId,
        req.validated.params.branchId,
        req.validated.body,
    );
    res.status(200).json({ success: true, message: 'Branch updated.', data: { branch } });
});

export const deleteBranch = asyncHandler(async (req, res) => {
    await merchantService.deleteBranch(
        req.user.id,
        req.validated.params.storeId,
        req.validated.params.branchId,
    );
    res.status(200).json({ success: true, message: 'Branch deleted.', data: {} });
});

export const listEmployees = asyncHandler(async (req, res) => {
    const employees = await merchantService.listEmployees(req.user.id, req.validated.params.storeId);
    res.status(200).json({ success: true, data: { employees } });
});

export const addEmployee = asyncHandler(async (req, res) => {
    const employee = await merchantService.addEmployee(
        req.user.id,
        req.validated.params.storeId,
        req.validated.body,
    );
    res.status(201).json({ success: true, message: 'Employee added.', data: { employee } });
});

export const updateEmployee = asyncHandler(async (req, res) => {
    const employee = await merchantService.updateEmployee(
        req.user.id,
        req.validated.params.storeId,
        req.validated.params.employeeId,
        req.validated.body,
    );
    res.status(200).json({ success: true, message: 'Employee permissions updated.', data: { employee } });
});

export const deleteEmployee = asyncHandler(async (req, res) => {
    await merchantService.deleteEmployee(
        req.user.id,
        req.validated.params.storeId,
        req.validated.params.employeeId,
    );
    res.status(200).json({ success: true, message: 'Employee removed.', data: {} });
});
