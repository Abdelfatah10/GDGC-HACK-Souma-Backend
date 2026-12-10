import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware.js';
import { requireTrustedOrigin } from '../../middleware/csrf.middleware.js';
import validate from '../../middleware/validate.middleware.js';
import { documentUpload } from '../../middleware/upload.middleware.js';
import * as merchantController from './merchant.controller.js';
import {
    branchCreateSchema,
    branchIdSchema,
    branchUpdateSchema,
    documentIdSchema,
    documentUploadSchema,
    employeeCreateSchema,
    employeeIdSchema,
    employeeUpdateSchema,
    merchantIdSchema,
    merchantProfileUpdateSchema,
    merchantRegistrationSchema,
    storeCreateSchema,
    storeIdSchema,
    storeUpdateSchema,
    verificationDecisionSchema,
} from './merchant.validator.js';

const router = Router();

router.use(authenticate);

router.post('/register', requireTrustedOrigin, validate(merchantRegistrationSchema), merchantController.registerMerchant);
router.get('/me', merchantController.getMerchant);
router.patch('/me', requireTrustedOrigin, validate(merchantProfileUpdateSchema), merchantController.updateMerchant);

router.get('/me/documents', merchantController.listDocuments);
router.post(
    '/me/documents',
    requireTrustedOrigin,
    documentUpload.single('file'),
    validate(documentUploadSchema),
    merchantController.createDocument,
);
router.delete(
    '/me/documents/:documentId',
    requireTrustedOrigin,
    validate(documentIdSchema, 'params'),
    merchantController.deleteDocument,
);

router.get('/me/stores', merchantController.listStores);
router.post('/me/stores', requireTrustedOrigin, validate(storeCreateSchema), merchantController.createStore);
router.get(
    '/me/stores/:storeId',
    validate(storeIdSchema, 'params'),
    merchantController.getStore,
);
router.patch(
    '/me/stores/:storeId',
    requireTrustedOrigin,
    validate(storeIdSchema, 'params'),
    validate(storeUpdateSchema),
    merchantController.updateStore,
);
router.delete(
    '/me/stores/:storeId',
    requireTrustedOrigin,
    validate(storeIdSchema, 'params'),
    merchantController.deleteStore,
);

router.get(
    '/me/stores/:storeId/branches',
    validate(storeIdSchema, 'params'),
    merchantController.listBranches,
);
router.post(
    '/me/stores/:storeId/branches',
    requireTrustedOrigin,
    validate(storeIdSchema, 'params'),
    validate(branchCreateSchema),
    merchantController.createBranch,
);
router.patch(
    '/me/stores/:storeId/branches/:branchId',
    requireTrustedOrigin,
    validate(branchIdSchema, 'params'),
    validate(branchUpdateSchema),
    merchantController.updateBranch,
);
router.delete(
    '/me/stores/:storeId/branches/:branchId',
    requireTrustedOrigin,
    validate(branchIdSchema, 'params'),
    merchantController.deleteBranch,
);

router.get(
    '/me/stores/:storeId/employees',
    validate(storeIdSchema, 'params'),
    merchantController.listEmployees,
);
router.post(
    '/me/stores/:storeId/employees',
    requireTrustedOrigin,
    validate(storeIdSchema, 'params'),
    validate(employeeCreateSchema),
    merchantController.addEmployee,
);
router.patch(
    '/me/stores/:storeId/employees/:employeeId',
    requireTrustedOrigin,
    validate(employeeIdSchema, 'params'),
    validate(employeeUpdateSchema),
    merchantController.updateEmployee,
);
router.delete(
    '/me/stores/:storeId/employees/:employeeId',
    requireTrustedOrigin,
    validate(employeeIdSchema, 'params'),
    merchantController.deleteEmployee,
);

router.use('/admin', authorize('ADMIN'));
router.get('/admin/merchants', merchantController.listMerchants);
router.get('/admin/merchants/pending', merchantController.listPendingMerchants);
router.patch(
    '/admin/merchants/:merchantId/approve',
    requireTrustedOrigin,
    validate(merchantIdSchema, 'params'),
    merchantController.approveMerchant,
);
router.patch(
    '/admin/merchants/:merchantId/reject',
    requireTrustedOrigin,
    validate(merchantIdSchema, 'params'),
    merchantController.rejectMerchant,
);
router.patch(
    '/admin/merchants/:merchantId/verification',
    requireTrustedOrigin,
    validate(merchantIdSchema, 'params'),
    validate(verificationDecisionSchema),
    merchantController.setMerchantVerification,
);

export default router;
