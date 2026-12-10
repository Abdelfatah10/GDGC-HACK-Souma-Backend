import { Router } from 'express';
import validate from '../../middleware/validate.middleware.js';
import { requireTrustedOrigin } from '../../middleware/csrf.middleware.js';
import {
    ForgetPasswordLimiter,
    LoginAccountLimiter,
    LoginIpLimiter,
    RegistrationLimiter,
    ResendVerificationLimiter,
} from '../../middleware/limiter.middleware.js';
import * as authController from './auth.controller.js';
import {
    actionTokenSchema,
    emailSchema,
    googleLoginSchema,
    loginSchema,
    registerSchema,
    resetPasswordSchema,
} from './auth.validator.js';

const router = Router();

router.post(
    '/register',
    requireTrustedOrigin,
    RegistrationLimiter,
    validate(registerSchema),
    authController.register,
);
router.post(
    '/login',
    requireTrustedOrigin,
    LoginIpLimiter,
    LoginAccountLimiter,
    validate(loginSchema),
    authController.login,
);
router.post(
    '/google',
    requireTrustedOrigin,
    LoginIpLimiter,
    validate(googleLoginSchema),
    authController.loginWithGoogle,
);
router.post('/verify-email', validate(actionTokenSchema), authController.verifyEmail);
router.post(
    '/resend-verification',
    requireTrustedOrigin,
    ResendVerificationLimiter,
    validate(emailSchema),
    authController.resendEmailVerification,
);
router.post(
    '/forgot-password',
    requireTrustedOrigin,
    ForgetPasswordLimiter,
    validate(emailSchema),
    authController.forgotPassword,
);
router.post('/reset-password', validate(resetPasswordSchema), authController.resetPassword);
router.post('/refresh', requireTrustedOrigin, authController.refresh);
router.post('/logout', requireTrustedOrigin, authController.logout);

export default router;
