import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import compression from 'compression';
import { ENV } from './config/env.js';
import { Errors } from './errors/errors.js';
import { errorHandler } from './middleware/error.middleware.js';
import { GlobalLimiter } from './middleware/limiter.middleware.js';
import { maintenanceMode } from './middleware/maintenance.middleware.js';
import { notFound } from './middleware/not-found.middleware.js';
import { requestContext } from './middleware/request-context.middleware.js';
import { requestLogger } from './middleware/request-logger.middleware.js';
import setupRoutes from './modules/index.js';

const app = express();
const apiSecurityHeaders = helmet();
const docsSecurityHeaders = helmet({ contentSecurityPolicy: false });
const allowedOrigins = new Set([
    ...(ENV.FRONTEND_URL ? [new URL(ENV.FRONTEND_URL).origin] : []),
    ...ENV.CORS_ORIGINS,
]);

app.disable('x-powered-by');
app.use(requestContext);
app.use((req, res, next) => {
    const securityHeaders = req.path === '/api/docs' || req.path.startsWith('/api/docs/')
        ? docsSecurityHeaders
        : apiSecurityHeaders;
    securityHeaders(req, res, next);
});
app.use(compression());
app.use(cors({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.has(origin)) {
            return callback(null, true);
        }
        callback(Errors.CORS_ERROR());
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
    exposedHeaders: ['X-Request-Id'],
    maxAge: 600,
}));
app.use(express.json({
    limit: '1mb',
    verify: (req, res, buffer) => {
        if (req.originalUrl.startsWith('/api/v1/delivery/webhooks/')) {
            req.rawBody = Buffer.from(buffer);
        }
    },
}));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use(cookieParser());
app.use(requestLogger);
app.use(GlobalLimiter);
app.use(maintenanceMode);

setupRoutes(app);

app.use(notFound);
app.use(errorHandler);

export default app;
