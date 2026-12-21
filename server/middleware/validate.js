const { sendError } = require('../utils/response');

const validate = (schema, source = 'body') => {
    return (req, res, next) => {
        const input = req[source];
        const result = schema.safeParse(input);

        if (!result.success) {
            const errors = result.error.issues.map((issue) => ({
                field: issue.path.join('.') || source,
                message: issue.message
            }));

            return sendError(res, 400, errors[0]?.message || 'Validation failed', { errors });
        }

        req.validated = req.validated || {};
        req.validated[source] = result.data;

        if (source === 'body') {
            req.body = result.data;
        }
        return next();
    };
};

module.exports = validate;
