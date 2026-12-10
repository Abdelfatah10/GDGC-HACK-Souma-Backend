import { asyncHandler } from '../../utils/asyncHandler.js';
import * as authService from './auth.service.js';

const sendSession = (res, session, message) => {
    authService.setSessionCookies(res, session.accessToken, session.refreshToken);
    res.status(200).json({
        success: true,
        message,
        data: { user: session.user },
    });
};

export const register = asyncHandler(async (req, res) => {
    const user = await authService.register(req.validated.body);
    res.status(201).json({
        success: true,
        message: 'Registration successful. Check your email to verify your account.',
        data: { user },
    });
});

export const login = asyncHandler(async (req, res) => {
    const session = await authService.login(req.validated.body);
    sendSession(res, session, 'Signed in successfully.');
});

export const loginWithGoogle = asyncHandler(async (req, res) => {
    const session = await authService.loginWithGoogle(req.validated.body.credential);
    sendSession(res, session, 'Signed in successfully.');
});

export const verifyEmail = asyncHandler(async (req, res) => {
    const user = await authService.verifyEmail(req.validated.body.token);
    res.status(200).json({
        success: true,
        message: 'Email verified successfully.',
        data: { user },
    });
});

export const resendEmailVerification = asyncHandler(async (req, res) => {
    await authService.resendEmailVerification(req.validated.body.email);
    res.status(200).json({
        success: true,
        message: 'If the account needs verification, instructions have been sent.',
        data: {},
    });
});

export const forgotPassword = asyncHandler(async (req, res) => {
    await authService.requestPasswordReset(req.validated.body.email);
    res.status(200).json({
        success: true,
        message: 'If an account exists for this email, password reset instructions have been sent.',
        data: {},
    });
});

export const resetPassword = asyncHandler(async (req, res) => {
    await authService.resetPassword(req.validated.body);
    authService.clearSessionCookies(res);
    res.status(200).json({
        success: true,
        message: 'Password reset successfully. Please sign in again.',
        data: {},
    });
});

export const refresh = asyncHandler(async (req, res) => {
    const session = await authService.refreshSession(req.cookies?.refreshToken);
    sendSession(res, session, 'Session refreshed successfully.');
});

export const logout = asyncHandler(async (req, res) => {
    await authService.logout(req.cookies?.refreshToken);
    authService.clearSessionCookies(res);
    res.status(200).json({
        success: true,
        message: 'Signed out successfully.',
        data: {},
    });
});
