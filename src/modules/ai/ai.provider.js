import { ENV } from '../../config/env.js';
import { createGeminiProvider } from './gemini.provider.js';

export const createAIProviderAdapter = (adapter) => {
    if (!adapter || typeof adapter.generate !== 'function') {
        throw new TypeError('An AI provider adapter must implement generate({ task, input }).');
    }
    return Object.freeze({
        generate: (request) => adapter.generate(request),
    });
};

const geminiProvider = ENV.GEMINI_API_KEY
    ? createAIProviderAdapter(createGeminiProvider({
        apiKey: ENV.GEMINI_API_KEY,
        model: ENV.GEMINI_MODEL || ENV.AI_MODEL || 'gemini-2.5-flash',
    }))
    : null;

const supportedProviders = Object.freeze({ gemini: geminiProvider });

export const resolveAIProvider = (providerName, providers = supportedProviders) => {
    const configuredName = typeof providerName === 'string' ? providerName.trim().toLowerCase() : '';
    if (!configuredName) return null;
    const provider = providers[configuredName];
    return provider && typeof provider.generate === 'function' ? provider : null;
};

export const getAIProvider = () => resolveAIProvider(
    ENV.AI_PROVIDER || (ENV.GEMINI_API_KEY ? 'gemini' : ''),
);

export const isAIProviderAvailable = () => Boolean(getAIProvider());
