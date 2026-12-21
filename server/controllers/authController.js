const { createSupabaseClient, getSupabaseAdmin } = require('../config/supabase');
const { sendSuccess, sendError } = require('../utils/response');

const formatUser = (user) => ({
    id: user.id,
    email: user.email,
    full_name: user.user_metadata?.full_name || user.user_metadata?.name || null,
    avatar_url: user.user_metadata?.avatar_url || null,
    email_confirmed_at: user.email_confirmed_at || null,
    provider: user.app_metadata?.provider || 'email',
    created_at: user.created_at || null
});

const getClientBaseUrl = () => {
    const clientUrl = process.env.CLIENT_URL;
    if (!clientUrl) {
        return null;
    }
    return clientUrl.replace(/\/+$/, '');
};

exports.register = async (req, res, next) => {
    try {
        const { email } = req.body;
        const supabase = createSupabaseClient();

        const { error } = await supabase.auth.signInWithOtp({
            email,
            options: {
                shouldCreateUser: true
            }
        });

        if (error) {
            if (error.status === 429) {
                return sendError(res, 429, error.message);
            }
            return sendError(res, 400, error.message);
        }

        return sendSuccess(
            res,
            200,
            'If the email is valid, a 6-digit OTP has been sent.',
            { email }
        );
    } catch (err) {
        return next(err);
    }
};

exports.loginOtp = async (req, res, next) => {
    try {
        const { email } = req.body;
        const supabase = createSupabaseClient();

        const { error } = await supabase.auth.signInWithOtp({
            email,
            options: {
                shouldCreateUser: false
            }
        });

        if (error) {
            if (error.status === 429) {
                return sendError(res, 429, error.message);
            }
            // Avoid leaking whether an email is registered
            const isMissingUser =
                error.status === 422 ||
                /signups not allowed|user not found/i.test(error.message);
            if (!isMissingUser) {
                return sendError(res, 400, error.message);
            }
        }

        return sendSuccess(
            res,
            200,
            'If an account exists for this email, a 6-digit OTP has been sent.',
            { email }
        );
    } catch (err) {
        return next(err);
    }
};

exports.verifyOTP = async (req, res, next) => {
    try {
        const { email, otp } = req.body;
        const supabase = createSupabaseClient();

        const { data, error } = await supabase.auth.verifyOtp({
            email,
            token: otp,
            type: 'email'
        });

        if (error || !data?.user || !data?.session) {
            return sendError(res, 400, 'OTP verification failed. Check your code and try again.');
        }

        const formattedUser = formatUser(data.user);

        return sendSuccess(res, 200, 'OTP verified successfully.', {
            user: formattedUser,
            session: data.session,
            needsProfileCompletion: !formattedUser.full_name
        });
    } catch (err) {
        return next(err);
    }
};

exports.resendOTP = async (req, res, next) => {
    try {
        const { email } = req.body;
        const supabase = createSupabaseClient();

        const { error } = await supabase.auth.signInWithOtp({
            email,
            options: {
                shouldCreateUser: true
            }
        });

        if (error) {
            if (error.status === 429) {
                return sendError(res, 429, error.message);
            }
            return sendError(res, 400, error.message);
        }

        return sendSuccess(res, 200, 'OTP resent successfully.', { email });
    } catch (err) {
        return next(err);
    }
};

exports.completeProfile = async (req, res, next) => {
    try {
        const { full_name, password } = req.body;
        const supabaseAdmin = getSupabaseAdmin();

        // Update via Admin API because persistSession:false has no in-memory session for auth.updateUser()
        const { data, error } = await supabaseAdmin.auth.admin.updateUserById(req.user.id, {
            password,
            user_metadata: {
                ...req.user.user_metadata,
                full_name
            }
        });

        if (error || !data?.user) {
            return sendError(res, 400, error?.message || 'Could not complete profile.');
        }

        return sendSuccess(res, 200, 'Profile completed successfully.', {
            user: formatUser(data.user)
        });
    } catch (err) {
        return next(err);
    }
};

exports.login = async (req, res, next) => {
    try {
        const { email, password } = req.body;
        const supabase = createSupabaseClient();

        const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password
        });

        if (error || !data?.user || !data?.session) {
            return sendError(res, 401, 'Invalid email or password.');
        }

        return sendSuccess(res, 200, 'Login successful.', {
            user: formatUser(data.user),
            session: data.session
        });
    } catch (err) {
        return next(err);
    }
};

exports.forgotPassword = async (req, res, next) => {
    try {
        const { email } = req.body;
        const clientUrl = getClientBaseUrl();

        if (!clientUrl) {
            return sendError(res, 500, 'Server configuration error: missing CLIENT_URL');
        }

        const supabase = createSupabaseClient();
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
            redirectTo: `${clientUrl}/reset-password`
        });

        if (error && error.status === 429) {
            return sendError(res, 429, error.message);
        }

        if (error) {
            console.error('Forgot password error:', error.message);
        }

        // Always return generic success to avoid email enumeration
        return sendSuccess(
            res,
            200,
            'If an account exists for this email, a password reset link has been sent.',
            { email }
        );
    } catch (err) {
        return next(err);
    }
};

exports.resetPassword = async (req, res, next) => {
    try {
        const { password } = req.body;
        const supabaseAdmin = getSupabaseAdmin();

        const { data, error } = await supabaseAdmin.auth.admin.updateUserById(req.user.id, {
            password
        });

        if (error || !data?.user) {
            return sendError(res, 400, error?.message || 'Failed to reset password.');
        }

        return sendSuccess(res, 200, 'Password reset successfully.', {
            user: formatUser(data.user)
        });
    } catch (err) {
        return next(err);
    }
};

exports.changePassword = async (req, res, next) => {
    try {
        const { currentPassword, newPassword } = req.body;

        if (!req.user.email) {
            return sendError(res, 400, 'Cannot change password for an account without an email.');
        }

        const supabase = createSupabaseClient();
        const { error: verifyError } = await supabase.auth.signInWithPassword({
            email: req.user.email,
            password: currentPassword
        });

        if (verifyError) {
            return sendError(res, 400, 'Current password is incorrect.');
        }

        const supabaseAdmin = getSupabaseAdmin();
        const { data, error } = await supabaseAdmin.auth.admin.updateUserById(req.user.id, {
            password: newPassword
        });

        if (error || !data?.user) {
            return sendError(res, 400, error?.message || 'Failed to change password.');
        }

        return sendSuccess(res, 200, 'Password changed successfully.', {
            user: formatUser(data.user)
        });
    } catch (err) {
        return next(err);
    }
};

exports.logout = async (req, res, next) => {
    try {
        const scope = req.body?.scope || 'global';
        const supabaseAdmin = getSupabaseAdmin();

        const { error } = await supabaseAdmin.auth.admin.signOut(req.accessToken, scope);

        if (error && error.status !== 401 && error.status !== 404) {
            return sendError(res, 400, error.message);
        }

        return sendSuccess(res, 200, 'Logged out successfully.', { scope });
    } catch (err) {
        return next(err);
    }
};

exports.googleAuth = async (_req, res, next) => {
    try {
        const clientUrl = getClientBaseUrl();

        if (!clientUrl) {
            return sendError(res, 500, 'Server configuration error: missing CLIENT_URL');
        }

        const redirectTo = `${clientUrl}/auth/callback`;
        // Match frontend PKCE flow type; browser should initiate signInWithOAuth so code_verifier stays client-side
        const supabase = createSupabaseClient({ flowType: 'pkce' });

        const { data, error } = await supabase.auth.signInWithOAuth({
            provider: 'google',
            options: {
                redirectTo,
                skipBrowserRedirect: true
            }
        });

        if (error || !data?.url) {
            return sendError(res, 400, error?.message || 'Failed to initiate Google OAuth.');
        }

        return sendSuccess(res, 200, 'Google OAuth URL generated (PKCE).', {
            url: data.url,
            redirectTo,
            flowType: 'pkce',
            note: 'For browser logins, start Google OAuth from the frontend supabase.auth.signInWithOAuth() so the PKCE code_verifier is stored in the browser.'
        });
    } catch (err) {
        return next(err);
    }
};

exports.googleCallback = async (req, res, next) => {
    try {
        const { access_token, refresh_token } = req.body;
        const supabase = createSupabaseClient();

        const { data, error } = await supabase.auth.getUser(access_token);

        if (error || !data?.user) {
            return sendError(res, 401, 'Invalid or expired OAuth access token.');
        }

        return sendSuccess(res, 200, 'Google authentication verified.', {
            user: formatUser(data.user),
            session: {
                access_token,
                refresh_token: refresh_token || null
            }
        });
    } catch (err) {
        return next(err);
    }
};

exports.getMe = async (req, res, next) => {
    try {
        return sendSuccess(res, 200, 'Authenticated user fetched.', {
            user: formatUser(req.user)
        });
    } catch (err) {
        return next(err);
    }
};
