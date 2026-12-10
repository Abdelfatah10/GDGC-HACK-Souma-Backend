export const ORDER_TRANSITIONS = Object.freeze({
    PENDING: ['CONFIRMED', 'CANCELLED', 'FAILED'],
    CONFIRMED: ['PROCESSING', 'READY_FOR_PICKUP', 'SHIPPED', 'CANCELLED'],
    PROCESSING: ['READY_FOR_PICKUP', 'SHIPPED', 'COMPLETED', 'CANCELLED'],
    READY_FOR_PICKUP: ['COMPLETED', 'CANCELLED'],
    SHIPPED: ['DELIVERED'],
    DELIVERED: ['COMPLETED', 'REFUNDED'],
    COMPLETED: ['REFUNDED'],
    CANCELLED: [],
    FAILED: [],
    REFUNDED: [],
});

export const RESERVATION_TRANSITIONS = Object.freeze({
    PENDING: ['CONFIRMED', 'CANCELLED', 'REJECTED', 'EXPIRED'],
    CONFIRMED: ['READY', 'CANCELLED', 'REJECTED', 'EXPIRED'],
    READY: ['COLLECTED', 'CANCELLED', 'EXPIRED'],
    COLLECTED: [],
    EXPIRED: [],
    CANCELLED: [],
    REJECTED: [],
});

export const roundMoney = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

export const calculateCouponDiscount = (coupon, subtotal) => {
    const base = roundMoney(subtotal);
    if (coupon.discountType === 'PERCENTAGE' || coupon.discountType === 'PERCENT') {
        const percentage = Number(coupon.discountValue);
        if (!Number.isFinite(percentage) || percentage <= 0 || percentage > 100) {
            return null;
        }
        const discount = base * percentage / 100;
        return roundMoney(Math.min(discount, Number(coupon.maximumDiscount ?? discount), base));
    }
    if (coupon.discountType === 'FIXED' || coupon.discountType === 'AMOUNT') {
        const amount = Number(coupon.discountValue);
        if (!Number.isFinite(amount) || amount <= 0) {
            return null;
        }
        return roundMoney(Math.min(amount, base));
    }
    return null;
};

export const canTransitionOrder = (from, to) => ORDER_TRANSITIONS[from]?.includes(to) ?? false;
export const canTransitionReservation = (from, to) => RESERVATION_TRANSITIONS[from]?.includes(to) ?? false;

export const availableQuantity = (quantity, reservedQuantity) => (
    Math.max(0, Number(quantity) - Number(reservedQuantity))
);

