import prisma from '../../config/prisma.js';

export const createProvider = (data) => prisma.deliveryProvider.create({ data });
export const updateProvider = (providerId, data) => prisma.deliveryProvider.update({
    where: { id: providerId },
    data,
});
export const findProviderById = (providerId) => prisma.deliveryProvider.findUnique({
    where: { id: providerId },
});
export const findProviderByCode = (code) => prisma.deliveryProvider.findUnique({
    where: { code },
});
export const listProviders = (includeInactive = false) => prisma.deliveryProvider.findMany({
    where: includeInactive ? undefined : { isActive: true },
    orderBy: { name: 'asc' },
});

export const findMerchantByUserId = (userId) => prisma.merchant.findUnique({
    where: { userId },
    select: { id: true },
});

export const findMerchantById = (merchantId) => prisma.merchant.findUnique({
    where: { id: merchantId },
    select: { id: true },
});

export const listMerchantAccounts = (merchantId) => prisma.merchantDeliveryAccount.findMany({
    where: { merchantId },
    include: { provider: true },
    orderBy: { createdAt: 'desc' },
});
export const listAllAccounts = () => prisma.merchantDeliveryAccount.findMany({
    include: { merchant: true, provider: true },
    orderBy: { createdAt: 'desc' },
});
export const findMerchantAccount = (accountId) => prisma.merchantDeliveryAccount.findUnique({
    where: { id: accountId },
    include: { merchant: true, provider: true },
});
export const findMerchantAccountByProvider = (merchantId, providerId) => (
    prisma.merchantDeliveryAccount.findUnique({
        where: { merchantId_providerId: { merchantId, providerId } },
        include: { provider: true },
    })
);
export const createMerchantAccount = (data) => prisma.merchantDeliveryAccount.create({
    data,
    include: { merchant: true, provider: true },
});
export const updateMerchantAccount = (accountId, data) => prisma.merchantDeliveryAccount.update({
    where: { id: accountId },
    data,
    include: { merchant: true, provider: true },
});
export const deleteMerchantAccount = (accountId) => prisma.merchantDeliveryAccount.delete({
    where: { id: accountId },
});

export const findOrderForDelivery = (orderId) => prisma.order.findUnique({
    where: { id: orderId },
    include: {
        store: {
            include: {
                merchant: { select: { id: true, userId: true } },
                employees: { select: { userId: true, role: true, permissions: true } },
            },
        },
        address: true,
        items: true,
    },
});

export const createShipment = (data) => prisma.shipment.create({
    data,
    include: { order: true, provider: true, merchantDeliveryAccount: true },
});
export const findShipmentById = (shipmentId) => prisma.shipment.findUnique({
    where: { id: shipmentId },
    include: {
        order: {
            include: {
                store: {
                    include: {
                        merchant: { select: { id: true, userId: true } },
                        employees: { select: { userId: true, role: true, permissions: true } },
                    },
                },
            },
        },
        provider: true,
        merchantDeliveryAccount: true,
    },
});
export const findShipmentByTracking = (providerId, trackingNumber) => prisma.shipment.findFirst({
    where: { providerId, trackingNumber },
    include: { order: true, provider: true },
});
export const listShipmentsByOrder = (orderId) => prisma.shipment.findMany({
    where: { orderId },
    include: { provider: true, merchantDeliveryAccount: true },
    orderBy: { createdAt: 'desc' },
});
export const updateShipment = (shipmentId, data) => prisma.shipment.update({
    where: { id: shipmentId },
    data,
    include: { order: true, provider: true, merchantDeliveryAccount: true },
});
