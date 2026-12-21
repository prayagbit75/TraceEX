const { getSupabaseAdmin } = require('../config/supabase');
const { sendSuccess, sendError } = require('../utils/response');

exports.addBookmark = async (req, res, next) => {
    try {
        const { experienceId } = req.validated.params;
        const userId = req.user.id;
        const supabaseAdmin = getSupabaseAdmin();

        const { data: experience, error: expError } = await supabaseAdmin
            .from('experiences')
            .select('id')
            .eq('id', experienceId)
            .maybeSingle();

        if (expError) {
            return sendError(res, 400, expError.message);
        }
        if (!experience) {
            return sendError(res, 404, 'Experience not found.');
        }

        const { data: existing, error: lookupError } = await supabaseAdmin
            .from('bookmarks')
            .select('experience_id')
            .eq('user_id', userId)
            .eq('experience_id', experienceId)
            .maybeSingle();

        if (lookupError) {
            return sendError(res, 400, lookupError.message);
        }

        if (existing) {
            return sendSuccess(res, 200, 'Experience is already bookmarked.', {
                experience_id: experienceId,
                bookmarked: true,
                alreadyBookmarked: true
            });
        }

        const { error: insertError } = await supabaseAdmin
            .from('bookmarks')
            .insert({ user_id: userId, experience_id: experienceId });

        // Treat concurrent duplicate inserts as an idempotent success
        if (insertError && insertError.code !== '23505') {
            return sendError(res, 400, insertError.message);
        }

        const isRaceDuplicate = Boolean(insertError && insertError.code === '23505');

        return sendSuccess(
            res,
            isRaceDuplicate ? 200 : 201,
            isRaceDuplicate ? 'Experience is already bookmarked.' : 'Experience bookmarked.',
            {
                experience_id: experienceId,
                bookmarked: true,
                alreadyBookmarked: isRaceDuplicate
            }
        );
    } catch (err) {
        return next(err);
    }
};

exports.removeBookmark = async (req, res, next) => {
    try {
        const { experienceId } = req.validated.params;
        const userId = req.user.id;
        const supabaseAdmin = getSupabaseAdmin();

        const { error: deleteError } = await supabaseAdmin
            .from('bookmarks')
            .delete()
            .eq('user_id', userId)
            .eq('experience_id', experienceId);

        if (deleteError) {
            return sendError(res, 400, deleteError.message);
        }

        return sendSuccess(res, 200, 'Bookmark removed.', {
            experience_id: experienceId,
            bookmarked: false
        });
    } catch (err) {
        return next(err);
    }
};
