import { asyncHandler } from '../../utils/asyncHandler.js';
import * as aiService from './ai.service.js';

const respondWithPage = (res, result, property) => {
    res.status(200).json({
        success: true,
        data: { [property]: result[property] },
        pagination: { total: result.total, page: result.page, limit: result.limit },
    });
};

export const listRecommendations = asyncHandler(async (req, res) => {
    const result = await aiService.listRecommendations(
        req.user,
        req.validated.params.storeId,
        req.validated.query,
    );
    respondWithPage(res, result, 'recommendations');
});

export const generateRecommendations = asyncHandler(async (req, res) => {
    await aiService.generateRecommendations(req.user, req.validated.params.storeId);
    res.status(201).json({ success: true, data: {} });
});

export const listInventoryInsights = asyncHandler(async (req, res) => {
    const result = await aiService.listInventoryInsights(
        req.user,
        req.validated.params.storeId,
        req.validated.query,
    );
    respondWithPage(res, result, 'insights');
});

export const generateInventoryInsights = asyncHandler(async (req, res) => {
    await aiService.generateInventoryInsights(
        req.user,
        req.validated.params.storeId,
        req.validated.body,
    );
    res.status(201).json({ success: true, data: {} });
});

export const listPriceSuggestions = asyncHandler(async (req, res) => {
    const result = await aiService.listPriceSuggestions(
        req.user,
        req.validated.params.storeId,
        req.validated.query,
    );
    respondWithPage(res, result, 'suggestions');
});

export const generatePriceSuggestions = asyncHandler(async (req, res) => {
    await aiService.generatePriceSuggestions(
        req.user,
        req.validated.params.storeId,
        req.validated.body,
    );
    res.status(201).json({ success: true, data: {} });
});

export const decidePriceSuggestion = asyncHandler(async (req, res) => {
    const suggestion = await aiService.decidePriceSuggestion(
        req.user,
        req.validated.params.suggestionId,
        req.validated.body.decision,
    );
    res.status(200).json({ success: true, data: { suggestion } });
});

export const listDemandForecasts = asyncHandler(async (req, res) => {
    const result = await aiService.listDemandForecasts(
        req.user,
        req.validated.params.storeId,
        req.validated.query,
    );
    respondWithPage(res, result, 'forecasts');
});

export const generateDemandForecasts = asyncHandler(async (req, res) => {
    await aiService.generateDemandForecasts(
        req.user,
        req.validated.params.storeId,
        req.validated.body,
    );
    res.status(201).json({ success: true, data: {} });
});
