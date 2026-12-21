const { createSupabaseClient } = require('../config/supabase');
const { sendError } = require('../utils/response');

const verifyToken = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return sendError(res, 401, 'Authentication required. Please provide a Bearer token.');
        }

        const token = authHeader.slice(7).trim();

        if (!token) {
            return sendError(res, 401, 'Authentication required. Access token is missing.');
        }

        const supabase = createSupabaseClient();
        const { data, error } = await supabase.auth.getUser(token);

        if (error || !data?.user) {
            return sendError(res, 401, 'Invalid or expired token.');
        }

        req.user = data.user;
        req.accessToken = token;
        return next();
    } catch (err) {
        return next(err);
    }
};

module.exports = verifyToken;
