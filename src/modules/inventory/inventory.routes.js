import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware.js';
import { requireTrustedOrigin } from '../../middleware/csrf.middleware.js';
import validate from '../../middleware/validate.middleware.js';
import * as inventoryController from './inventory.controller.js';
import {
    inventoryCreateSchema,
    inventoryUpdateSchema,
    inventoryAdjustInputSchema,
    inventoryTransferSchema,
    inventoryIdSchema,
    branchIdSchema,
    inventoryListSchema,
    movementListSchema,
} from './inventory.validator.js';

const router = Router();

router.use(authenticate);

router.post('/', requireTrustedOrigin, validate(inventoryCreateSchema), inventoryController.createInventory);
router.get('/', validate(inventoryListSchema, 'query'), inventoryController.listInventory);
router.get('/movements', validate(movementListSchema, 'query'), inventoryController.listMovements);
router.get('/branch/:branchId', validate(branchIdSchema, 'params'), validate(inventoryListSchema, 'query'), inventoryController.listInventory);
router.post('/transfers', requireTrustedOrigin, validate(inventoryTransferSchema), inventoryController.transferInventory);
router.get('/:inventoryId/movements', validate(inventoryIdSchema, 'params'), validate(movementListSchema, 'query'), inventoryController.listMovements);
router.get('/:inventoryId', validate(inventoryIdSchema, 'params'), inventoryController.getInventory);
router.patch('/:inventoryId', requireTrustedOrigin, validate(inventoryIdSchema, 'params'), validate(inventoryUpdateSchema), inventoryController.updateInventory);
router.post('/:inventoryId/adjust', requireTrustedOrigin, validate(inventoryIdSchema, 'params'), validate(inventoryAdjustInputSchema), inventoryController.adjustInventory);

export default router;
