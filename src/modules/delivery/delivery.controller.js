import { asyncHandler } from '../../utils/asyncHandler.js';
import * as service from './delivery.service.js';

export const listProviders = asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: { providers: await service.listProviders(req.user) } });
});

export const createProvider = asyncHandler(async (req, res) => {
    const provider = await service.createProvider(req.validated.body);
    res.status(201).json({ success: true, message: 'Delivery provider created.', data: { provider } });
});

export const updateProvider = asyncHandler(async (req, res) => {
    const provider = await service.updateProvider(req.validated.params.providerId, req.validated.body);
    res.status(200).json({ success: true, message: 'Delivery provider updated.', data: { provider } });
});

export const listAccounts = asyncHandler(async (req, res) => {
    res.status(200).json({ success: true, data: { accounts: await service.listAccounts(req.user) } });
});

export const createAccount = asyncHandler(async (req, res) => {
    const account = await service.createAccount(
        req.user,
        req.validated.params.providerId,
        req.validated.body,
    );
    res.status(201).json({ success: true, message: 'Delivery account created.', data: { account } });
});

export const updateAccount = asyncHandler(async (req, res) => {
    const account = await service.updateAccount(
        req.user,
        req.validated.params.accountId,
        req.validated.body,
    );
    res.status(200).json({ success: true, message: 'Delivery account updated.', data: { account } });
});

export const deleteAccount = asyncHandler(async (req, res) => {
    await service.deleteAccount(req.user, req.validated.params.accountId);
    res.status(200).json({ success: true, message: 'Delivery account deleted.', data: {} });
});

export const createShipment = asyncHandler(async (req, res) => {
    const shipment = await service.createShipment(req.user, req.validated.body);
    res.status(201).json({ success: true, message: 'Shipment created.', data: { shipment } });
});

export const getShipment = asyncHandler(async (req, res) => {
    const shipment = await service.getShipment(req.user, req.validated.params.shipmentId);
    res.status(200).json({ success: true, data: { shipment } });
});

export const listOrderShipments = asyncHandler(async (req, res) => {
    const shipments = await service.listOrderShipments(req.user, req.validated.params.orderId);
    res.status(200).json({ success: true, data: { shipments } });
});

export const cancelShipment = asyncHandler(async (req, res) => {
    const result = await service.cancelShipment(req.user, req.validated.params.shipmentId);
    res.status(200).json({ success: true, message: 'Shipment cancelled.', data: result });
});

export const trackShipment = asyncHandler(async (req, res) => {
    const tracking = await service.trackShipment(req.user, req.validated.params.shipmentId);
    res.status(200).json({ success: true, data: tracking });
});

export const updateShipmentStatus = asyncHandler(async (req, res) => {
    const shipment = await service.updateShipmentStatus(
        req.user,
        req.validated.params.shipmentId,
        req.validated.body,
    );
    res.status(200).json({ success: true, message: 'Shipment status updated.', data: { shipment } });
});

export const getRates = asyncHandler(async (req, res) => {
    const rates = await service.getRates(req.user, req.validated.body);
    res.status(200).json({ success: true, data: { rates } });
});

export const handleWebhook = asyncHandler(async (req, res) => {
    await service.handleWebhook(req.validated.params.providerCode, req);
    res.status(200).json({ success: true, data: {} });
});
