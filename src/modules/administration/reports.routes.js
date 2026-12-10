import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware.js';
import { requireTrustedOrigin } from '../../middleware/csrf.middleware.js';
import validate from '../../middleware/validate.middleware.js';
import * as administrationController from './administration.controller.js';
import {
    createReportSchema,
    ownReportsQuerySchema,
} from './administration.validator.js';

const router = Router();

router.use(authenticate);
router.post('/', requireTrustedOrigin, validate(createReportSchema), administrationController.createReport);
router.get('/mine', validate(ownReportsQuerySchema, 'query'), administrationController.listOwnReports);

export default router;
