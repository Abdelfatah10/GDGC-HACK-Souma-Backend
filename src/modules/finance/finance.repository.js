import prisma from '../../config/prisma.js';

export { prisma };

const isolationOptions = { isolationLevel: 'Serializable', maxWait: 5000, timeout: 10000 };

export const withFinancialTransaction = async (callback) => {
    for (let attempt = 0; ; attempt += 1) {
        try {
            return await prisma.$transaction(callback, isolationOptions);
        } catch (error) {
            if (error?.code !== 'P2034' || attempt >= 2) throw error;
        }
    }
};

export const getOrder = (db, id) => db.order.findUnique({
    where: { id },
    include: { store: { select: { merchantId: true } } },
});

export const listOrderPayments = (db, orderId) => db.payment.findMany({
    where: { orderId },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
});

export const findOrderPayment = (db, orderId) => db.payment.findFirst({
    where: { orderId },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
});

export const findRefundablePayment = (db, orderId) => db.payment.findFirst({
    where: { orderId, status: { in: ['PAID', 'PARTIALLY_REFUNDED'] } },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
});

export const findPayment = (db, id) => db.payment.findUnique({
    where: { id },
    include: { order: { include: { store: { select: { merchantId: true } } } } },
});

export const createPayment = (db, data) => db.payment.create({ data });
export const updatePayment = (db, id, data) => db.payment.update({ where: { id }, data });

export const listOrderRefunds = (db, orderId) => db.refund.findMany({
    where: { orderId },
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
});

export const findRefund = (db, id) => db.refund.findUnique({
    where: { id },
    include: {
        order: { include: { store: { select: { merchantId: true } } } },
        payment: true,
    },
});

export const createRefund = (db, data) => db.refund.create({ data });
export const updateRefund = (db, id, data) => db.refund.update({ where: { id }, data });

export const findApplicablePlan = (db, merchantId, paidAt) => db.merchantSubscription.findFirst({
    where: {
        merchantId,
        status: 'ACTIVE',
        currentPeriodStart: { lte: paidAt },
        currentPeriodEnd: { gte: paidAt },
        plan: { isActive: true },
    },
    include: { plan: { select: { commissionRate: true } } },
    orderBy: [{ currentPeriodStart: 'desc' }, { createdAt: 'desc' }],
});

export const findCommission = (db, orderId, merchantId) => db.commission.findUnique({
    where: { orderId_merchantId: { orderId, merchantId } },
});

export const createCommission = (db, data) => db.commission.create({ data });
export const updateCommission = (db, id, data) => db.commission.update({ where: { id }, data });

export const findMerchantByUserId = (db, userId) => db.merchant.findUnique({
    where: { userId },
    select: { id: true, verificationStatus: true },
});

export const findMerchant = (db, merchantId) => db.merchant.findUnique({
    where: { id: merchantId },
    select: { id: true, verificationStatus: true },
});

export const getEligibleCommissions = (db, merchantId) => db.commission.findMany({
    where: {
        merchantId,
        status: 'PENDING',
        order: { payments: { some: { status: { in: ['PAID', 'PARTIALLY_REFUNDED'] } } } },
    },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
});

export const findOpenPayout = (db, merchantId) => db.merchantPayout.findFirst({
    where: { merchantId, status: { in: ['PENDING', 'PROCESSING'] } },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    include: { commissions: true },
});

export const createPayout = (db, data) => db.merchantPayout.create({ data });

export const listMerchantPayouts = (db, merchantId) => db.merchantPayout.findMany({
    where: { merchantId },
    include: { commissions: { select: { id: true, orderId: true, amount: true, status: true } } },
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
});

export const findPayout = (db, id) => db.merchantPayout.findUnique({
    where: { id },
    include: { commissions: true },
});

export const updatePayout = (db, id, data) => db.merchantPayout.update({
    where: { id },
    data,
    include: { commissions: true },
});

export const assignCommissionsToPayout = (db, commissionIds, payoutId) => db.commission.updateMany({
    where: { id: { in: commissionIds }, status: 'PENDING' },
    data: { status: 'INCLUDED_IN_PAYOUT', payoutId },
});

export const releasePayoutCommissions = (db, payoutId) => db.commission.updateMany({
    where: { payoutId, status: 'INCLUDED_IN_PAYOUT' },
    data: { status: 'PENDING', payoutId: null },
});

export const payPayoutCommissions = (db, payoutId) => db.commission.updateMany({
    where: { payoutId, status: 'INCLUDED_IN_PAYOUT' },
    data: { status: 'PAID' },
});

export const createAuditLog = (db, data) => db.auditLog.create({ data });

export const getFinancials = async (db, merchantId) => {
    const [merchant, commissions, payouts] = await Promise.all([
        findMerchant(db, merchantId),
        getEligibleCommissions(db, merchantId),
        listMerchantPayouts(db, merchantId),
    ]);
    return { merchant, commissions, payouts };
};
