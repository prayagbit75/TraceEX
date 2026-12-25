const { getSupabaseAdmin } = require('../config/supabase');
const { sendSuccess, sendError } = require('../utils/response');
const { hasPasswordProvider } = require('../utils/authHelpers');
const {
    fetchCompanyMap,
    formatOwnerExperience,
    enrichPublicExperiences
} = require('../utils/experiencePresenter');

exports.getProfileMe = async (req, res, next) => {
    try {
        const userId = req.user.id;
        const supabaseAdmin = getSupabaseAdmin();

        const [
            { data: profileRow, error: profileError },
            { count: experiencesCount, error: expCountError },
            { count: bookmarksCount, error: bmCountError }
        ] = await Promise.all([
            supabaseAdmin
                .from('profiles')
                .select('*')
                .eq('id', userId)
                .maybeSingle(),
            supabaseAdmin
                .from('experiences')
                .select('id', { count: 'exact', head: true })
                .eq('author_id', userId),
            supabaseAdmin
                .from('bookmarks')
                .select('experience_id', { count: 'exact', head: true })
                .eq('user_id', userId)
        ]);

        if (profileError) {
            return sendError(res, 400, profileError.message);
        }
        if (expCountError) {
            return sendError(res, 400, expCountError.message);
        }
        if (bmCountError) {
            return sendError(res, 400, bmCountError.message);
        }

        const profile = {
            ...(profileRow || {}),
            id: userId,
            email: req.user.email,
            full_name:
                profileRow?.full_name ||
                profileRow?.name ||
                req.user.user_metadata?.full_name ||
                req.user.user_metadata?.name ||
                null,
            avatar_url:
                profileRow?.avatar_url ||
                req.user.user_metadata?.avatar_url ||
                null,
            providers: Array.isArray(req.user.app_metadata?.providers)
                ? req.user.app_metadata.providers
                : [],
            has_password: hasPasswordProvider(req.user)
        };

        return sendSuccess(res, 200, 'Profile fetched successfully.', {
            profile,
            stats: {
                experiences_count: experiencesCount ?? 0,
                bookmarks_count: bookmarksCount ?? 0
            }
        });
    } catch (err) {
        return next(err);
    }
};

exports.getMyExperiences = async (req, res, next) => {
    try {
        const userId = req.user.id;
        const { page, limit } = req.validated.query;
        const from = (page - 1) * limit;
        const to = from + limit - 1;
        const supabaseAdmin = getSupabaseAdmin();

        const { data, error, count } = await supabaseAdmin
            .from('experiences')
            .select('*', { count: 'exact' })
            .eq('author_id', userId)
            .order('created_at', { ascending: false })
            .range(from, to);

        if (error) {
            return sendError(res, 400, error.message);
        }

        const rows = data || [];
        const companyIds = [...new Set(rows.map((r) => r.company_id).filter(Boolean))];
        const companyMap = await fetchCompanyMap(supabaseAdmin, companyIds);

        // Owner sees full details of their own posts, including anonymous ones
        const experiences = rows.map((row) =>
            formatOwnerExperience(row, companyMap.get(row.company_id) || null, req.user)
        );

        const total = count ?? 0;
        const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

        return sendSuccess(res, 200, 'Your experiences fetched successfully.', {
            experiences,
            pagination: {
                page,
                limit,
                total,
                totalPages,
                hasMore: page < totalPages
            }
        });
    } catch (err) {
        return next(err);
    }
};

exports.getMyBookmarks = async (req, res, next) => {
    try {
        const userId = req.user.id;
        const { page, limit } = req.validated.query;
        const from = (page - 1) * limit;
        const to = from + limit - 1;
        const supabaseAdmin = getSupabaseAdmin();

        const { data: bookmarkRows, error: bmError, count } = await supabaseAdmin
            .from('bookmarks')
            .select('experience_id, created_at', { count: 'exact' })
            .eq('user_id', userId)
            .order('created_at', { ascending: false })
            .range(from, to);

        if (bmError) {
            return sendError(res, 400, bmError.message);
        }

        const bookmarks = bookmarkRows || [];
        const total = count ?? 0;
        const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

        if (!bookmarks.length) {
            return sendSuccess(res, 200, 'Bookmarked experiences fetched successfully.', {
                experiences: [],
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages,
                    hasMore: false
                }
            });
        }

        const experienceIds = bookmarks.map((b) => b.experience_id);
        const bookmarkedAtMap = new Map(bookmarks.map((b) => [b.experience_id, b.created_at]));

        const { data: expRows, error: expError } = await supabaseAdmin
            .from('experiences')
            .select('*')
            .in('id', experienceIds);

        if (expError) {
            return sendError(res, 400, expError.message);
        }

        const expById = new Map((expRows || []).map((r) => [r.id, r]));
        const orderedRows = experienceIds.map((id) => expById.get(id)).filter(Boolean);

        // Pass req.user as viewer so own anonymous posts stay visible while others' stay redacted
        const enriched = await enrichPublicExperiences(supabaseAdmin, orderedRows, req.user);
        const experiences = enriched.map((exp) => ({
            ...exp,
            bookmarked_at: bookmarkedAtMap.get(exp.id) || null
        }));

        return sendSuccess(res, 200, 'Bookmarked experiences fetched successfully.', {
            experiences,
            pagination: {
                page,
                limit,
                total,
                totalPages,
                hasMore: page < totalPages
            }
        });
    } catch (err) {
        return next(err);
    }
};
