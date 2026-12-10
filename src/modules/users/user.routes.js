import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware.js';
import { requireTrustedOrigin } from '../../middleware/csrf.middleware.js';
import validate from '../../middleware/validate.middleware.js';
import * as userController from './user.controller.js';
import {
    addressIdSchema,
    createAddressSchema,
    notificationPreferencesSchema,
    profileUpdateSchema,
    updateAddressSchema,
} from './user.validator.js';

const router = Router();

router.use(authenticate);
router.get('/me', userController.getProfile);
router.patch('/me', requireTrustedOrigin, validate(profileUpdateSchema), userController.updateProfile);
router.delete('/me', requireTrustedOrigin, userController.deactivateAccount);

router.get('/me/addresses', userController.listAddresses);
router.post('/me/addresses', requireTrustedOrigin, validate(createAddressSchema), userController.createAddress);
router.patch(
    '/me/addresses/:addressId',
    requireTrustedOrigin,
    validate(addressIdSchema, 'params'),
    validate(updateAddressSchema),
    userController.updateAddress,
);
router.delete(
    '/me/addresses/:addressId',
    requireTrustedOrigin,
    validate(addressIdSchema, 'params'),
    userController.deleteAddress,
);

router.get('/me/notification-preferences', userController.getNotificationPreferences);
router.patch(
    '/me/notification-preferences',
    requireTrustedOrigin,
    validate(notificationPreferencesSchema),
    userController.updateNotificationPreferences,
);

export default router;
