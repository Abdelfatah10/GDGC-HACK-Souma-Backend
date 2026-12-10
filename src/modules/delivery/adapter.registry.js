import { UnavailableDeliveryAdapter } from './adapters/unavailable.adapter.js';

const adapter = new UnavailableDeliveryAdapter();

const registry = new Map([
    ['yalidine', adapter],
    ['zr-express', adapter],
    ['maystro', adapter],
]);

export const getDeliveryAdapter = (code) => registry.get(String(code || '').trim().toLowerCase()) || adapter;

export const listRegisteredAdapterCodes = () => Array.from(registry.keys());
