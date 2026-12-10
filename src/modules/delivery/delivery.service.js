import crypto from 'node:crypto';
import { AppError } from '../../utils/AppError.js';
import * as repo from './delivery.repository.js';
import { encryptCredentials, decryptCredentials } from './credential.crypto.js';
import { getDeliveryAdapter } from './adapter.registry.js';

const withoutCredentials = (account) => {
    if (!account) return account;
    const { credentials, ...safe } = account;
    return safe;
};

const withoutShipmentCredentials = (shipment) => {
    if (!shipment) return shipment;
    return {
        ...shipment,
        merchantDeliveryAccount: withoutCredentials(shipment.merchantDeliveryAccount),
    };
};

const safeTrackingEvents = (events) => {
    if (!Array.isArray(events)) return [];
    return events.slice(0, 100).flatMap((event) => {
        if (!event || typeof event !== 'object' || Array.isArray(event)) return [];
        const safeEvent = {};
        if (typeof event.status === 'string') safeEvent.status = event.status.slice(0, 80);
        if (typeof event.description === 'string') safeEvent.description = event.description.slice(0, 500);
        if (typeof event.location === 'string') safeEvent.location = event.location.slice(0, 200);
        const occurredAt = event.occurredAt ?? event.timestamp;
        if (typeof occurredAt === 'string' && !Number.isNaN(Date.parse(occurredAt))) {
            safeEvent.occurredAt = occurredAt;
        }
        return Object.keys(safeEvent).length > 0 ? [safeEvent] : [];
    });
};

const requireMerchant = async (user) => {
    if (user.role === 'ADMIN') return null;
    if (user.role !== 'MERCHANT') {
        throw new AppError('Merchant access is required.', 403, 'FORBIDDEN');
    }
    const merchant = await repo.findMerchantByUserId(user.id);
    if (!merchant) throw new AppError('Merchant profile was not found.', 404, 'MERCHANT_NOT_FOUND');
    return merchant;
};

const hasStoreDeliveryAccess = (order, user) => {
    if (user.role === 'ADMIN') return true;
    const store = order?.store;
    if (!store) return false;
    if (store.merchant?.userId === user.id) return true;
    const employee = store.employees?.find((entry) => entry.userId === user.id);
    if (!employee) return false;
    const permissions = Array.isArray(employee.permissions)
        ? employee.permissions
        : (employee.permissions?.permissions || []);
    return employee.role === 'MANAGER'
        || permissions.includes('DELIVERY')
        || permissions.includes('MANAGE_ORDERS');
};

const requireShipmentAccess = async (shipment, user) => {
    if (!shipment) throw new AppError('Shipment was not found.', 404, 'SHIPMENT_NOT_FOUND');
    if (!hasStoreDeliveryAccess(shipment.order, user)) {
        throw new AppError('You do not have access to this shipment.', 403, 'FORBIDDEN');
    }
};

export const listProviders = (user) => repo.listProviders(user.role !== 'ADMIN');

export const createProvider = async (data) => {
    const existingCode = await repo.findProviderByCode(data.code);
    if (existingCode) {
        throw new AppError('A delivery provider with this code already exists.', 409, 'PROVIDER_EXISTS');
    }
    return repo.createProvider(data);
};

export const updateProvider = async (providerId, data) => {
    if (!(await repo.findProviderById(providerId))) {
        throw new AppError('Delivery provider was not found.', 404, 'PROVIDER_NOT_FOUND');
    }
    if (data.code) {
        const existing = await repo.findProviderByCode(data.code);
        if (existing && existing.id !== providerId) {
            throw new AppError('A delivery provider with this code already exists.', 409, 'PROVIDER_EXISTS');
        }
    }
    return repo.updateProvider(providerId, data);
};

export const listAccounts = async (user) => {
    const merchant = await requireMerchant(user);
    const accounts = merchant ? await repo.listMerchantAccounts(merchant.id) : await repo.listAllAccounts();
    return accounts.map(withoutCredentials);
};

export const createAccount = async (user, providerId, data) => {
    const ownMerchant = await requireMerchant(user);
    const provider = await repo.findProviderById(providerId);
    if (!provider) throw new AppError('Delivery provider was not found.', 404, 'PROVIDER_NOT_FOUND');

    let merchantId = ownMerchant?.id;
    if (user.role === 'ADMIN') {
        merchantId = data.merchantId;
        if (merchantId && !(await repo.findMerchantById(merchantId))) {
            throw new AppError('Merchant was not found.', 404, 'MERCHANT_NOT_FOUND');
        }
    }
    if (!merchantId) throw new AppError('merchantId is required for an admin delivery account.', 400, 'VALIDATION_ERROR');

    const existing = await repo.findMerchantAccountByProvider(merchantId, providerId);
    if (existing) {
        throw new AppError('A delivery account already exists for this merchant and provider.', 409, 'ACCOUNT_EXISTS');
    }

    let encrypted;
    try {
        encrypted = encryptCredentials(data.credentials);
    } catch (error) {
        throw new AppError(error.message, 503, 'DELIVERY_CREDENTIALS_CONFIG_ERROR');
    }

    const account = await repo.createMerchantAccount({
        merchantId,
        providerId,
        accountName: data.accountName ?? null,
        credentials: encrypted,
        isActive: data.isActive ?? true,
    });
    return withoutCredentials(account);
};

export const updateAccount = async (user, accountId, data) => {
    const merchant = await requireMerchant(user);
    const account = await repo.findMerchantAccount(accountId);
    if (!account) throw new AppError('Delivery account was not found.', 404, 'ACCOUNT_NOT_FOUND');
    if (merchant && account.merchantId !== merchant.id) {
        throw new AppError('You do not own this delivery account.', 403, 'FORBIDDEN');
    }

    const update = { ...data };
    if (data.credentials) {
        try {
            update.credentials = encryptCredentials(data.credentials);
        } catch (error) {
            throw new AppError(error.message, 503, 'DELIVERY_CREDENTIALS_CONFIG_ERROR');
        }
    }
    return withoutCredentials(await repo.updateMerchantAccount(accountId, update));
};

export const deleteAccount = async (user, accountId) => {
    const merchant = await requireMerchant(user);
    const account = await repo.findMerchantAccount(accountId);
    if (!account) throw new AppError('Delivery account was not found.', 404, 'ACCOUNT_NOT_FOUND');
    if (merchant && account.merchantId !== merchant.id) {
        throw new AppError('You do not own this delivery account.', 403, 'FORBIDDEN');
    }
    await repo.deleteMerchantAccount(accountId);
};

const getAccountCredentials = (account) => {
    if (!account) return {};
    try {
        return decryptCredentials(account.credentials);
    } catch (error) {
        throw new AppError(error.message, 503, 'DELIVERY_CREDENTIALS_CONFIG_ERROR');
    }
};

export const createShipment = async (user, data) => {
    const order = await repo.findOrderForDelivery(data.orderId);
    if (!order) throw new AppError('Order was not found.', 404, 'ORDER_NOT_FOUND');
    if (!hasStoreDeliveryAccess(order, user)) {
        throw new AppError('You do not have access to this order.', 403, 'FORBIDDEN');
    }
    if (order.fulfillmentMethod !== 'DELIVERY') {
        throw new AppError('This order is not configured for delivery.', 409, 'NOT_DELIVERY_ORDER');
    }

    const provider = await repo.findProviderById(data.providerId);
    if (!provider || !provider.isActive) {
        throw new AppError('Delivery provider was not found or is inactive.', 404, 'PROVIDER_NOT_FOUND');
    }

    let account = null;
    if (data.merchantDeliveryAccountId) {
        account = await repo.findMerchantAccount(data.merchantDeliveryAccountId);
        if (!account || account.providerId !== provider.id || account.merchantId !== order.store.merchant.id) {
            throw new AppError('The delivery account is invalid for this order.', 400, 'INVALID_DELIVERY_ACCOUNT');
        }
        if (!account.isActive) throw new AppError('The delivery account is inactive.', 409, 'ACCOUNT_INACTIVE');
    }

    const adapter = getDeliveryAdapter(provider.code);
    const credentials = getAccountCredentials(account);
    const created = await adapter.createShipment({
        providerCode: provider.code,
        provider,
        account,
        credentials,
        order,
    });

    const shipment = await repo.createShipment({
        orderId: order.id,
        providerId: provider.id,
        merchantDeliveryAccountId: account?.id || null,
        trackingNumber: created?.trackingNumber || null,
        trackingUrl: created?.trackingUrl || null,
        status: created?.status || 'PENDING',
        shippedAt: created?.shippedAt ? new Date(created.shippedAt) : null,
        estimatedDeliveryAt: created?.estimatedDeliveryAt ? new Date(created.estimatedDeliveryAt) : null,
    });
    return withoutShipmentCredentials(shipment);
};

export const getShipment = async (user, shipmentId) => {
    const shipment = await repo.findShipmentById(shipmentId);
    await requireShipmentAccess(shipment, user);
    return withoutShipmentCredentials(shipment);
};

export const listOrderShipments = async (user, orderId) => {
    const order = await repo.findOrderForDelivery(orderId);
    if (!order) throw new AppError('Order was not found.', 404, 'ORDER_NOT_FOUND');
    if (!hasStoreDeliveryAccess(order, user)) {
        throw new AppError('You do not have access to this order.', 403, 'FORBIDDEN');
    }
    const shipments = await repo.listShipmentsByOrder(orderId);
    return shipments.map(withoutShipmentCredentials);
};

export const cancelShipment = async (user, shipmentId) => {
    const shipment = await repo.findShipmentById(shipmentId);
    await requireShipmentAccess(shipment, user);
    if (shipment.status === 'CANCELLED') return withoutShipmentCredentials(shipment);
    const account = shipment.merchantDeliveryAccount;
    const credentials = getAccountCredentials(account);
    const adapter = getDeliveryAdapter(shipment.provider.code);
    const cancelled = await adapter.cancelShipment({
        providerCode: shipment.provider.code,
        provider: shipment.provider,
        account,
        credentials,
        shipment,
    });
    const updated = await repo.updateShipment(shipmentId, {
        status: 'CANCELLED',
        shippedAt: shipment.shippedAt,
    });
    return { shipment: withoutShipmentCredentials(updated), providerResult: cancelled ?? null };
};

export const trackShipment = async (user, shipmentId) => {
    const shipment = await repo.findShipmentById(shipmentId);
    await requireShipmentAccess(shipment, user);
    const credentials = getAccountCredentials(shipment.merchantDeliveryAccount);
    const adapter = getDeliveryAdapter(shipment.provider.code);
    const result = await adapter.trackShipment({
        providerCode: shipment.provider.code,
        provider: shipment.provider,
        account: shipment.merchantDeliveryAccount,
        credentials,
        shipment,
    });
    const status = result?.status;
    let trackedShipment = shipment;
    if (status && ['PENDING', 'LABEL_CREATED', 'IN_TRANSIT', 'DELIVERED', 'FAILED', 'RETURNED', 'CANCELLED'].includes(status)) {
        const updates = { status };
        if (status === 'IN_TRANSIT' || status === 'LABEL_CREATED') updates.shippedAt = shipment.shippedAt || new Date();
        if (status === 'DELIVERED') updates.deliveredAt = shipment.deliveredAt || new Date();
        trackedShipment = await repo.updateShipment(shipment.id, updates);
    }
    const tracking = {
        status: result?.status,
        trackingNumber: result?.trackingNumber,
        trackingUrl: result?.trackingUrl,
        events: safeTrackingEvents(result?.events),
    };
    return { shipment: withoutShipmentCredentials(trackedShipment), tracking };
};

export const updateShipmentStatus = async (user, shipmentId, data) => {
    const shipment = await repo.findShipmentById(shipmentId);
    await requireShipmentAccess(shipment, user);
    const updates = { status: data.status };
    if (data.status === 'IN_TRANSIT' || data.status === 'LABEL_CREATED') {
        updates.shippedAt = shipment.shippedAt || new Date();
    }
    if (data.status === 'DELIVERED') updates.deliveredAt = new Date();
    if (data.status === 'CANCELLED') updates.shippedAt = shipment.shippedAt;
    const updated = await repo.updateShipment(shipmentId, updates);
    return withoutShipmentCredentials(updated);
};

export const getRates = async (user, data) => {
    const provider = await repo.findProviderById(data.providerId);
    if (!provider || !provider.isActive) {
        throw new AppError('Delivery provider was not found or is inactive.', 404, 'PROVIDER_NOT_FOUND');
    }
    let merchantId = null;
    if (user.role !== 'ADMIN') {
        if (data.orderId) {
            const order = await repo.findOrderForDelivery(data.orderId);
            if (!order) throw new AppError('Order was not found.', 404, 'ORDER_NOT_FOUND');
            if (!hasStoreDeliveryAccess(order, user)) {
                throw new AppError('You do not have access to this order.', 403, 'FORBIDDEN');
            }
            merchantId = order.store.merchant.id;
        } else {
            const merchant = await requireMerchant(user);
            merchantId = merchant.id;
        }
    }

    let account = null;
    if (data.merchantDeliveryAccountId) {
        account = await repo.findMerchantAccount(data.merchantDeliveryAccountId);
        if (!account) throw new AppError('Delivery account was not found.', 404, 'ACCOUNT_NOT_FOUND');
        if (account.providerId !== provider.id || (merchantId && account.merchantId !== merchantId)) {
            throw new AppError('The delivery account is not available for this order.', 403, 'FORBIDDEN');
        }
    }
    const credentials = getAccountCredentials(account);
    const adapter = getDeliveryAdapter(provider.code);
    return adapter.getRates({
        providerCode: provider.code,
        provider,
        account,
        credentials,
        orderId: data.orderId,
    });
};

const timingSafeHexEqual = (received, expected) => {
    if (!/^[a-fA-F0-9]+$/.test(received) || received.length !== expected.length) return false;
    return crypto.timingSafeEqual(Buffer.from(received, 'hex'), Buffer.from(expected, 'hex'));
};

export const handleWebhook = async (providerCode, req) => {
    const provider = await repo.findProviderByCode(providerCode);
    if (!provider) throw new AppError('Delivery provider was not found.', 404, 'PROVIDER_NOT_FOUND');

    const secretName = `${providerCode.replace(/[^a-z0-9]/gi, '_').toUpperCase()}_WEBHOOK_SECRET`;
    const secret = process.env[secretName] || process.env.DELIVERY_WEBHOOK_SECRET;
    if (!secret) {
        throw new AppError('Webhook verification secret is not configured.', 503, 'WEBHOOK_NOT_CONFIGURED');
    }

    const signatureHeader = req.get('x-delivery-signature') || req.get('x-webhook-signature');
    if (!signatureHeader) {
        throw new AppError('Unsigned delivery webhooks are not accepted.', 401, 'UNSIGNED_WEBHOOK');
    }
    const received = signatureHeader.replace(/^sha256=/i, '').trim().toLowerCase();
    if (!Buffer.isBuffer(req.rawBody)) {
        throw new AppError('Webhook body could not be verified.', 400, 'INVALID_WEBHOOK_BODY');
    }
    const expected = crypto.createHmac('sha256', secret).update(req.rawBody).digest('hex');
    if (!timingSafeHexEqual(received, expected)) {
        throw new AppError('Delivery webhook signature is invalid.', 401, 'INVALID_WEBHOOK_SIGNATURE');
    }

    const adapter = getDeliveryAdapter(provider.code);
    const trackingNumber = req.body.trackingNumber;
    const shipment = await repo.findShipmentByTracking(provider.id, trackingNumber);
    if (!shipment) throw new AppError('Shipment was not found.', 404, 'SHIPMENT_NOT_FOUND');

    await adapter.trackShipment({
        providerCode: provider.code,
        provider,
        credentials: {},
        shipment,
        webhook: req.body,
    });
    const updates = { status: req.body.status };
    if (req.body.status === 'IN_TRANSIT' || req.body.status === 'LABEL_CREATED') {
        updates.shippedAt = shipment.shippedAt || new Date();
    }
    if (req.body.status === 'DELIVERED') updates.deliveredAt = shipment.deliveredAt || new Date();
    await repo.updateShipment(shipment.id, updates);
};
