import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware.js';
import { requireTrustedOrigin } from '../../middleware/csrf.middleware.js';
import validate from '../../middleware/validate.middleware.js';
import * as financeController from './finance.controller.js';
import {
    merchantIdParamsSchema,
    orderIdParamsSchema,
    payoutIdParamsSchema,
    paymentIdParamsSchema,
    refundDecisionSchema,
    refundIdParamsSchema,
    payoutTransitionSchema,
    requestRefundSchema,
} from './finance.validator.js';

const router = Router();
router.use(authenticate);

router.get('/orders/:orderId/payments', validate(orderIdParamsSchema, 'params'), financeController.listPayments);
router.post(
    '/orders/:orderId/payments',
    requireTrustedOrigin,
    validate(orderIdParamsSchema, 'params'),
    financeController.createPayment,
);
router.post(
    '/payments/:paymentId/confirm',
    authorize('MERCHANT', 'ADMIN'),
    requireTrustedOrigin,
    validate(paymentIdParamsSchema, 'params'),
    financeController.confirmCashPayment,
);

router.get('/orders/:orderId/refunds', validate(orderIdParamsSchema, 'params'), financeController.listRefunds);
router.post(
    '/orders/:orderId/refunds',
    requireTrustedOrigin,
    validate(orderIdParamsSchema, 'params'),
    validate(requestRefundSchema),
    financeController.requestRefund,
);
router.patch(
    '/refunds/:refundId',
    authorize('MERCHANT', 'ADMIN'),
    requireTrustedOrigin,
    validate(refundIdParamsSchema, 'params'),
    validate(refundDecisionSchema),
    financeController.decideRefund,
);

router.get('/merchant/financials', authorize('MERCHANT'), financeController.getOwnFinancials);
router.get(
    '/admin/merchants/:merchantId/financials',
    authorize('ADMIN'),
    validate(merchantIdParamsSchema, 'params'),
    financeController.getMerchantFinancials,
);
router.get('/merchant/payouts', authorize('MERCHANT'), financeController.listOwnPayouts);
router.post(
    '/merchant/payouts',
    authorize('MERCHANT'),
    requireTrustedOrigin,
    financeController.createPayout,
);
router.patch(
    '/admin/payouts/:payoutId',
    authorize('ADMIN'),
    requireTrustedOrigin,
    validate(payoutIdParamsSchema, 'params'),
    validate(payoutTransitionSchema),
    financeController.transitionPayout,
);

export default router;
