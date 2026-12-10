import prisma from '../../config/prisma.js';

export { prisma };

const transactionOptions = { isolationLevel: 'Serializable', maxWait: 5000, timeout: 10000 };

export const withTransaction = async (callback) => {
    for (let attempt = 0; ; attempt += 1) {
        try {
            return await prisma.$transaction(callback, transactionOptions);
        } catch (error) {
            if (error?.code !== 'P2034' || attempt >= 2) throw error;
        }
    }
};

export const findMerchantByUserId = (db, userId) => db.merchant.findUnique({
    where: { userId },
    select: { id: true, verificationStatus: true },
});

export const findMerchant = (db, merchantId) => db.merchant.findUnique({
    where: { id: merchantId },
    select: { id: true },
});

export const listPlans = (db, activeOnly = true) => db.merchantPlan.findMany({
    where: activeOnly ? { isActive: true } : undefined,
    orderBy: [{ monthlyPrice: 'asc' }, { name: 'asc' }],
});

export const findPlan = (db, planId) => db.merchantPlan.findUnique({ where: { id: planId } });
export const createPlan = (db, data) => db.merchantPlan.create({ data });
export const updatePlan = (db, planId, data) => db.merchantPlan.update({ where: { id: planId }, data });

export const hasUnbilledSubscription = (db, planId, now) => db.merchantSubscription.findFirst({
    where: {
        planId,
        OR: [
            {
                status: { in: ['ACTIVE', 'PAST_DUE'] },
                currentPeriodEnd: { gt: now },
            },
            { invoices: { none: {} } },
        ],
    },
    select: { id: true },
});

export const findCurrentSubscription = (db, merchantId, now) => db.merchantSubscription.findFirst({
    where: {
        merchantId,
        status: { in: ['ACTIVE', 'PAST_DUE'] },
        currentPeriodEnd: { gt: now },
    },
    include: { plan: true },
    orderBy: [{ currentPeriodStart: 'desc' }, { createdAt: 'desc' }],
});

export const findUnendedSubscription = (db, merchantId, now) => db.merchantSubscription.findFirst({
    where: {
        merchantId,
        status: { in: ['ACTIVE', 'PAST_DUE', 'CANCELED'] },
        currentPeriodEnd: { gt: now },
    },
    include: { plan: true },
    orderBy: [{ currentPeriodStart: 'desc' }, { createdAt: 'desc' }],
});

export const findBillableSubscription = (db, merchantId, now) => db.merchantSubscription.findFirst({
    where: {
        merchantId,
        status: { in: ['ACTIVE', 'PAST_DUE', 'CANCELED'] },
        currentPeriodStart: { lte: now },
        currentPeriodEnd: { gt: now },
    },
    include: { plan: true },
    orderBy: [{ currentPeriodStart: 'desc' }, { createdAt: 'desc' }],
});

export const findSubscriptionById = (db, subscriptionId) => db.merchantSubscription.findUnique({
    where: { id: subscriptionId },
    include: { plan: true },
});

export const findLatestSubscription = (db, merchantId) => db.merchantSubscription.findFirst({
    where: { merchantId },
    include: { plan: true },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
});

export const createSubscription = (db, data) => db.merchantSubscription.create({
    data,
    include: { plan: true },
});

export const updateSubscription = (db, subscriptionId, data) => db.merchantSubscription.update({
    where: { id: subscriptionId },
    data,
    include: { plan: true },
});

export const listSubscriptions = (db, merchantId) => db.merchantSubscription.findMany({
    where: { merchantId },
    include: { plan: true },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
});

export const expireSubscriptions = (db, now) => db.merchantSubscription.updateMany({
    where: {
        status: { in: ['ACTIVE', 'PAST_DUE'] },
        currentPeriodEnd: { lte: now },
    },
    data: { status: 'EXPIRED' },
});

export const findInvoice = (db, invoiceId) => db.merchantInvoice.findUnique({
    where: { id: invoiceId },
    include: { aiUsageRecords: true, payments: true },
});

export const findInvoiceForPeriod = (db, merchantId, periodStart) => db.merchantInvoice.findUnique({
    where: { merchantId_periodStart: { merchantId, periodStart } },
});

export const getInvoiceUsage = (db, merchantId, subscriptionId, periodStart, periodEnd) => (
    db.merchantAIUsage.findMany({
        where: {
            merchantId,
            subscriptionId,
            invoiceId: null,
            createdAt: { gte: periodStart, lt: periodEnd },
        },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    })
);

export const getInvoiceCommissions = (db, merchantId, periodStart, periodEnd) => db.commission.findMany({
    where: { merchantId, invoiceId: null, createdAt: { gte: periodStart, lt: periodEnd } },
    select: { id: true, amount: true },
});

export const createInvoice = (db, data) => db.merchantInvoice.create({
    data,
    include: { aiUsageRecords: true, payments: true },
});

export const attachUsageToInvoice = (db, usageIds, invoiceId) => db.merchantAIUsage.updateMany({
    where: { id: { in: usageIds }, invoiceId: null },
    data: { invoiceId },
});

export const attachCommissionsToInvoice = (db, commissionIds, invoiceId) => db.commission.updateMany({
    where: { id: { in: commissionIds }, invoiceId: null },
    data: { invoiceId },
});

export const listInvoices = (db, merchantId) => db.merchantInvoice.findMany({
    where: { merchantId },
    include: { subscription: { include: { plan: true } }, payments: true },
    orderBy: [{ periodStart: 'desc' }, { id: 'desc' }],
});

export const findInvoiceOwner = (db, invoiceId) => db.merchantInvoice.findUnique({
    where: { id: invoiceId },
    select: { id: true, merchantId: true, status: true, totalAmount: true },
});

export const createBillingPayment = (db, data) => db.merchantBillingPayment.create({ data });
export const findPendingBillingPayment = (db, invoiceId) => db.merchantBillingPayment.findFirst({
    where: { invoiceId, status: { in: ['PENDING', 'PROCESSING'] } },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
});

export const createAIUsage = (db, data) => db.merchantAIUsage.create({ data });

export const expireInvoices = (db, now) => db.merchantInvoice.updateMany({
    where: { status: 'ISSUED', dueAt: { lte: now } },
    data: { status: 'OVERDUE' },
});

export const listExpiredSubscriptions = (db, now) => db.merchantSubscription.findMany({
    where: { status: { in: ['ACTIVE', 'PAST_DUE'] }, currentPeriodEnd: { lte: now } },
    select: { id: true },
});

export const listOverdueInvoices = (db, now) => db.merchantInvoice.findMany({
    where: { status: 'ISSUED', dueAt: { lte: now } },
    select: { id: true },
});
