import { randomUUID } from 'node:crypto';
import { AppError } from '../../utils/AppError.js';
import * as merchantRepository from '../../repositories/merchant.repository.js';
import { deleteFile, getPresignedUrl, uploadBuffer } from '../../services/storage.service.js';

const notFound = (message, code) => new AppError(message, 404, code);
const forbidden = (message = 'You do not have permission to manage this store.') => (
    new AppError(message, 403, 'FORBIDDEN')
);
const conflict = (message, code) => new AppError(message, 409, code);

export const hasPermission = (employee, permission) => (
    Array.isArray(employee?.permissions) && employee.permissions.includes(permission)
);

const getMerchantRecord = async (userId) => {
    const merchant = await merchantRepository.findMerchantByUserId(userId);
    if (!merchant) throw notFound('Merchant profile not found.', 'MERCHANT_NOT_FOUND');
    return merchant;
};

const withSignedDocument = async (document) => ({
    ...document,
    fileUrl: await getPresignedUrl(document.fileUrl),
});

const withSignedMerchantDocuments = async (merchant) => ({
    ...merchant,
    documents: await Promise.all((merchant.documents || []).map(withSignedDocument)),
});

export const getMerchant = async (userId) => withSignedMerchantDocuments(await getMerchantRecord(userId));

export const registerMerchant = async (userId, data) => (
    withSignedMerchantDocuments(await merchantRepository.registerMerchant({ userId, ...data }))
);

export const updateMerchant = async (userId, data) => {
    await getMerchantRecord(userId);
    return withSignedMerchantDocuments(await merchantRepository.updateMerchantProfile(userId, data));
};

export const listDocuments = async (userId) => {
    const merchant = await getMerchantRecord(userId);
    const documents = await merchantRepository.listMerchantDocuments(merchant.id);
    return Promise.all(documents.map(withSignedDocument));
};

export const createDocument = async (userId, data, file) => {
    if (!file) throw new AppError('A document file is required.', 400, 'DOCUMENT_FILE_REQUIRED');
    const merchant = await getMerchantRecord(userId);
    const extensionByMimeType = {
        'application/pdf': 'pdf',
        'image/jpeg': 'jpg',
        'image/png': 'png',
    };
    const extension = extensionByMimeType[file.mimetype];
    if (!extension) throw new AppError('Unsupported document file type.', 400, 'INVALID_DOCUMENT_TYPE');

    const key = `merchant-documents/${merchant.id}/${randomUUID()}.${extension}`;
    await uploadBuffer(file, key);
    try {
        const document = await merchantRepository.createMerchantDocument(merchant.id, {
            type: data.type,
            notes: data.notes ?? null,
            fileUrl: key,
        });
        return withSignedDocument(document);
    } catch (error) {
        await deleteFile(key);
        throw error;
    }
};

export const deleteDocument = async (userId, documentId) => {
    const merchant = await getMerchantRecord(userId);
    const document = await merchantRepository.deleteMerchantDocument(merchant.id, documentId);
    if (!document) throw notFound('Verification document not found.', 'DOCUMENT_NOT_FOUND');
    await deleteFile(document.fileUrl);
};

export const listPendingMerchants = async () => (
    Promise.all((await merchantRepository.listPendingMerchants()).map(withSignedMerchantDocuments))
);
export const listMerchants = async () => (
    Promise.all((await merchantRepository.listMerchants()).map(withSignedMerchantDocuments))
);

export const setMerchantVerification = async (merchantId, status, notes) => {
    const merchant = await merchantRepository.findMerchantById(merchantId);
    if (!merchant) throw notFound('Merchant not found.', 'MERCHANT_NOT_FOUND');
    return withSignedMerchantDocuments(await merchantRepository.setMerchantVerification({
        merchantId,
        status,
        notes,
        now: new Date(),
    }));
};

const assertCommune = async (communeId) => {
    if (communeId !== undefined) {
        const commune = await merchantRepository.findCommune(communeId);
        if (!commune) throw notFound('Commune not found.', 'COMMUNE_NOT_FOUND');
    }
};

export const assertStoreAccess = async (userId, storeId, permission = null) => {
    const access = await merchantRepository.getStoreAccess(userId, storeId);
    if (!access) throw notFound('Store not found.', 'STORE_NOT_FOUND');
    if (!access.owner && (!permission || !hasPermission(access.employee, permission))) {
        throw forbidden();
    }
    return access;
};

export const getStore = async (userId, storeId) => {
    await assertStoreAccess(userId, storeId, 'MANAGE_STORE');
    return merchantRepository.findStoreById(storeId);
};

export const listStores = async (userId) => {
    return merchantRepository.listAuthorizedStores(userId);
};

export const createStore = async (userId, data) => {
    const merchant = await getMerchant(userId);
    await assertCommune(data.communeId);
    return merchantRepository.createStore(merchant.id, data);
};

export const updateStore = async (userId, storeId, data) => {
    await assertStoreAccess(userId, storeId, 'MANAGE_STORE');
    await assertCommune(data.communeId);
    return merchantRepository.updateStore(storeId, data);
};

export const deleteStore = async (userId, storeId) => {
    await assertStoreAccess(userId, storeId, 'MANAGE_STORE');
    try {
        const result = await merchantRepository.deleteStore(storeId);
        if (result.count !== 1) throw notFound('Store not found.', 'STORE_NOT_FOUND');
    } catch (error) {
        if (error?.code === 'P2003') {
            throw conflict('This store cannot be deleted because it is in use.', 'STORE_IN_USE');
        }
        throw error;
    }
};

export const listBranches = async (userId, storeId) => {
    await assertStoreAccess(userId, storeId, 'MANAGE_BRANCHES');
    return merchantRepository.listBranches(storeId);
};

export const createBranch = async (userId, storeId, data) => {
    await assertStoreAccess(userId, storeId, 'MANAGE_BRANCHES');
    await assertCommune(data.communeId);
    return merchantRepository.createBranch(storeId, data);
};

export const updateBranch = async (userId, storeId, branchId, data) => {
    await assertStoreAccess(userId, storeId, 'MANAGE_BRANCHES');
    await assertCommune(data.communeId);
    const branch = await merchantRepository.updateBranch(storeId, branchId, data);
    if (!branch) throw notFound('Store branch not found.', 'BRANCH_NOT_FOUND');
    return branch;
};

export const deleteBranch = async (userId, storeId, branchId) => {
    await assertStoreAccess(userId, storeId, 'MANAGE_BRANCHES');
    const result = await merchantRepository.deleteBranch(storeId, branchId);
    if (result.count !== 1) throw notFound('Store branch not found.', 'BRANCH_NOT_FOUND');
};

export const listEmployees = async (userId, storeId) => {
    await assertStoreAccess(userId, storeId, 'MANAGE_EMPLOYEES');
    return merchantRepository.listEmployees(storeId);
};

export const addEmployee = async (userId, storeId, data) => {
    await assertStoreAccess(userId, storeId, 'MANAGE_EMPLOYEES');
    const target = await merchantRepository.findUserById(data.userId);
    if (!target || target.status !== 'ACTIVE') {
        throw notFound('Active employee user not found.', 'EMPLOYEE_USER_NOT_FOUND');
    }
    const owner = await merchantRepository.getStoreAccess(userId, storeId);
    if (target.id === owner.store.merchant.userId) {
        throw conflict('The merchant owner cannot be added as an employee.', 'OWNER_ALREADY_HAS_ACCESS');
    }
    try {
        return await merchantRepository.addEmployee(storeId, data);
    } catch (error) {
        if (error?.code === 'P2002') {
            throw conflict('This user is already an employee of the store.', 'EMPLOYEE_ALREADY_EXISTS');
        }
        throw error;
    }
};

export const updateEmployee = async (userId, storeId, employeeId, data) => {
    await assertStoreAccess(userId, storeId, 'MANAGE_EMPLOYEES');
    const employee = await merchantRepository.findEmployee(storeId, employeeId);
    if (!employee) throw notFound('Store employee not found.', 'EMPLOYEE_NOT_FOUND');
    return merchantRepository.updateEmployee(storeId, employeeId, data);
};

export const deleteEmployee = async (userId, storeId, employeeId) => {
    await assertStoreAccess(userId, storeId, 'MANAGE_EMPLOYEES');
    const result = await merchantRepository.deleteEmployee(storeId, employeeId);
    if (result.count !== 1) throw notFound('Store employee not found.', 'EMPLOYEE_NOT_FOUND');
};
