const { rateLimit } = require('express-rate-limit');
const { sendError } = require('../utils/response');

const createLimiter = ({ windowMs, max, message }) =>
    rateLimit({
        windowMs,
        limit: max,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        handler: (_req, res) => sendError(res, 429, message)
    });

// General rate limit for all auth routes
const authLimiter = createLimiter({
    windowMs: 15 * 60 * 1000,
    max: 60,
    message: 'Too many authentication requests. Please try again later.'
});

// Strict rate limit for OTP send, verify, resend, and forgot-password routes
const otpLimiter = createLimiter({
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: 'Too many OTP or recovery requests. Please wait 15 minutes and try again.'
});

module.exports = {
    authLimiter,
    otpLimiter
};
