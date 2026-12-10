import { asyncHandler } from '../../utils/asyncHandler.js';
import * as billingService from './billing.service.js';

export const listPlans = asyncHandler(async (_req, res) => {
    const plans = await billingService.listPlans();
    res.status(200).json({ success: true, data: { plans } });
});

export const listPlansForAdmin = asyncHandler(async (_req, res) => {
    const plans = await billingService.listPlansForAdmin();
    res.status(200).json({ success: true, data: { plans } });
});

export const createPlan = asyncHandler(async (req, res) => {
    const plan = await billingService.createPlan(req.validated.body);
    res.status(201).json({ success: true, message: 'Merchant plan created.', data: { plan } });
});

export const updatePlan = asyncHandler(async (req, res) => {
    const plan = await billingService.updatePlan(req.validated.params.planId, req.validated.body);
    res.status(200).json({ success: true, message: 'Merchant plan updated.', data: { plan } });
});

export const createSubscription = asyncHandler(async (req, res) => {
    const subscription = await billingService.createSubscription(req.user, req.validated.body.planId);
    res.status(201).json({ success: true, message: 'Merchant subscription activated.', data: { subscription } });
});

export const listOwnSubscriptions = asyncHandler(async (req, res) => {
    const subscriptions = await billingService.listOwnSubscriptions(req.user);
    res.status(200).json({ success: true, data: { subscriptions } });
});

export const cancelSubscription = asyncHandler(async (req, res) => {
    const subscription = await billingService.cancelSubscription(req.user, req.validated.params.subscriptionId);
    res.status(200).json({ success: true, message: 'Merchant subscription canceled.', data: { subscription } });
});

export const renewSubscription = asyncHandler(async (req, res) => {
    const subscription = await billingService.renewSubscription(req.user);
    res.status(201).json({ success: true, message: 'Merchant subscription renewed.', data: { subscription } });
});

export const createInvoice = asyncHandler(async (req, res) => {
    const invoice = await billingService.createInvoice(
        req.user,
        req.validated.params.subscriptionId,
    );
    res.status(201).json({ success: true, message: 'Merchant invoice generated.', data: { invoice } });
});

export const listOwnInvoices = asyncHandler(async (req, res) => {
    const invoices = await billingService.listOwnInvoices(req.user);
    res.status(200).json({ success: true, data: { invoices } });
});

export const getInvoice = asyncHandler(async (req, res) => {
    const invoice = await billingService.getInvoice(req.validated.params.invoiceId, req.user);
    res.status(200).json({ success: true, data: { invoice } });
});

export const createBillingPayment = asyncHandler(async (req, res) => {
    const payment = await billingService.createBillingPayment(
        req.validated.params.invoiceId,
        req.validated.body,
        req.user,
    );
    res.status(201).json({ success: true, message: 'Billing payment recorded as pending.', data: { payment } });
});

export const createAIUsage = asyncHandler(async (req, res) => {
    const usage = await billingService.createAIUsage(req.user, req.validated.body);
    res.status(201).json({ success: true, message: 'AI usage recorded.', data: { usage } });
});

export const processTransitions = asyncHandler(async (_req, res) => {
    const result = await billingService.processBillingTransitions();
    res.status(200).json({ success: true, message: 'Billing transitions processed.', data: result });
});
