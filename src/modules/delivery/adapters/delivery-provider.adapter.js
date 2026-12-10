export class DeliveryProviderAdapter {
    async createShipment() {
        throw new Error('Delivery adapter is not implemented.');
    }

    async cancelShipment() {
        throw new Error('Delivery adapter is not implemented.');
    }

    async trackShipment() {
        throw new Error('Delivery adapter is not implemented.');
    }

    async getRates() {
        throw new Error('Delivery adapter is not implemented.');
    }
}
