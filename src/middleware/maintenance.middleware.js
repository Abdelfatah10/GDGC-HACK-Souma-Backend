import { ENV } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

export const maintenanceMode = (req, res, next) => {
    if (ENV.MAINTENANCE_MODE) {
        return next(new AppError(
            'The service is temporarily unavailable for maintenance.',
            503,
            'MAINTENANCE_MODE',
        ));
    }

    next();
};
