import swaggerUi from 'swagger-ui-express';
import { openApiDocument } from '../config/openapi.js';
import authRoutes from './auth/auth.routes.js';
import userRoutes from './users/user.routes.js';
import locationRoutes from './locations/location.routes.js';
import merchantRoutes from './merchants/merchant.routes.js';
import catalogRoutes from './catalog/catalog.routes.js';
import inventoryRoutes from './inventory/inventory.routes.js';
import dealsRoutes from './deals/deals.routes.js';
import shoppingRoutes from './shopping/shopping.routes.js';
import financeRoutes from './finance/finance.routes.js';
import deliveryRoutes from './delivery/delivery.routes.js';
import billingRoutes from './billing/billing.routes.js';
import engagementRoutes from './engagement/engagement.routes.js';
import chatRoutes from './chat/chat.routes.js';
import aiRoutes from './ai/ai.routes.js';
import analyticsRoutes from './analytics/analytics.routes.js';
import administrationRoutes from './administration/admin.routes.js';
import reportRoutes from './administration/reports.routes.js';

const setupRoutes = (app) => {
    app.get('/api/v1/health', (req, res) => {
        res.status(200).json({
            success: true,
            message: 'API is healthy.',
            data: {
                status: 'ok',
                timestamp: new Date().toISOString(),
            },
            meta: {
                requestId: req.id,
            },
        });
    });

    app.get('/api/openapi.json', (req, res) => {
        res.json(openApiDocument);
    });

    app.use('/api/v1/auth', authRoutes);
    app.use('/api/v1/users', userRoutes);
    app.use('/api/v1/locations', locationRoutes);
    app.use('/api/v1/merchants', merchantRoutes);
    app.use('/api/v1/catalog', catalogRoutes);
    app.use('/api/v1/inventory', inventoryRoutes);
    app.use('/api/v1/deals', dealsRoutes);
    app.use('/api/v1/shopping', shoppingRoutes);
    app.use('/api/v1/finance', financeRoutes);
    app.use('/api/v1/delivery', deliveryRoutes);
    app.use('/api/v1/billing', billingRoutes);
    app.use('/api/v1/engagement', engagementRoutes);
    app.use('/api/v1/chat', chatRoutes);
    app.use('/api/v1/ai', aiRoutes);
    app.use('/api/v1/analytics', analyticsRoutes);
    app.use('/api/v1/admin', administrationRoutes);
    app.use('/api/v1/reports', reportRoutes);

    app.use(
        '/api/docs',
        swaggerUi.serve,
        swaggerUi.setup(openApiDocument, { explorer: true }),
    );
};

export default setupRoutes;
