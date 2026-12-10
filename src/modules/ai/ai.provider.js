import { ENV } from '../../config/env.js';

const supportedProviders = Object.freeze({});

export const createAIProviderAdapter = (adapter) => {
    if (!adapter || typeof adapter.generate !== 'function') {
        throw new TypeError('An AI provider adapter must implement generate({ task, input }).');
    }
    return Object.freeze({
        generate: (request) => adapter.generate(request),
    });
};

export const resolveAIProvider = (providerName, providers = supportedProviders) => {
    const configuredName = typeof providerName === 'string' ? providerName.trim().toLowerCase() : '';
    if (!configuredName) return null;
    const provider = providers[configuredName];
    return provider && typeof provider.generate === 'function' ? provider : null;
};

export const getAIProvider = () => resolveAIProvider(ENV.AI_PROVIDER);

export const isAIProviderAvailable = () => Boolean(getAIProvider());
