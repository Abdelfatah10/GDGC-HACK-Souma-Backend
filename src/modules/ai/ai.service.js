import { AppError } from '../../utils/AppError.js';
import * as merchantService from '../merchants/merchant.service.js';
import * as aiRepository from './ai.repository.js';
import { assertMinimumPrice } from './ai.rules.js';

const notFound = (message, code) => new AppError(message, 404, code);
const unavailable = () => new AppError(
    'AI generation is unavailable because no supported AI provider is configured.',
    503,
    'AI_PROVIDER_UNAVAILABLE',
);

const authorizeStore = async (user, storeId) => {
    if (user.role === 'ADMIN') {
        if (!await aiRepository.findStore(storeId)) throw notFound('Store not found.', 'STORE_NOT_FOUND');
        return;
    }
    await merchantService.assertStoreAccess(user.id, storeId, 'MANAGE_PRODUCTS');
};

export const listRecommendations = async (user, storeId, query) => {
    await authorizeStore(user, storeId);
    const [recommendations, total] = await Promise.all([
        aiRepository.listRecommendations(storeId, query),
        aiRepository.countRecommendations(storeId),
    ]);
    return { recommendations, total, ...query };
};

export const generateRecommendations = async (user, storeId) => {
    await authorizeStore(user, storeId);
    throw unavailable();
};

export const listInventoryInsights = async (user, storeId, query) => {
    await authorizeStore(user, storeId);
    if (query.branchId && !await aiRepository.findBranch(storeId, query.branchId)) {
        throw notFound('Store branch not found.', 'BRANCH_NOT_FOUND');
    }
    const [insights, total] = await Promise.all([
        aiRepository.listInventoryInsights(storeId, query),
        aiRepository.countInventoryInsights(storeId, query.branchId),
    ]);
    return { insights, total, ...query };
};

export const generateInventoryInsights = async (user, storeId, data) => {
    await authorizeStore(user, storeId);
    if (data.branchId && !await aiRepository.findBranch(storeId, data.branchId)) {
        throw notFound('Store branch not found.', 'BRANCH_NOT_FOUND');
    }
    throw unavailable();
};

export const listPriceSuggestions = async (user, storeId, query) => {
    await authorizeStore(user, storeId);
    const [suggestions, total] = await Promise.all([
        aiRepository.listPriceSuggestions(storeId, query),
        aiRepository.countPriceSuggestions(storeId),
    ]);
    return { suggestions, total, ...query };
};

export const generatePriceSuggestions = async (user, storeId, data) => {
    await authorizeStore(user, storeId);
    if (data.inventoryId && !await aiRepository.findStoreInventory(storeId, data.inventoryId)) {
        throw notFound('Inventory not found.', 'INVENTORY_NOT_FOUND');
    }
    throw unavailable();
};

export const decidePriceSuggestion = async (user, suggestionId, decision) => {
    const suggestion = await aiRepository.findPriceSuggestion(suggestionId);
    if (!suggestion) throw notFound('Price suggestion not found.', 'PRICE_SUGGESTION_NOT_FOUND');
    await authorizeStore(user, suggestion.inventory.branch.storeId);

    if (suggestion.status !== 'PENDING') {
        throw new AppError('Only pending price suggestions can be decided.', 409, 'PRICE_SUGGESTION_ALREADY_DECIDED');
    }
    if (decision === 'APPROVED') {
        const minimumPrices = [suggestion.minimumPrice, suggestion.inventory.minimumPrice]
            .filter((price) => price !== null && price !== undefined)
            .map(Number);
        assertMinimumPrice(suggestion.suggestedPrice, minimumPrices.length ? Math.max(...minimumPrices) : null);
    }

    const updated = await aiRepository.decidePriceSuggestion(suggestionId, user.id, decision);
    if (!updated) {
        throw new AppError('Price suggestion changed before it could be decided.', 409, 'PRICE_SUGGESTION_CONFLICT');
    }
    return updated;
};

export const listDemandForecasts = async (user, storeId, query) => {
    await authorizeStore(user, storeId);
    if (query.branchId && !await aiRepository.findBranch(storeId, query.branchId)) {
        throw notFound('Store branch not found.', 'BRANCH_NOT_FOUND');
    }
    const [forecasts, total] = await Promise.all([
        aiRepository.listDemandForecasts(storeId, query),
        aiRepository.countDemandForecasts(storeId, query.branchId),
    ]);
    return { forecasts, total, ...query };
};

export const generateDemandForecasts = async (user, storeId, data) => {
    await authorizeStore(user, storeId);
    if (data.branchId && !await aiRepository.findBranch(storeId, data.branchId)) {
        throw notFound('Store branch not found.', 'BRANCH_NOT_FOUND');
    }
    if (data.variantId && !await aiRepository.findStoreVariant(storeId, data.variantId)) {
        throw notFound('Product variant not found in this store.', 'VARIANT_NOT_FOUND');
    }
    throw unavailable();
};

export const recordMerchantAIUsage = aiRepository.recordMerchantAIUsage;
