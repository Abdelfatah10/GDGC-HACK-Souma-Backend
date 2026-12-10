import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware.js';
import { requireTrustedOrigin } from '../../middleware/csrf.middleware.js';
import validate from '../../middleware/validate.middleware.js';
import * as billingController from './billing.controller.js';
import {
    aiUsageCreateSchema,
    billingPaymentCreateSchema,
    emptyRequestSchema,
    invoiceIdSchema,
    planCreateSchema,
    planIdSchema,
    planUpdateSchema,
    subscriptionCreateSchema,
    subscriptionIdSchema,
} from './billing.validator.js';

const router = Router();

router.use(authenticate);

router.get('/plans', billingController.listPlans);
router.get('/subscriptions/me', billingController.listOwnSubscriptions);
router.post(
    '/subscriptions',
    requireTrustedOrigin,
    validate(subscriptionCreateSchema),
    billingController.createSubscription,
);
router.post(
    '/subscriptions/me/renew',
    requireTrustedOrigin,
    validate(emptyRequestSchema),
    billingController.renewSubscription,
);
router.post(
    '/subscriptions/:subscriptionId/cancel',
    requireTrustedOrigin,
    validate(subscriptionIdSchema, 'params'),
    validate(emptyRequestSchema),
    billingController.cancelSubscription,
);

router.get('/invoices/me', billingController.listOwnInvoices);
router.get('/invoices/:invoiceId', validate(invoiceIdSchema, 'params'), billingController.getInvoice);
router.post(
    '/subscriptions/:subscriptionId/invoices',
    requireTrustedOrigin,
    validate(subscriptionIdSchema, 'params'),
    validate(emptyRequestSchema),
    billingController.createInvoice,
);
router.post(
    '/invoices/:invoiceId/payments',
    requireTrustedOrigin,
    validate(invoiceIdSchema, 'params'),
    validate(billingPaymentCreateSchema),
    billingController.createBillingPayment,
);
router.post(
    '/ai-usage',
    requireTrustedOrigin,
    validate(aiUsageCreateSchema),
    billingController.createAIUsage,
);

router.use('/admin', authorize('ADMIN'));
router.get('/admin/plans', billingController.listPlansForAdmin);
router.post(
    '/admin/plans',
    requireTrustedOrigin,
    validate(planCreateSchema),
    billingController.createPlan,
);
router.patch(
    '/admin/plans/:planId',
    requireTrustedOrigin,
    validate(planIdSchema, 'params'),
    validate(planUpdateSchema),
    billingController.updatePlan,
);
router.post(
    '/admin/subscriptions/:subscriptionId/cancel',
    requireTrustedOrigin,
    validate(subscriptionIdSchema, 'params'),
    validate(emptyRequestSchema),
    billingController.cancelSubscription,
);
router.post(
    '/admin/subscriptions/:subscriptionId/invoices',
    requireTrustedOrigin,
    validate(subscriptionIdSchema, 'params'),
    validate(emptyRequestSchema),
    billingController.createInvoice,
);
router.post(
    '/admin/process-transitions',
    requireTrustedOrigin,
    validate(emptyRequestSchema),
    billingController.processTransitions,
);

export default router;
