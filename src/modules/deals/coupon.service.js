import prisma from '../../config/prisma.js';
import { AppError } from '../../utils/AppError.js';

const couponError = (message = 'Coupon is invalid or unavailable.') => (
    new AppError(message, 422, 'COUPON_NOT_APPLICABLE')
);

const toCents = (amount) => Math.round(Number(amount) * 100);
const fromCents = (amount) => Number((amount / 100).toFixed(2));

const calculateDiscountCents = (coupon, subtotalCents) => {
    let discountCents = coupon.discountType === 'PERCENTAGE'
        ? Math.round((subtotalCents * Number(coupon.discountValue)) / 100)
        : toCents(coupon.discountValue);

    if (coupon.maximumDiscount !== null) {
        discountCents = Math.min(discountCents, toCents(coupon.maximumDiscount));
    }
    return Math.min(Math.max(discountCents, 0), subtotalCents);
};

const getApplicableCoupon = async (client, {
    code,
    userId,
    storeId,
    subtotal,
    now = new Date(),
}) => {
    const couponCode = String(code || '').trim().toUpperCase();
    const subtotalCents = toCents(subtotal);
    if (!couponCode || !Number.isSafeInteger(subtotalCents) || subtotalCents <= 0) {
        throw couponError();
    }

    const coupon = await client.coupon.findUnique({
        where: { code: couponCode },
        include: { campaign: true },
    });
    if (
        !coupon
        || !coupon.isActive
        || coupon.startAt > now
        || coupon.endAt <= now
        || (coupon.storeId && coupon.storeId !== storeId)
        || (coupon.minimumOrderAmount !== null
            && subtotalCents < toCents(coupon.minimumOrderAmount))
    ) {
        throw couponError();
    }

    if (coupon.campaignId) {
        const campaign = coupon.campaign;
        if (
            !campaign
            || campaign.storeId !== storeId
            || campaign.status !== 'ACTIVE'
            || campaign.startAt > now
            || campaign.endAt <= now
        ) {
            throw couponError();
        }
    }

    if (
        coupon.usageLimit !== null
        && coupon.usedCount >= coupon.usageLimit
    ) {
        throw couponError('Coupon usage limit has been reached.');
    }

    if (coupon.usagePerCustomer !== null) {
        const customerUsageCount = await client.couponUsage.count({
            where: { couponId: coupon.id, userId },
        });
        if (customerUsageCount >= coupon.usagePerCustomer) {
            throw couponError('You have reached this coupon usage limit.');
        }
    }

    return {
        coupon,
        subtotalCents,
        discountCents: calculateDiscountCents(coupon, subtotalCents),
    };
};

export const validateCouponForOrder = async (input) => {
    const result = await getApplicableCoupon(prisma, input);
    return {
        couponId: result.coupon.id,
        code: result.coupon.code,
        discount: fromCents(result.discountCents),
    };
};

export const reserveCouponUsage = async (
    transaction,
    { code, userId, orderId, storeId, subtotal, now = new Date() },
) => {
    const result = await getApplicableCoupon(transaction, {
        code,
        userId,
        storeId,
        subtotal,
        now,
    });
    const { coupon, discountCents } = result;

    const updated = await transaction.coupon.updateMany({
        where: {
            id: coupon.id,
            isActive: true,
            startAt: { lte: now },
            endAt: { gt: now },
            ...(coupon.usageLimit === null
                ? {}
                : { usedCount: { lt: coupon.usageLimit } }),
        },
        data: { usedCount: { increment: 1 } },
    });
    if (updated.count !== 1) {
        throw couponError('Coupon usage limit has been reached.');
    }

    await transaction.couponUsage.create({
        data: {
            couponId: coupon.id,
            userId,
            orderId,
            usedAt: now,
        },
    });

    return {
        couponId: coupon.id,
        discount: fromCents(discountCents),
    };
};
