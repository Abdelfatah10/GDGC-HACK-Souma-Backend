import { AppError } from '../../utils/AppError.js';
import { Prisma } from '../../generated/prisma/index.js';

export const assertMinimumPrice = (suggestedPrice, minimumPrice) => {
    if (minimumPrice !== null && minimumPrice !== undefined
        && Number(suggestedPrice) < Number(minimumPrice)) {
        throw new AppError(
            'Suggested price cannot be approved below the inventory minimum price.',
            409,
            'PRICE_BELOW_MINIMUM',
        );
    }
};

export const isReliableUsage = (usage) => Boolean(
    usage
    && typeof usage.model === 'string'
    && /^[A-Za-z0-9._:/-]{1,200}$/.test(usage.model.trim())
    && Number.isSafeInteger(usage.inputTokens)
    && usage.inputTokens >= 0
    && usage.inputTokens <= 2147483647
    && Number.isSafeInteger(usage.outputTokens)
    && usage.outputTokens >= 0
    && usage.outputTokens <= 2147483647,
);

export const usageAmount = (inputTokens, outputTokens, inputRate, outputRate) => {
    let amount;
    try {
        const inputPrice = new Prisma.Decimal(inputRate);
        const outputPrice = new Prisma.Decimal(outputRate);
        if (inputPrice.isNegative() || outputPrice.isNegative()) {
            throw new RangeError();
        }
        amount = new Prisma.Decimal(inputTokens)
            .mul(inputPrice)
            .plus(new Prisma.Decimal(outputTokens).mul(outputPrice))
            .div(1_000_000)
            .toDecimalPlaces(6);
    } catch {
        throw new AppError('AI usage pricing is invalid.', 500, 'AI_USAGE_PRICING_INVALID');
    }
    if (amount.isNegative() || amount.greaterThan('999999.999999')) {
        throw new AppError('AI usage amount exceeds the supported billing range.', 500, 'AI_USAGE_AMOUNT_INVALID');
    }
    return amount.toFixed(6);
};
