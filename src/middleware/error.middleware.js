import { logger } from '../utils/logger.js';
import { AppError } from '../utils/AppError.js';

export const errorHandler = (err, req, res, next) => {
    if (res.headersSent) {
        return next(err);
    }

    const isOperational = err instanceof AppError;
    const statusCode = isOperational ? err.statusCode : 500;
    const code = isOperational ? err.code : 'INTERNAL_SERVER_ERROR';
    const message = isOperational ? err.message : 'Internal server error.';

    const context = {
        requestId: req.id,
        statusCode,
        code,
        errorName: err?.name || 'Error',
    };

    if (statusCode >= 500) {
        logger.error('Request failed', context);
    } else {
        logger.warn('Request rejected', context);
    }

    res.status(statusCode).json({
        success: false,
        message,
        code,
        errors: isOperational ? err.errors : [],
        requestId: req.id,
    });
};
