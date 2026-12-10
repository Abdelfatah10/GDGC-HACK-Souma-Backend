import { z } from 'zod';
import { AppError } from '../../utils/AppError.js';
import * as catalogService from '../catalog/catalog.service.js';

const searchProductsSchema = z.strictObject({
    query: z.string().trim().min(1).max(200),
});

export const GEMINI_CHAT_TOOLS = [
    {
        functionDeclarations: [
            {
                name: 'search_catalog_products',
                description: 'Search active public Souma products by name or description.',
                parameters: {
                    type: 'OBJECT',
                    properties: {
                        query: {
                            type: 'STRING',
                            description: 'A short product search phrase.',
                        },
                    },
                    required: ['query'],
                },
            },
        ],
    },
];

export const executeGeminiFunction = async (name, args) => {
    if (name !== 'search_catalog_products') {
        throw new AppError('The AI requested an unsupported function.', 502, 'AI_FUNCTION_UNSUPPORTED');
    }

    const parsed = searchProductsSchema.safeParse(args);
    if (!parsed.success) {
        return { error: 'Provide a non-empty product search phrase of at most 200 characters.' };
    }

    const result = await catalogService.listProducts({
        q: parsed.data.query,
        page: 1,
        limit: 5,
    }, true);

    return result.items.map((product) => ({
        name: product.name,
        category: product.category?.name ?? null,
        brand: product.brand?.name ?? null,
        condition: product.condition,
        prices: product.variants
            .filter((variant) => variant.isActive)
            .map((variant) => Number(variant.basePrice))
            .filter((price) => Number.isFinite(price) && price >= 0)
            .slice(0, 5),
    }));
};
