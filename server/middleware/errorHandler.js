const { sendError } = require('../utils/response');

const notFoundHandler = (req, res) => {
    return sendError(res, 404, `Route not found: ${req.method} ${req.originalUrl}`);
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, _req, res, _next) => {
    // Handle malformed JSON bodies from express.json()
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
        return sendError(res, 400, 'Invalid JSON payload');
    }

    const statusCode = err.statusCode || err.status || 500;
    const isOperational = Boolean(err.isOperational);

    if (statusCode >= 500) {
        console.error('Server error:', err);
    }

    const message =
        isOperational || statusCode < 500
            ? err.message
            : 'Internal server error';

    return sendError(res, statusCode, message, isOperational ? err.data : null);
};

module.exports = {
    notFoundHandler,
    errorHandler
};
