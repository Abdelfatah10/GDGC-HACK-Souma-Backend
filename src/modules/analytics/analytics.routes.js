import { Router } from 'express';
import {
    authenticate,
    authorize,
    optionalAuthenticate,
} from '../../middleware/auth.middleware.js';
import { requireTrustedOrigin } from '../../middleware/csrf.middleware.js';
import validate from '../../middleware/validate.middleware.js';
import * as analyticsController from './analytics.controller.js';
import {
    analyticsQuerySchema,
    dealIdSchema,
    trackEventSchema,
} from './analytics.validator.js';

const router = Router();

router.post(
    '/deals/:dealId/views',
    requireTrustedOrigin,
    optionalAuthenticate,
    validate(dealIdSchema, 'params'),
    validate(trackEventSchema),
    analyticsController.recordDealView,
);
router.post(
    '/deals/:dealId/clicks',
    requireTrustedOrigin,
    optionalAuthenticate,
    validate(dealIdSchema, 'params'),
    validate(trackEventSchema),
    analyticsController.recordDealClick,
);
router.get(
    '/merchant/dashboard',
    authenticate,
    validate(analyticsQuerySchema, 'query'),
    analyticsController.getMerchantDashboard,
);
router.get(
    '/admin/dashboard',
    authenticate,
    authorize('ADMIN'),
    validate(analyticsQuerySchema, 'query'),
    analyticsController.getAdminDashboard,
);

export default router;
