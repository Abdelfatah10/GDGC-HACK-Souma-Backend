import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware.js';
import { requireTrustedOrigin } from '../../middleware/csrf.middleware.js';
import validate from '../../middleware/validate.middleware.js';
import * as controller from './delivery.controller.js';
import {
    accountIdParamSchema,
    createAccountSchema,
    createProviderSchema,
    createShipmentSchema,
    orderIdParamSchema,
    providerCodeParamSchema,
    providerIdParamSchema,
    ratesSchema,
    shipmentIdParamSchema,
    shipmentStatusSchema,
    trackingWebhookSchema,
    updateAccountSchema,
    updateProviderSchema,
} from './delivery.validator.js';

const router = Router();

router.get('/providers', authenticate, controller.listProviders);
router.post(
    '/providers',
    authenticate,
    authorize('ADMIN'),
    requireTrustedOrigin,
    validate(createProviderSchema),
    controller.createProvider,
);
router.patch(
    '/providers/:providerId',
    authenticate,
    authorize('ADMIN'),
    requireTrustedOrigin,
    validate(providerIdParamSchema, 'params'),
    validate(updateProviderSchema),
    controller.updateProvider,
);

router.get('/accounts', authenticate, controller.listAccounts);
router.post(
    '/accounts/:providerId',
    authenticate,
    requireTrustedOrigin,
    validate(providerIdParamSchema, 'params'),
    validate(createAccountSchema),
    controller.createAccount,
);
router.patch(
    '/accounts/:accountId',
    authenticate,
    requireTrustedOrigin,
    validate(accountIdParamSchema, 'params'),
    validate(updateAccountSchema),
    controller.updateAccount,
);
router.delete(
    '/accounts/:accountId',
    authenticate,
    requireTrustedOrigin,
    validate(accountIdParamSchema, 'params'),
    controller.deleteAccount,
);

router.post(
    '/shipments',
    authenticate,
    requireTrustedOrigin,
    validate(createShipmentSchema),
    controller.createShipment,
);
router.get(
    '/orders/:orderId/shipments',
    authenticate,
    validate(orderIdParamSchema, 'params'),
    controller.listOrderShipments,
);
router.get(
    '/shipments/:shipmentId',
    authenticate,
    validate(shipmentIdParamSchema, 'params'),
    controller.getShipment,
);
router.post(
    '/shipments/:shipmentId/cancel',
    authenticate,
    requireTrustedOrigin,
    validate(shipmentIdParamSchema, 'params'),
    controller.cancelShipment,
);
router.get(
    '/shipments/:shipmentId/track',
    authenticate,
    validate(shipmentIdParamSchema, 'params'),
    controller.trackShipment,
);
router.patch(
    '/shipments/:shipmentId/status',
    authenticate,
    authorize('ADMIN'),
    requireTrustedOrigin,
    validate(shipmentIdParamSchema, 'params'),
    validate(shipmentStatusSchema),
    controller.updateShipmentStatus,
);
router.post(
    '/rates',
    authenticate,
    validate(ratesSchema),
    controller.getRates,
);

router.post(
    '/webhooks/:providerCode',
    validate(providerCodeParamSchema, 'params'),
    validate(trackingWebhookSchema),
    controller.handleWebhook,
);

export default router;
