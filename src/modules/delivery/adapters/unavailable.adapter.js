import { AppError } from '../../../utils/AppError.js';

export class UnavailableDeliveryAdapter {
    unavailable(providerCode) {
        const provider = providerCode ? ` (${providerCode})` : '';
        return new AppError(
            `Delivery provider${provider} is unavailable: official API documentation/configuration is missing.`,
            503,
            'DELIVERY_PROVIDER_UNAVAILABLE',
        );
    }

    async createShipment({ providerCode }) {
        throw this.unavailable(providerCode);
    }

    async cancelShipment({ providerCode }) {
        throw this.unavailable(providerCode);
    }

    async trackShipment({ providerCode }) {
        throw this.unavailable(providerCode);
    }

    async getRates({ providerCode }) {
        throw this.unavailable(providerCode);
    }
}
