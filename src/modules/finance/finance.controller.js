import { asyncHandler } from '../../utils/asyncHandler.js';
import * as financeService from './finance.service.js';

const actorFromRequest = (req) => ({
    ...req.user,
    ipAddress: req.ip,
    userAgent: req.get('user-agent') || null,
});

export const listPayments = asyncHandler(async (req, res) => {
    const payments = await financeService.listPaymentsForOrder(req.validated.params.orderId, req.user);
    res.status(200).json({ success: true, data: { payments } });
});

export const createPayment = asyncHandler(async (req, res) => {
    const payment = await financeService.createPayment(req.validated.params.orderId, actorFromRequest(req));
    const onlineUnavailable = payment.method === 'ONLINE';
    res.status(onlineUnavailable ? 202 : 201).json({
        success: true,
        message: onlineUnavailable
            ? 'Payment is pending; online payment is unavailable until a provider is configured.'
            : 'Cash payment is awaiting merchant confirmation.',
        data: { payment, available: !onlineUnavailable },
    });
});

export const confirmCashPayment = asyncHandler(async (req, res) => {
    const payment = await financeService.confirmCashPayment(req.validated.params.paymentId, actorFromRequest(req));
    res.status(200).json({ success: true, message: 'Cash payment confirmed.', data: { payment } });
});

export const listRefunds = asyncHandler(async (req, res) => {
    const refunds = await financeService.listRefunds(req.validated.params.orderId, req.user);
    res.status(200).json({ success: true, data: { refunds } });
});

export const requestRefund = asyncHandler(async (req, res) => {
    const refund = await financeService.requestRefund(
        req.validated.params.orderId,
        req.validated.body,
        actorFromRequest(req),
    );
    res.status(201).json({ success: true, message: 'Refund request recorded.', data: { refund } });
});

export const decideRefund = asyncHandler(async (req, res) => {
    const refund = await financeService.decideRefund(
        req.validated.params.refundId,
        req.validated.body.status,
        actorFromRequest(req),
    );
    res.status(200).json({ success: true, message: 'Refund status updated.', data: { refund } });
});

export const getOwnFinancials = asyncHandler(async (req, res) => {
    const financials = await financeService.getOwnMerchantFinancials(req.user);
    res.status(200).json({ success: true, data: { financials } });
});

export const getMerchantFinancials = asyncHandler(async (req, res) => {
    const financials = await financeService.getMerchantFinancials(req.user, req.validated.params.merchantId);
    res.status(200).json({ success: true, data: { financials } });
});

export const listOwnPayouts = asyncHandler(async (req, res) => {
    const payouts = await financeService.listOwnPayouts(req.user);
    res.status(200).json({ success: true, data: { payouts } });
});

export const createPayout = asyncHandler(async (req, res) => {
    const payout = await financeService.createPayout(actorFromRequest(req));
    res.status(201).json({ success: true, message: 'Payout request recorded.', data: { payout } });
});

export const transitionPayout = asyncHandler(async (req, res) => {
    const payout = await financeService.transitionPayout(
        req.validated.params.payoutId,
        req.validated.body.status,
        req.validated.body,
        actorFromRequest(req),
    );
    res.status(200).json({ success: true, message: 'Payout status updated.', data: { payout } });
});
