const endpoint = (tag, summary, { secure = false, status = 200 } = {}) => ({
    tags: [tag],
    summary,
    responses: {
        [status]: { description: summary },
        400: { description: 'Invalid request.' },
        500: { description: 'Unexpected server error.' },
    },
    ...(secure
        ? { security: [{ AccessTokenCookie: [] }, { BearerAuth: [] }] }
        : {}),
});

export const openApiDocument = {
    openapi: '3.1.0',
    info: {
        title: 'Souma Marketplace API',
        version: '1.0.0',
        description: 'API documentation for the Souma marketplace backend.',
    },
    servers: [{ url: '/' }],
    tags: [
        { name: 'Health' },
        { name: 'Authentication' },
        { name: 'Users' },
        { name: 'Locations' },
        { name: 'Merchants' },
        { name: 'Catalog' },
        { name: 'Inventory' },
        { name: 'Deals' },
        { name: 'Shopping' },
        { name: 'Finance' },
        { name: 'Delivery' },
        { name: 'Billing' },
        { name: 'Engagement' },
        { name: 'Chat' },
        { name: 'AI' },
        { name: 'Analytics' },
        { name: 'Administration' },
    ],
    paths: {
        '/api/v1/health': {
            get: {
                tags: ['Health'],
                summary: 'Check API health',
                operationId: 'getHealth',
                responses: {
                    200: {
                        description: 'The API is running.',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    required: ['success', 'message', 'data', 'meta'],
                                    properties: {
                                        success: { type: 'boolean', example: true },
                                        message: { type: 'string', example: 'API is healthy.' },
                                        data: {
                                            type: 'object',
                                            properties: {
                                                status: { type: 'string', example: 'ok' },
                                                timestamp: { type: 'string', format: 'date-time' },
                                            },
                                        },
                                        meta: {
                                            type: 'object',
                                            properties: {
                                                requestId: { type: 'string', format: 'uuid' },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            },
        },
        '/api/v1/auth/register': {
            post: endpoint('Authentication', 'Register a USER or MERCHANT email account; merchant registrations include a business profile.', { status: 201 }),
        },
        '/api/v1/auth/login': {
            post: endpoint('Authentication', 'Sign in with an email or phone identifier.'),
        },
        '/api/v1/auth/google': {
            post: endpoint('Authentication', 'Sign in with a verified Google credential.'),
        },
        '/api/v1/auth/verify-email': {
            post: endpoint('Authentication', 'Verify an email address.'),
        },
        '/api/v1/auth/resend-verification': {
            post: endpoint('Authentication', 'Resend email verification instructions.'),
        },
        '/api/v1/auth/forgot-password': {
            post: endpoint('Authentication', 'Request password reset instructions.'),
        },
        '/api/v1/auth/reset-password': {
            post: endpoint('Authentication', 'Reset a password using a one-time token.'),
        },
        '/api/v1/auth/refresh': {
            post: endpoint('Authentication', 'Rotate the refresh token and issue a new session.'),
        },
        '/api/v1/auth/logout': {
            post: endpoint('Authentication', 'Revoke the current token version and sign out.'),
        },
        '/api/v1/users/me': {
            get: endpoint('Users', 'Get the authenticated user profile.', { secure: true }),
            patch: endpoint('Users', 'Update the authenticated user profile.', { secure: true }),
            delete: endpoint('Users', 'Deactivate the authenticated user account.', { secure: true }),
        },
        '/api/v1/users/me/addresses': {
            get: endpoint('Users', 'List the authenticated user addresses.', { secure: true }),
            post: endpoint('Users', 'Create an address for the authenticated user.', { secure: true, status: 201 }),
        },
        '/api/v1/users/me/addresses/{addressId}': {
            patch: endpoint('Users', 'Update an owned address.', { secure: true }),
            delete: endpoint('Users', 'Delete an owned address.', { secure: true }),
        },
        '/api/v1/users/me/notification-preferences': {
            get: endpoint('Users', 'Get notification preferences.', { secure: true }),
            patch: endpoint('Users', 'Update notification preferences.', { secure: true }),
        },
        '/api/v1/locations/wilayas': {
            get: endpoint('Locations', 'List Wilayas.'),
        },
        '/api/v1/locations/wilayas/{wilayaId}/communes': {
            get: endpoint('Locations', 'List communes in a Wilaya.'),
        },
        '/api/v1/merchants/register': {
            post: endpoint('Merchants', 'Register the authenticated user as a merchant.', { secure: true, status: 201 }),
        },
        '/api/v1/merchants/me': {
            get: endpoint('Merchants', 'Get the authenticated merchant profile.', { secure: true }),
            patch: endpoint('Merchants', 'Update the authenticated merchant profile.', { secure: true }),
        },
        '/api/v1/merchants/me/documents': {
            get: endpoint('Merchants', 'List merchant verification documents.', { secure: true }),
            post: endpoint('Merchants', 'Upload a merchant verification document.', { secure: true, status: 201 }),
        },
        '/api/v1/catalog/categories': {
            get: endpoint('Catalog', 'List active product categories.'),
            post: endpoint('Catalog', 'Create a product category.', { secure: true, status: 201 }),
        },
        '/api/v1/catalog/products': {
            get: endpoint('Catalog', 'Search public products.'),
            post: endpoint('Catalog', 'Create a product.', { secure: true, status: 201 }),
        },
        '/api/v1/catalog/products/{id}': {
            get: endpoint('Catalog', 'Get a public product.'),
            patch: endpoint('Catalog', 'Update a product.', { secure: true }),
            delete: endpoint('Catalog', 'Archive a product.', { secure: true }),
        },
        '/api/v1/inventory': {
            get: endpoint('Inventory', "List inventory within the authenticated user's store scope.", { secure: true }),
            post: endpoint('Inventory', 'Create an inventory record.', { secure: true, status: 201 }),
        },
        '/api/v1/inventory/transfers': {
            post: endpoint('Inventory', 'Transfer stock between branches of the same store.', { secure: true, status: 201 }),
        },
        '/api/v1/deals': {
            get: endpoint('Deals', 'List active deals.'),
            post: endpoint('Deals', 'Create a deal for an authorized store.', { secure: true, status: 201 }),
        },
        '/api/v1/deals/coupons/validate': {
            post: endpoint('Deals', 'Validate a coupon for an authenticated shopper.', { secure: true }),
        },
        '/api/v1/shopping/cart': {
            get: endpoint('Shopping', 'Get the authenticated shopper cart.', { secure: true }),
        },
        '/api/v1/shopping/cart/items': {
            post: endpoint('Shopping', 'Add an item to the cart.', { secure: true, status: 201 }),
        },
        '/api/v1/shopping/checkout': {
            post: endpoint('Shopping', 'Create store orders from the cart.', { secure: true, status: 201 }),
        },
        '/api/v1/shopping/orders': {
            get: endpoint('Shopping', 'List the authenticated shopper orders.', { secure: true }),
        },
        '/api/v1/shopping/orders/{orderId}': {
            get: endpoint('Shopping', 'Get an owned order.', { secure: true }),
        },
        '/api/v1/finance/orders/{orderId}/payments': {
            get: endpoint('Finance', 'List payments for an accessible order.', { secure: true }),
            post: endpoint('Finance', 'Create a payment attempt for an accessible order.', { secure: true, status: 201 }),
        },
        '/api/v1/finance/orders/{orderId}/refunds': {
            get: endpoint('Finance', 'List refunds for an accessible order.', { secure: true }),
            post: endpoint('Finance', 'Request an order refund.', { secure: true, status: 201 }),
        },
        '/api/v1/finance/merchant/payouts': {
            get: endpoint('Finance', 'List merchant payouts.', { secure: true }),
            post: endpoint('Finance', 'Request a merchant payout.', { secure: true, status: 201 }),
        },
        '/api/v1/delivery/providers': {
            get: endpoint('Delivery', 'List configured delivery providers.', { secure: true }),
            post: endpoint('Delivery', 'Create a delivery provider.', { secure: true, status: 201 }),
        },
        '/api/v1/delivery/accounts': {
            get: endpoint('Delivery', 'List delivery accounts without exposing credentials.', { secure: true }),
        },
        '/api/v1/delivery/shipments': {
            post: endpoint('Delivery', 'Create a shipment using a configured provider adapter.', { secure: true, status: 201 }),
        },
        '/api/v1/delivery/rates': {
            post: endpoint('Delivery', 'Get delivery rates using a configured provider adapter.', { secure: true }),
        },
        '/api/v1/billing/plans': {
            get: endpoint('Billing', 'List active merchant plans.'),
        },
        '/api/v1/billing/subscriptions': {
            post: endpoint('Billing', 'Subscribe the authenticated merchant to an active plan.', { secure: true, status: 201 }),
        },
        '/api/v1/billing/ai-usage': {
            post: endpoint('Billing', 'Record usage using server-controlled plan rates.', { secure: true, status: 201 }),
        },
        '/api/v1/engagement/reviews': {
            post: endpoint('Engagement', 'Submit a review for an eligible store order.', { secure: true, status: 201 }),
        },
        '/api/v1/engagement/notifications': {
            get: endpoint('Engagement', "List the authenticated user's notifications.", { secure: true }),
        },
        '/api/v1/chat/conversations': {
            get: endpoint('Chat', "List the authenticated user's chat conversations.", { secure: true }),
            post: endpoint('Chat', 'Create a chat conversation.', { secure: true, status: 201 }),
        },
        '/api/v1/ai/stores/{storeId}/recommendations': {
            get: endpoint('AI', 'List AI recommendations for an authorized store.', { secure: true }),
        },
        '/api/v1/ai/stores/{storeId}/recommendations/generate': {
            post: endpoint('AI', 'Generate recommendations through the configured AI provider.', { secure: true, status: 201 }),
        },
        '/api/v1/analytics/deals/{dealId}/views': {
            post: endpoint('Analytics', 'Record a deduplicated deal view.', { status: 201 }),
        },
        '/api/v1/analytics/merchant/dashboard': {
            get: endpoint('Analytics', 'Get analytics for the authenticated merchant.', { secure: true }),
        },
        '/api/v1/reports': {
            post: endpoint('Administration', 'Report a store, product, or deal.', { secure: true, status: 201 }),
        },
        '/api/v1/admin/reports': {
            get: endpoint('Administration', 'List and filter moderation reports.', { secure: true }),
        },
        '/api/v1/admin/moderation-actions': {
            get: endpoint('Administration', 'List moderation actions.', { secure: true }),
            post: endpoint('Administration', 'Suspend, restore, or remove a target.', { secure: true, status: 201 }),
        },
        '/api/v1/admin/audit-logs': {
            get: endpoint('Administration', 'List read-only audit logs.', { secure: true }),
        },
    },
    components: {
        securitySchemes: {
            AccessTokenCookie: {
                type: 'apiKey',
                in: 'cookie',
                name: 'accessToken',
            },
            BearerAuth: {
                type: 'http',
                scheme: 'bearer',
                bearerFormat: 'JWT',
            },
        },
    },
};
