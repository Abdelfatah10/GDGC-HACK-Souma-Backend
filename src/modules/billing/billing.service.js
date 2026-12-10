import { AppError } from '../../utils/AppError.js';
import * as repository from './billing.repository.js';

const notFound = (message, code) => new AppError(message, 404, code);
const forbidden = () => new AppError('You do not have permission to access this billing record.', 403, 'FORBIDDEN');
const conflict = (message, code) => new AppError(message, 409, code);

const MILLION = 1000000n;

const decimalToMicros = (value) => {
    const [whole, fraction = ''] = String(value).split('.');
    return BigInt(whole) * MILLION + BigInt(fraction.padEnd(6, '0').slice(0, 6));
};

const microsToDecimal = (micros) => {
    const whole = micros / MILLION;
    const fraction = String(micros % MILLION).padStart(6, '0');
    return `${whole}.${fraction}`;
};

const toCents = (value) => {
    const micros = decimalToMicros(value);
    return (micros + 5000n) / 10000n;
};

const centsToDecimal = (cents) => `${cents / 100n}.${String(cents % 100n).padStart(2, '0')}`;

export const calculateAIUsageAmount = (inputTokens, outputTokens, inputRate, outputRate) => {
    const inputMicros = (decimalToMicros(inputRate) * BigInt(inputTokens) + MILLION / 2n) / MILLION;
    const outputMicros = (decimalToMicros(outputRate) * BigInt(outputTokens) + MILLION / 2n) / MILLION;
    return microsToDecimal(inputMicros + outputMicros);
};

export const addCalendarMonth = (date) => {
    const next = new Date(date);
    const day = next.getUTCDate();
    next.setUTCDate(1);
    next.setUTCMonth(next.getUTCMonth() + 1);
    const lastDay = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
    next.setUTCDate(Math.min(day, lastDay));
    return next;
};

const requireMerchant = async (db, actor) => {
    if (actor.role !== 'MERCHANT') throw forbidden();
    const merchant = await repository.findMerchantByUserId(db, actor.id);
    if (!merchant) throw notFound('Merchant profile not found.', 'MERCHANT_NOT_FOUND');
    return merchant;
};

const requireInvoiceAccess = async (db, invoiceId, actor) => {
    const invoice = await repository.findInvoiceOwner(db, invoiceId);
    if (!invoice) throw notFound('Invoice not found.', 'INVOICE_NOT_FOUND');
    if (actor.role === 'ADMIN') return invoice;
    const merchant = await requireMerchant(db, actor);
    if (merchant.id !== invoice.merchantId) throw forbidden();
    return invoice;
};

export const listPlans = () => repository.listPlans(repository.prisma);

export const listPlansForAdmin = () => repository.listPlans(repository.prisma, false);

export const createPlan = async (data) => {
    try {
        return await repository.createPlan(repository.prisma, data);
    } catch (error) {
        if (error?.code === 'P2002') throw conflict('A plan with this name already exists.', 'PLAN_NAME_EXISTS');
        throw error;
    }
};

export const updatePlan = async (planId, data) => {
    try {
        return await repository.withTransaction(async (tx) => {
            const plan = await repository.findPlan(tx, planId);
            if (!plan) throw notFound('Merchant plan not found.', 'PLAN_NOT_FOUND');
            const changesRates = [
                'monthlyPrice',
                'commissionRate',
                'aiInputPricePerMillionTokens',
                'aiOutputPricePerMillionTokens',
            ].some((key) => data[key] !== undefined && Number(data[key]) !== Number(plan[key]));
            if (changesRates && await repository.hasUnbilledSubscription(tx, planId, new Date())) {
                throw conflict(
                    'Pricing and rates cannot change until all subscriptions using this plan have been invoiced; create a revised plan instead.',
                    'PLAN_HAS_UNBILLED_SUBSCRIBERS',
                );
            }
            return repository.updatePlan(tx, planId, data);
        });
    } catch (error) {
        if (error?.code === 'P2002') throw conflict('A plan with this name already exists.', 'PLAN_NAME_EXISTS');
        throw error;
    }
};

export const createSubscription = async (actor, planId) => {
    const merchant = await requireMerchant(repository.prisma, actor);
    return repository.withTransaction(async (tx) => {
        const now = new Date();
        const existing = await repository.findUnendedSubscription(tx, merchant.id, now);
        if (existing) {
            if (existing.status !== 'CANCELED' && existing.planId === planId) return existing;
            throw conflict('A current subscription already exists; cancel or expire it before changing plans.', 'SUBSCRIPTION_ALREADY_ACTIVE');
        }
        const plan = await repository.findPlan(tx, planId);
        if (!plan || !plan.isActive) throw notFound('Active merchant plan not found.', 'PLAN_NOT_FOUND');
        return repository.createSubscription(tx, {
            merchantId: merchant.id,
            planId: plan.id,
            status: 'ACTIVE',
            currentPeriodStart: now,
            currentPeriodEnd: addCalendarMonth(now),
        });
    });
};

export const listOwnSubscriptions = async (actor) => {
    const merchant = await requireMerchant(repository.prisma, actor);
    return repository.listSubscriptions(repository.prisma, merchant.id);
};

export const cancelSubscription = async (actor, subscriptionId) => repository.withTransaction(async (tx) => {
    const subscription = await repository.findSubscriptionById(tx, subscriptionId);
    if (!subscription) throw notFound('Subscription not found.', 'SUBSCRIPTION_NOT_FOUND');
    if (actor.role !== 'ADMIN') {
        const merchant = await requireMerchant(tx, actor);
        if (merchant.id !== subscription.merchantId) throw forbidden();
    }
    if (subscription.status === 'CANCELED') return subscription;
    if (subscription.status !== 'ACTIVE' && subscription.status !== 'PAST_DUE') {
        throw conflict('Only an active subscription can be canceled.', 'SUBSCRIPTION_NOT_CANCELABLE');
    }
    return repository.updateSubscription(tx, subscription.id, { status: 'CANCELED', canceledAt: new Date() });
});

export const renewSubscription = async (actor) => {
    const merchant = await requireMerchant(repository.prisma, actor);
    return repository.withTransaction(async (tx) => {
        const now = new Date();
        const current = await repository.findUnendedSubscription(tx, merchant.id, now);
        if (current) {
            if (current.status !== 'CANCELED') return current;
            throw conflict('The canceled subscription period has not ended yet.', 'SUBSCRIPTION_PERIOD_OPEN');
        }
        let previous = await repository.findLatestSubscription(tx, merchant.id);
        if (
            previous
            && (previous.status === 'ACTIVE' || previous.status === 'PAST_DUE')
            && previous.currentPeriodEnd <= now
        ) {
            previous = await repository.updateSubscription(tx, previous.id, { status: 'EXPIRED' });
        }
        if (!previous || !['EXPIRED', 'CANCELED'].includes(previous.status)) {
            throw conflict('There is no expired or canceled subscription to renew.', 'SUBSCRIPTION_NOT_RENEWABLE');
        }
        if (!previous.plan.isActive) {
            throw conflict('The previous plan is no longer available; choose an active plan instead.', 'PLAN_INACTIVE');
        }
        return repository.createSubscription(tx, {
            merchantId: merchant.id,
            planId: previous.planId,
            status: 'ACTIVE',
            currentPeriodStart: now,
            currentPeriodEnd: addCalendarMonth(now),
        });
    });
};

export const createInvoice = async (actor, subscriptionId) => {
    const merchant = actor.role === 'ADMIN'
        ? null
        : await requireMerchant(repository.prisma, actor);

    try {
        return await repository.withTransaction(async (tx) => {
            let subscription = await repository.findSubscriptionById(tx, subscriptionId);
            if (!subscription) throw notFound('Subscription not found.', 'SUBSCRIPTION_NOT_FOUND');
            if (actor.role !== 'ADMIN' && subscription.merchantId !== merchant.id) throw forbidden();
            if (
                (subscription.status === 'ACTIVE' || subscription.status === 'PAST_DUE')
                && subscription.currentPeriodEnd <= new Date()
            ) {
                subscription = await repository.updateSubscription(tx, subscription.id, { status: 'EXPIRED' });
            }
            if (subscription.status !== 'EXPIRED' && subscription.status !== 'CANCELED') {
                throw conflict('Invoices can only be generated after a subscription period ends.', 'SUBSCRIPTION_PERIOD_OPEN');
            }
            if (subscription.status === 'CANCELED' && subscription.currentPeriodEnd > new Date()) {
                throw conflict('Invoices can only be generated after a subscription period ends.', 'SUBSCRIPTION_PERIOD_OPEN');
            }
            const existing = await repository.findInvoiceForPeriod(
                tx,
                subscription.merchantId,
                subscription.currentPeriodStart,
            );
            if (existing) return existing;

            const [usage, commissions] = await Promise.all([
                repository.getInvoiceUsage(
                    tx,
                    subscription.merchantId,
                    subscription.id,
                    subscription.currentPeriodStart,
                    subscription.currentPeriodEnd,
                ),
                repository.getInvoiceCommissions(
                    tx,
                    subscription.merchantId,
                    subscription.currentPeriodStart,
                    subscription.currentPeriodEnd,
                ),
            ]);
            const aiMicros = usage.reduce((sum, record) => sum + decimalToMicros(record.amount), 0n);
            const aiCents = toCents(microsToDecimal(aiMicros));
            const commissionCents = commissions.reduce((sum, commission) => sum + toCents(commission.amount), 0n);
            const subscriptionCents = toCents(subscription.plan.monthlyPrice);
            const totalCents = subscriptionCents + aiCents + commissionCents;
            if (totalCents > 999999999999n) {
                throw conflict('Invoice total exceeds the supported billing amount.', 'INVOICE_AMOUNT_TOO_LARGE');
            }
            const issuedAt = new Date();
            const invoice = await repository.createInvoice(tx, {
                merchantId: subscription.merchantId,
                subscriptionId: subscription.id,
                periodStart: subscription.currentPeriodStart,
                periodEnd: subscription.currentPeriodEnd,
                subscriptionAmount: centsToDecimal(subscriptionCents),
                aiUsageAmount: centsToDecimal(aiCents),
                commissionAmount: centsToDecimal(commissionCents),
                totalAmount: centsToDecimal(totalCents),
                status: 'ISSUED',
                issuedAt,
                dueAt: new Date(issuedAt.getTime() + 30 * 24 * 60 * 60 * 1000),
            });
            if (usage.length > 0) {
                await repository.attachUsageToInvoice(tx, usage.map(({ id }) => id), invoice.id);
            }
            if (commissions.length > 0) {
                await repository.attachCommissionsToInvoice(tx, commissions.map(({ id }) => id), invoice.id);
            }
            return invoice;
        });
    } catch (error) {
        if (error?.code === 'P2002') {
            const subscription = await repository.findSubscriptionById(repository.prisma, subscriptionId);
            if (subscription) {
                const existing = await repository.findInvoiceForPeriod(
                    repository.prisma,
                    subscription.merchantId,
                    subscription.currentPeriodStart,
                );
                if (existing) return existing;
            }
        }
        throw error;
    }
};

export const listOwnInvoices = async (actor) => {
    const merchant = await requireMerchant(repository.prisma, actor);
    return repository.listInvoices(repository.prisma, merchant.id);
};

export const getInvoice = async (invoiceId, actor) => {
    await requireInvoiceAccess(repository.prisma, invoiceId, actor);
    return repository.findInvoice(repository.prisma, invoiceId);
};

export const createBillingPayment = async (invoiceId, data, actor) => repository.withTransaction(async (tx) => {
    const invoice = await requireInvoiceAccess(tx, invoiceId, actor);
    if (invoice.status !== 'ISSUED' && invoice.status !== 'OVERDUE') {
        throw conflict('This invoice cannot accept a payment.', 'INVOICE_NOT_PAYABLE');
    }
    if (data.method === 'ONLINE') {
        throw new AppError('Online billing payments require a configured payment provider.', 503, 'PAYMENT_PROVIDER_UNAVAILABLE');
    }
    const existing = await repository.findPendingBillingPayment(tx, invoiceId);
    if (existing) return existing;
    return repository.createBillingPayment(tx, {
        invoiceId,
        method: data.method,
        status: 'PENDING',
        amount: invoice.totalAmount,
    });
});

export const createAIUsage = async (actor, data) => repository.withTransaction(async (tx) => {
    const merchant = await requireMerchant(tx, actor);
    const subscription = await repository.findBillableSubscription(tx, merchant.id, new Date());
    if (!subscription) {
        throw conflict('An active subscription is required to record AI usage.', 'SUBSCRIPTION_REQUIRED');
    }
    const amount = calculateAIUsageAmount(
        data.inputTokens,
        data.outputTokens,
        subscription.plan.aiInputPricePerMillionTokens,
        subscription.plan.aiOutputPricePerMillionTokens,
    );
    if (decimalToMicros(amount) > 999999999999n) {
        throw conflict('Calculated AI usage exceeds the supported billing amount.', 'AI_USAGE_AMOUNT_TOO_LARGE');
    }
    return repository.createAIUsage(tx, {
        merchantId: merchant.id,
        subscriptionId: subscription.id,
        model: data.model,
        inputTokens: data.inputTokens,
        outputTokens: data.outputTokens,
        inputPricePerMillionTokens: subscription.plan.aiInputPricePerMillionTokens,
        outputPricePerMillionTokens: subscription.plan.aiOutputPricePerMillionTokens,
        amount,
    });
});

export const processBillingTransitions = async (now = new Date()) => {
    return repository.withTransaction(async (tx) => {
        const [expiredSubscriptions, overdueInvoices] = await Promise.all([
            repository.listExpiredSubscriptions(tx, now),
            repository.listOverdueInvoices(tx, now),
        ]);
        await Promise.all([
            repository.expireSubscriptions(tx, now),
            repository.expireInvoices(tx, now),
        ]);
        return { expiredSubscriptions: expiredSubscriptions.length, overdueInvoices: overdueInvoices.length };
    });
};
