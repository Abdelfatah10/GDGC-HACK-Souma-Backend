import { asyncHandler } from '../../utils/asyncHandler.js';
import * as authService from '../auth/auth.service.js';
import * as userService from './user.service.js';

export const getProfile = asyncHandler(async (req, res) => {
    const user = await userService.getProfile(req.user.id);
    res.status(200).json({ success: true, data: { user } });
});

export const updateProfile = asyncHandler(async (req, res) => {
    const user = await userService.updateProfile(req.user.id, req.validated.body);
    res.status(200).json({
        success: true,
        message: 'Profile updated successfully.',
        data: { user },
    });
});

export const deactivateAccount = asyncHandler(async (req, res) => {
    await userService.deactivateAccount(req.user.id);
    authService.clearSessionCookies(res);
    res.status(200).json({
        success: true,
        message: 'Account deactivated successfully.',
        data: {},
    });
});

export const listAddresses = asyncHandler(async (req, res) => {
    const addresses = await userService.listAddresses(req.user.id);
    res.status(200).json({ success: true, data: { addresses } });
});

export const createAddress = asyncHandler(async (req, res) => {
    const address = await userService.createAddress(req.user.id, req.validated.body);
    res.status(201).json({
        success: true,
        message: 'Address created successfully.',
        data: { address },
    });
});

export const updateAddress = asyncHandler(async (req, res) => {
    const address = await userService.updateAddress(
        req.user.id,
        req.validated.params.addressId,
        req.validated.body,
    );
    res.status(200).json({
        success: true,
        message: 'Address updated successfully.',
        data: { address },
    });
});

export const deleteAddress = asyncHandler(async (req, res) => {
    await userService.deleteAddress(req.user.id, req.validated.params.addressId);
    res.status(200).json({
        success: true,
        message: 'Address deleted successfully.',
        data: {},
    });
});

export const getNotificationPreferences = asyncHandler(async (req, res) => {
    const preferences = await userService.getNotificationPreferences(req.user.id);
    res.status(200).json({ success: true, data: { preferences } });
});

export const updateNotificationPreferences = asyncHandler(async (req, res) => {
    const preferences = await userService.updateNotificationPreferences(
        req.user.id,
        req.validated.body,
    );
    res.status(200).json({
        success: true,
        message: 'Notification preferences updated successfully.',
        data: { preferences },
    });
});
