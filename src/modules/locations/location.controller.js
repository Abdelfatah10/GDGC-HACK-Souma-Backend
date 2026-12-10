import { asyncHandler } from '../../utils/asyncHandler.js';
import * as userService from '../users/user.service.js';

export const listWilayas = asyncHandler(async (req, res) => {
    const wilayas = await userService.listWilayas();
    res.status(200).json({ success: true, data: { wilayas } });
});

export const listCommunes = asyncHandler(async (req, res) => {
    const communes = await userService.listCommunes(req.validated.params.wilayaId);
    res.status(200).json({ success: true, data: { communes } });
});
