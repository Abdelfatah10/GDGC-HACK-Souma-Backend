import { AppError } from '../../utils/AppError.js';
import * as repository from './finance.repository.js';

const notFound = (message, code) => new AppError(message, 404, code);
const forbidden = () => new AppError('You do not have permission to access this financial record.', 403, 'FORBIDDEN');
const conflict = (message, code) => new AppError(message, 409, code);

const toCents = (value) => {
    const number = Number(value);
    if (!Number.isFinite(number)) return 0;
    return Math.round(number * 100);
};

const asMoney = (cents) => (cents / 100).toFixed(2);
const audit = (db, actor, action, resourceType, resourceId, details = {}) =>
    repository.createAuditLog(db, {
        userId: actor.id,
        action,
        resourceType,
        resourceId,
        details,
        ipAddress: actor.ipAddress || null,
        userAgent: actor.userAgent || null,
    });

const requireOrderAccess = async (db, orderId, actor, { merchantOnly = false } = {}) => {
    const order = await repository.getOrder(db, orderId);
    if (!order) throw notFound('Order not found.', 'ORDER_NOT_FOUND');
    if (actor.role === 'ADMIN') return order;
    if (actor.role === 'MERCHANT' && order.store.merchantId === (await repository.findMerchantByUserId(db, actor.id))?.id) {
        return order;
    }
    if (!merchantOnly && actor.role === 'USER' && order.userId === actor.id) return order;
    throw forbidden();
};

const requireMerchantAccess = async (db, merchantId, actor) => {
    const merchant = actor.role === 'ADMIN'
        ? await repository.findMerchant(db, merchantId)
        : await repository.findMerchantByUserId(db, actor.id);
    if (!merchant) throw notFound('Merchant not found.', 'MERCHANT_NOT_FOUND');
    if (actor.role !== 'ADMIN' && merchant.id !== merchantId) throw forbidden();
    return merchant;
};

const eligibleRefunds = (refunds) => refunds.filter((refund) => refund.status !== 'REJECTED');
const refundsForPayment = (refunds, paymentId) =>
    refunds.filter((refund) => refund.paymentId === paymentId || refund.paymentId === null);
const totalRefundCents = (refunds) => eligibleRefunds(refunds)
    .reduce((sum, refund) => sum + toCents(refund.amount), 0);
const completedRefundCents = (refunds) => refunds
    .filter((refund) => refund.status === 'COMPLETED')
    .reduce((sum, refund) => sum + toCents(refund.amount), 0);

const calculateCommission = (order, rate) => {
    const commissionableCents = Math.max(0, toCents(order.subtotal) - toCents(order.discount));
    const commissionCents = Math.round(commissionableCents * Number(rate) / 100);
    return {
        commissionableAmount: asMoney(commissionableCents),
        amount: asMoney(commissionCents),
        rate: Number(rate),
    };
};

const commissionForSettledOrder = async (db, order, paidAt) => {
    const subscription = await repository.findApplicablePlan(db, order.store.merchantId, paidAt);
    if (!subscription) {
        throw conflict('The merchant has no active subscribed plan for this settlement.', 'MERCHANT_PLAN_REQUIRED');
    }
    const values = calculateCommission(order, subscription.plan.commissionRate);
    if (!Number.isFinite(values.rate) || values.rate < 0 || values.rate > 100) {
        throw conflict('The merchant plan has an invalid commission rate.', 'INVALID_COMMISSION_RATE');
    }
    return { merchantId: order.store.merchantId, ...values };
};

const updateCommissionAfterRefund = async (db, refund, refunds) => {
    const commission = await repository.findCommission(db, refund.orderId, refund.order.store.merchantId);
    if (!commission) return;
    if (
        commission.status !== 'PENDING'
        && !(commission.status === 'CANCELLED' && toCents(commission.amount) === 0)
    ) {
        throw conflict('This order commission is already committed to a payout and cannot be refunded here.', 'COMMISSION_ALREADY_COMMITTED');
    }
    const refunded = completedRefundCents(refunds);
    const baseCents = Math.max(
        0,
        toCents(refund.order.subtotal) - toCents(refund.order.discount) - refunded,
    );
    const amountCents = Math.round(baseCents * Number(commission.rate) / 100);
    await repository.updateCommission(db, commission.id, {
        commissionableAmount: asMoney(baseCents),
        amount: asMoney(amountCents),
        status: amountCents === 0 ? 'CANCELLED' : 'PENDING',
    });
};

export const createPayment = async (orderId, actor) => repository.withFinancialTransaction(async (tx) => {
    const order = await requireOrderAccess(tx, orderId, actor);
    if (actor.role !== 'USER' && actor.role !== 'ADMIN') throw forbidden();
    if (order.status === 'CANCELLED' || order.status === 'FAILED' || order.status === 'REFUNDED') {
        throw conflict('Payment cannot be initiated for this order.', 'ORDER_NOT_PAYABLE');
    }
    const existing = await repository.findOrderPayment(tx, orderId);
    if (existing) return existing;
    const payment = await repository.createPayment(tx, {
        orderId,
        method: order.paymentMethod,
        amount: order.total,
        status: 'PENDING',
    });
    await audit(tx, actor, 'PAYMENT_INITIATED', 'Payment', payment.id, {
        orderId,
        method: payment.method,
        amount: payment.amount.toString(),
    });
    return payment;
});

export const listPaymentsForOrder = async (orderId, actor) => {
    await requireOrderAccess(repository.prisma, orderId, actor);
    return repository.listOrderPayments(repository.prisma, orderId);
};

export const confirmCashPayment = async (paymentId, actor) => repository.withFinancialTransaction(async (tx) => {
    const payment = await repository.findPayment(tx, paymentId);
    if (!payment) throw notFound('Payment not found.', 'PAYMENT_NOT_FOUND');
    await requireOrderAccess(tx, payment.orderId, actor, { merchantOnly: true });
    if (actor.role !== 'MERCHANT' && actor.role !== 'ADMIN') throw forbidden();
    if (payment.method === 'ONLINE') {
        throw new AppError('Online payment confirmation requires a configured payment provider.', 503, 'PAYMENT_PROVIDER_UNAVAILABLE');
    }
    if (['CANCELLED', 'FAILED', 'REFUNDED'].includes(payment.order.status)) {
        throw conflict('Payment cannot be settled for a cancelled or terminal order.', 'ORDER_NOT_PAYABLE');
    }
    if (payment.status === 'PAID' || payment.status === 'PARTIALLY_REFUNDED') return payment;
    if (payment.status !== 'PENDING') throw conflict('Only a pending payment can be confirmed.', 'PAYMENT_NOT_CONFIRMABLE');
    const paidAt = new Date();
    const commissionData = await commissionForSettledOrder(tx, payment.order, paidAt);
    const existingCommission = await repository.findCommission(tx, payment.orderId, commissionData.merchantId);
    if (existingCommission) throw conflict('A commission already exists for this order.', 'COMMISSION_ALREADY_EXISTS');

    const updated = await repository.updatePayment(tx, payment.id, { status: 'PAID', paidAt });
    await repository.createCommission(tx, {
        orderId: payment.orderId,
        merchantId: commissionData.merchantId,
        commissionableAmount: commissionData.commissionableAmount,
        amount: commissionData.amount,
        rate: commissionData.rate,
        status: toCents(commissionData.amount) > 0 ? 'PENDING' : 'CANCELLED',
    });
    if (payment.order.status === 'PENDING') {
        await tx.order.update({ where: { id: payment.orderId }, data: { status: 'CONFIRMED', confirmedAt: paidAt } });
    }
    await audit(tx, actor, 'PAYMENT_SETTLED', 'Payment', payment.id, {
        orderId: payment.orderId,
        commissionRate: commissionData.rate,
        commissionAmount: commissionData.amount,
    });
    return updated;
});

export const listRefunds = async (orderId, actor) => {
    await requireOrderAccess(repository.prisma, orderId, actor);
    return repository.listOrderRefunds(repository.prisma, orderId);
};

export const requestRefund = async (orderId, data, actor) => repository.withFinancialTransaction(async (tx) => {
    await requireOrderAccess(tx, orderId, actor);
    if (actor.role !== 'USER' && actor.role !== 'MERCHANT' && actor.role !== 'ADMIN') throw forbidden();
    const payment = data.paymentId
        ? await repository.findPayment(tx, data.paymentId)
        : await repository.findRefundablePayment(tx, orderId);
    if (!payment || payment.orderId !== orderId) {
        throw notFound('Paid payment for this order not found.', 'PAYMENT_NOT_FOUND');
    }
    if (!['PAID', 'PARTIALLY_REFUNDED'].includes(payment.status)) {
        throw conflict('Refunds can only be requested for settled payments.', 'PAYMENT_NOT_SETTLED');
    }
    const refunds = await repository.listOrderRefunds(tx, orderId);
    const requestedCents = toCents(data.amount);
    const duplicate = refunds.find((refund) =>
        refund.paymentId === payment.id
        && refund.status !== 'REJECTED'
        && toCents(refund.amount) === requestedCents
        && (refund.reason || null) === (data.reason || null));
    if (duplicate) return duplicate;
    const remainingCents = toCents(payment.amount) - totalRefundCents(refundsForPayment(refunds, payment.id));
    if (requestedCents <= 0 || requestedCents > remainingCents) {
        throw conflict('Refund amount exceeds the remaining refundable payment balance.', 'REFUND_LIMIT_EXCEEDED');
    }
    const refund = await repository.createRefund(tx, {
        orderId,
        paymentId: payment.id,
        amount: asMoney(requestedCents),
        reason: data.reason || null,
        status: 'REQUESTED',
    });
    await audit(tx, actor, 'REFUND_REQUESTED', 'Refund', refund.id, {
        orderId,
        paymentId: payment.id,
        amount: refund.amount.toString(),
    });
    return refund;
});

export const decideRefund = async (refundId, status, actor) => repository.withFinancialTransaction(async (tx) => {
    const refund = await repository.findRefund(tx, refundId);
    if (!refund) throw notFound('Refund not found.', 'REFUND_NOT_FOUND');
    await requireOrderAccess(tx, refund.orderId, actor, { merchantOnly: true });
    if (actor.role !== 'MERCHANT' && actor.role !== 'ADMIN') throw forbidden();
    if (refund.status === status) return refund;
    const transitions = { REQUESTED: ['APPROVED', 'REJECTED'], APPROVED: ['COMPLETED'] };
    if (!transitions[refund.status]?.includes(status)) {
        throw conflict('Refund status transition is not allowed.', 'REFUND_INVALID_TRANSITION');
    }
    if (status === 'COMPLETED') {
        if (!refund.payment || refund.payment.method === 'ONLINE') {
            throw new AppError('Online refunds require a configured payment provider.', 503, 'REFUND_PROVIDER_UNAVAILABLE');
        }
        const commission = await repository.findCommission(tx, refund.orderId, refund.order.store.merchantId);
        if (
            commission
            && commission.status !== 'PENDING'
            && !(commission.status === 'CANCELLED' && toCents(commission.amount) === 0)
        ) {
            throw conflict('Refund cannot be completed after its commission has entered a payout.', 'COMMISSION_ALREADY_COMMITTED');
        }
        const updated = await repository.updateRefund(tx, refund.id, { status, processedAt: new Date() });
        const refunds = await repository.listOrderRefunds(tx, refund.orderId);
        const paymentRefunds = refundsForPayment(refunds, refund.paymentId);
        const completedCents = completedRefundCents(paymentRefunds);
        const updatedPaymentStatus = completedCents >= toCents(refund.payment.amount)
            ? 'REFUNDED'
            : 'PARTIALLY_REFUNDED';
        await repository.updatePayment(tx, refund.paymentId, { status: updatedPaymentStatus });
        await updateCommissionAfterRefund(tx, refund, refunds);
        if (updatedPaymentStatus === 'REFUNDED') {
            await tx.order.update({ where: { id: refund.orderId }, data: { status: 'REFUNDED' } });
        }
        await audit(tx, actor, 'REFUND_COMPLETED', 'Refund', refund.id, {
            orderId: refund.orderId,
            paymentId: refund.paymentId,
            amount: refund.amount.toString(),
        });
        return updated;
    }
    const updated = await repository.updateRefund(tx, refund.id, {
        status,
        processedAt: status === 'REJECTED' ? new Date() : null,
    });
    await audit(tx, actor, `REFUND_${status}`, 'Refund', refund.id, { orderId: refund.orderId });
    return updated;
});

export const getMerchantFinancials = async (actor, merchantId) => {
    if (actor.role !== 'MERCHANT' && actor.role !== 'ADMIN') throw forbidden();
    const merchant = await requireMerchantAccess(repository.prisma, merchantId, actor);
    const { commissions, payouts } = await repository.getFinancials(repository.prisma, merchant.id);
    const availableCents = commissions.reduce((sum, commission) => sum + toCents(commission.amount), 0);
    return {
        merchantId: merchant.id,
        verificationStatus: merchant.verificationStatus,
        availableBalance: asMoney(availableCents),
        eligibleCommissionCount: commissions.length,
        payouts,
    };
};

export const getOwnMerchantFinancials = async (actor) => {
    if (actor.role !== 'MERCHANT') throw forbidden();
    const merchant = await repository.findMerchantByUserId(repository.prisma, actor.id);
    if (!merchant) throw notFound('Merchant profile not found.', 'MERCHANT_NOT_FOUND');
    return getMerchantFinancials(actor, merchant.id);
};

export const createPayout = async (actor) => {
    if (actor.role !== 'MERCHANT') throw forbidden();
    return repository.withFinancialTransaction(async (tx) => {
        const merchant = await repository.findMerchantByUserId(tx, actor.id);
        if (!merchant) throw notFound('Merchant profile not found.', 'MERCHANT_NOT_FOUND');
        if (merchant.verificationStatus !== 'VERIFIED') {
            throw conflict('Merchant verification is required before requesting a payout.', 'MERCHANT_NOT_VERIFIED');
        }
        const openPayout = await repository.findOpenPayout(tx, merchant.id);
        if (openPayout) return openPayout;
        const commissions = await repository.getEligibleCommissions(tx, merchant.id);
        const amountCents = commissions.reduce((sum, commission) => sum + toCents(commission.amount), 0);
        if (amountCents <= 0) throw conflict('There is no settled commission balance available for payout.', 'NO_PAYOUT_BALANCE');
        const payout = await repository.createPayout(tx, {
            merchantId: merchant.id,
            amount: asMoney(amountCents),
            status: 'PENDING',
        });
        const result = await repository.assignCommissionsToPayout(tx, commissions.map(({ id }) => id), payout.id);
        if (result.count !== commissions.length) {
            throw conflict('Payout balance changed; retry the request.', 'PAYOUT_BALANCE_CHANGED');
        }
        await audit(tx, actor, 'PAYOUT_REQUESTED', 'MerchantPayout', payout.id, {
            merchantId: merchant.id,
            amount: payout.amount.toString(),
            commissionIds: commissions.map(({ id }) => id),
        });
        return { ...payout, commissions: commissions.map((commission) => ({ ...commission, payoutId: payout.id, status: 'INCLUDED_IN_PAYOUT' })) };
    });
};

export const listOwnPayouts = async (actor) => {
    if (actor.role !== 'MERCHANT') throw forbidden();
    const merchant = await repository.findMerchantByUserId(repository.prisma, actor.id);
    if (!merchant) throw notFound('Merchant profile not found.', 'MERCHANT_NOT_FOUND');
    return repository.listMerchantPayouts(repository.prisma, merchant.id);
};

export const transitionPayout = async (payoutId, status, data, actor) => {
    if (actor.role !== 'ADMIN') throw forbidden();
    return repository.withFinancialTransaction(async (tx) => {
        const payout = await repository.findPayout(tx, payoutId);
        if (!payout) throw notFound('Payout not found.', 'PAYOUT_NOT_FOUND');
        if (payout.status === status) return payout;
        const transitions = { PENDING: ['PROCESSING', 'FAILED'], PROCESSING: ['COMPLETED', 'FAILED'] };
        if (!transitions[payout.status]?.includes(status)) {
            throw conflict('Payout status transition is not allowed.', 'PAYOUT_INVALID_TRANSITION');
        }
        const updated = await repository.updatePayout(tx, payout.id, {
            status,
            reference: data.reference ?? payout.reference,
            notes: data.notes ?? payout.notes,
            processedAt: status === 'COMPLETED' || status === 'FAILED' ? new Date() : null,
        });
        if (status === 'COMPLETED') {
            const result = await repository.payPayoutCommissions(tx, payout.id);
            if (result.count !== payout.commissions.length) {
                throw conflict('Payout commission records changed; retry the transition.', 'PAYOUT_COMMISSION_STATE_CHANGED');
            }
        }
        if (status === 'FAILED') {
            const result = await repository.releasePayoutCommissions(tx, payout.id);
            if (result.count !== payout.commissions.length) {
                throw conflict('Payout commission records changed; retry the transition.', 'PAYOUT_COMMISSION_STATE_CHANGED');
            }
        }
        await audit(tx, actor, `PAYOUT_${status}`, 'MerchantPayout', payout.id, {
            merchantId: payout.merchantId,
            amount: payout.amount.toString(),
        });
        return updated;
    });
};
