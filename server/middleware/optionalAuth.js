const { createSupabaseClient } = require('../config/supabase');

// Optional auth: attaches req.user if a valid Bearer token is present, otherwise leaves req.user = null
const optionalAuth = async (req, _res, next) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            req.user = null;
            return next();
        }

        const token = authHeader.slice(7).trim();
        if (!token) {
            req.user = null;
            return next();
        }

        const supabase = createSupabaseClient();
        const { data, error } = await supabase.auth.getUser(token);

        if (error || !data?.user) {
            req.user = null;
            return next();
        }

        req.user = data.user;
        req.accessToken = token;
        return next();
    } catch {
        req.user = null;
        return next();
    }
};

module.exports = optionalAuth;
