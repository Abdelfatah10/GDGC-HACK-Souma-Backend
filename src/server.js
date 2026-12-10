import { once } from 'node:events';
import app from './app.js';
import { ENV } from './config/env.js';
import { connectToDatabase, disconnectFromDatabase } from './config/prisma.js';
import { createDefaultAdmin } from './services/default-admin.service.js';
import { logger } from './utils/logger.js';

let server;
let shuttingDown = false;

const shutdown = async (signal, exitCode = 0) => {
    if (shuttingDown) {
        return;
    }
    shuttingDown = true;
    logger.info('Server shutdown started', { signal });

    try {
        if (server) {
            await new Promise((resolve, reject) => {
                server.close((error) => (error ? reject(error) : resolve()));
            });
        }
        await disconnectFromDatabase();
        process.exitCode = exitCode;
    } catch (error) {
        logger.error('Server shutdown failed', {
            signal,
            errorName: error?.name || 'Error',
        });
        process.exitCode = 1;
    }
};

const handleFatalError = (error, origin) => {
    logger.error('Fatal process error', {
        origin,
        errorName: error?.name || 'Error',
    });
    void shutdown(origin, 1);
};

const startServer = async () => {
    try {
        await connectToDatabase();
        const adminSetup = await createDefaultAdmin();
        if (adminSetup.status !== 'not_configured') {
            logger.info('Default admin bootstrap completed', adminSetup);
        }
        server = app.listen(ENV.PORT);
        await once(server, 'listening');

        logger.info('HTTP server listening', {
            port: ENV.PORT,
            environment: ENV.NODE_ENV,
        });

        process.once('SIGINT', () => void shutdown('SIGINT'));
        process.once('SIGTERM', () => void shutdown('SIGTERM'));
        process.once('uncaughtException', (error) => handleFatalError(error, 'uncaughtException'));
        process.once('unhandledRejection', (error) => handleFatalError(error, 'unhandledRejection'));
    } catch (error) {
        logger.error('Server startup failed', {
            errorName: error?.name || 'Error',
            errorCode: error?.code,
        });
        try {
            await disconnectFromDatabase();
        } catch (disconnectError) {
            logger.error('Database disconnect after startup failure failed', {
                errorName: disconnectError?.name || 'Error',
            });
        }
        process.exitCode = 1;
    }
};

void startServer();
