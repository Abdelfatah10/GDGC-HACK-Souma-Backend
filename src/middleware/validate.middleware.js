import { Errors } from '../errors/errors.js';

const validate = (schema, source = 'body') => {
    if (!['body', 'params', 'query'].includes(source)) {
        throw new TypeError(`Unsupported validation source: ${source}`);
    }

    return (req, res, next) => {
        const result = schema.safeParse(req[source]);
        if (!result.success) {
            const validationErrors = result.error.issues.map((issue) => ({
                field: issue.path.join('.'),
                message: issue.message,
            }));
            return next(Errors.VALIDATION_ERROR('Validation failed', validationErrors));
        }

        req.validated = {
            ...req.validated,
            [source]: result.data,
        };
        next();
    };
};

export default validate;
