import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware.js';
import { requireTrustedOrigin } from '../../middleware/csrf.middleware.js';
import validate from '../../middleware/validate.middleware.js';
import * as administrationController from './administration.controller.js';
import {
    adminReportsQuerySchema,
    auditQuerySchema,
    moderationActionSchema,
    moderationQuerySchema,
    reportIdSchema,
    reportStatusUpdateSchema,
} from './administration.validator.js';

const router = Router();

router.use(authenticate, authorize('ADMIN'));
router.get('/reports', validate(adminReportsQuerySchema, 'query'), administrationController.listReports);
router.patch(
    '/reports/:reportId',
    requireTrustedOrigin,
    validate(reportIdSchema, 'params'),
    validate(reportStatusUpdateSchema),
    administrationController.updateReportStatus,
);
router.post(
    '/moderation-actions',
    requireTrustedOrigin,
    validate(moderationActionSchema),
    administrationController.moderateTarget,
);
router.get('/moderation-actions', validate(moderationQuerySchema, 'query'), administrationController.listModerationActions);
router.get('/audit-logs', validate(auditQuerySchema, 'query'), administrationController.listAuditLogs);

export default router;
