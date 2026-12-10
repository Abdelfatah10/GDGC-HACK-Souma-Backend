import prisma from '../../config/prisma.js';
import { isReliableUsage, usageAmount } from './ai.rules.js';
import { AppError } from '../../utils/AppError.js';

const pagination = ({ page, limit }) => ({
    skip: (page - 1) * limit,
    take: limit,
});

export const listRecommendations = (storeId, query) => prisma.aIRecommendation.findMany({
    where: { storeId },
    orderBy: [{ generatedAt: 'desc' }, { id: 'desc' }],
    ...pagination(query),
});

export const countRecommendations = (storeId) => prisma.aIRecommendation.count({ where: { storeId } });

export const findBranch = (storeId, branchId) => prisma.storeBranch.findFirst({
    where: { id: branchId, storeId },
    select: { id: true },
});

export const findStoreInventory = (storeId, inventoryId) => prisma.inventory.findFirst({
    where: { id: inventoryId, branch: { storeId } },
    select: { id: true },
});

export const findStoreVariant = (storeId, variantId) => prisma.productVariant.findFirst({
    where: {
        id: variantId,
        inventories: { some: { branch: { storeId } } },
    },
    select: { id: true },
});

export const findStore = (storeId) => prisma.store.findUnique({
    where: { id: storeId },
    select: { id: true },
});

export const listInventoryInsights = (storeId, { branchId, ...query }) => prisma.inventoryInsight.findMany({
    where: {
        storeId,
        ...(branchId ? { inventory: { branchId } } : {}),
    },
    orderBy: [{ generatedAt: 'desc' }, { id: 'desc' }],
    ...pagination(query),
});

export const countInventoryInsights = (storeId, branchId) => prisma.inventoryInsight.count({
    where: { storeId, ...(branchId ? { inventory: { branchId } } : {}) },
});

export const listPriceSuggestions = (storeId, query) => prisma.priceSuggestion.findMany({
    where: { inventory: { branch: { storeId } } },
    include: {
        inventory: { select: { id: true, branchId: true, minimumPrice: true } },
        variant: { select: { id: true, name: true, product: { select: { id: true, name: true } } } },
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    ...pagination(query),
});

export const countPriceSuggestions = (storeId) => prisma.priceSuggestion.count({
    where: { inventory: { branch: { storeId } } },
});

export const findPriceSuggestion = (suggestionId) => prisma.priceSuggestion.findUnique({
    where: { id: suggestionId },
    include: {
        inventory: {
            select: {
                id: true,
                minimumPrice: true,
                branch: { select: { storeId: true } },
            },
        },
    },
});

export const decidePriceSuggestion = (suggestionId, userId, decision) => prisma.$transaction(async (tx) => {
    const update = await tx.priceSuggestion.updateMany({
        where: { id: suggestionId, status: 'PENDING' },
        data: {
            status: decision,
            approvedById: decision === 'APPROVED' ? userId : null,
            approvedAt: decision === 'APPROVED' ? new Date() : null,
        },
    });
    if (update.count !== 1) return null;
    return tx.priceSuggestion.findUnique({ where: { id: suggestionId } });
});

export const listDemandForecasts = (storeId, { branchId, ...query }) => {
    const storeBranch = branchId
        ? { branchId, branch: { storeId } }
        : { branch: { storeId } };
    return prisma.demandForecast.findMany({
        where: {
            OR: [
                storeBranch,
                {
                    branchId: null,
                    variant: { inventories: { some: { branch: { storeId } } } },
                },
            ],
        },
        orderBy: [{ forecastDate: 'asc' }, { id: 'asc' }],
        ...pagination(query),
    });
};

export const countDemandForecasts = (storeId, branchId) => prisma.demandForecast.count({
    where: {
        OR: [
            branchId ? { branchId, branch: { storeId } } : { branch: { storeId } },
            {
                branchId: null,
                variant: { inventories: { some: { branch: { storeId } } } },
            },
        ],
    },
});

export const recordMerchantAIUsage = async ({ merchantId, usage }) => {
    if (!isReliableUsage(usage)) return null;

    return prisma.$transaction(async (tx) => {
        const subscription = await tx.merchantSubscription.findFirst({
            where: {
                merchantId,
                status: 'ACTIVE',
                currentPeriodStart: { lte: new Date() },
                currentPeriodEnd: { gt: new Date() },
            },
            include: {
                plan: {
                    select: {
                        aiInputPricePerMillionTokens: true,
                        aiOutputPricePerMillionTokens: true,
                    },
                },
            },
            orderBy: { currentPeriodEnd: 'desc' },
        });
        if (!subscription) {
            throw new AppError(
                'An active merchant subscription is required to account for AI usage.',
                409,
                'AI_USAGE_SUBSCRIPTION_REQUIRED',
            );
        }

        const inputRate = subscription.plan.aiInputPricePerMillionTokens;
        const outputRate = subscription.plan.aiOutputPricePerMillionTokens;
        return tx.merchantAIUsage.create({
            data: {
                merchantId,
                subscriptionId: subscription.id,
                model: usage.model.trim().slice(0, 200),
                inputTokens: usage.inputTokens,
                outputTokens: usage.outputTokens,
                inputPricePerMillionTokens: inputRate,
                outputPricePerMillionTokens: outputRate,
                amount: usageAmount(
                    usage.inputTokens,
                    usage.outputTokens,
                    inputRate,
                    outputRate,
                ),
            },
            select: { id: true },
        });
    });
};
