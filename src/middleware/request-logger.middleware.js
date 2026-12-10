import { logger } from '../utils/logger.js';

export const requestLogger = (req, res, next) => {
    const startedAt = Date.now();

    res.once('finish', () => {
        logger.info('HTTP request completed', {
            requestId: req.id,
            method: req.method,
            path: req.path,
            statusCode: res.statusCode,
            durationMs: Date.now() - startedAt,
        });
    });

    next();
};
