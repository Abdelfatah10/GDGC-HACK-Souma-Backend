import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware.js';
import { requireTrustedOrigin } from '../../middleware/csrf.middleware.js';
import validate from '../../middleware/validate.middleware.js';
import * as aiController from './ai.controller.js';
import {
    demandForecastGenerationSchema,
    emptyInputSchema,
    inventoryInsightGenerationSchema,
    listSchema,
    branchListSchema,
    priceSuggestionDecisionSchema,
    priceSuggestionGenerationSchema,
    storeIdSchema,
    suggestionIdSchema,
} from './ai.validator.js';

const router = Router();

router.use(authenticate);
router.get('/stores/:storeId/recommendations', validate(storeIdSchema, 'params'), validate(listSchema, 'query'), aiController.listRecommendations);
router.post(
    '/stores/:storeId/recommendations/generate',
    requireTrustedOrigin,
    validate(storeIdSchema, 'params'),
    validate(emptyInputSchema),
    aiController.generateRecommendations,
);
router.get(
    '/stores/:storeId/inventory-insights',
    validate(storeIdSchema, 'params'),
    validate(branchListSchema, 'query'),
    aiController.listInventoryInsights,
);
router.post(
    '/stores/:storeId/inventory-insights/generate',
    requireTrustedOrigin,
    validate(storeIdSchema, 'params'),
    validate(inventoryInsightGenerationSchema),
    aiController.generateInventoryInsights,
);
router.get('/stores/:storeId/price-suggestions', validate(storeIdSchema, 'params'), validate(listSchema, 'query'), aiController.listPriceSuggestions);
router.post(
    '/stores/:storeId/price-suggestions/generate',
    requireTrustedOrigin,
    validate(storeIdSchema, 'params'),
    validate(priceSuggestionGenerationSchema),
    aiController.generatePriceSuggestions,
);
router.patch(
    '/price-suggestions/:suggestionId/decision',
    requireTrustedOrigin,
    validate(suggestionIdSchema, 'params'),
    validate(priceSuggestionDecisionSchema),
    aiController.decidePriceSuggestion,
);
router.get(
    '/stores/:storeId/forecasts',
    validate(storeIdSchema, 'params'),
    validate(branchListSchema, 'query'),
    aiController.listDemandForecasts,
);
router.post(
    '/stores/:storeId/forecasts/generate',
    requireTrustedOrigin,
    validate(storeIdSchema, 'params'),
    validate(demandForecastGenerationSchema),
    aiController.generateDemandForecasts,
);

export default router;
