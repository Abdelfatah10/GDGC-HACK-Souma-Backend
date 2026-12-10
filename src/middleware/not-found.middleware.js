import { AppError } from '../utils/AppError.js';

export const notFound = (req, res, next) => {
    next(new AppError(
        'Route not found.',
        404,
        'ROUTE_NOT_FOUND',
        [{ field: 'route', message: `Cannot ${req.method} ${req.path}` }],
    ));
};
