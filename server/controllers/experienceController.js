const { createSupabaseClient, getSupabaseAdmin } = require('../config/supabase');
const { sendSuccess, sendError } = require('../utils/response');
const { escapeLikePattern, isUuid } = require('../utils/queryHelpers');
const { sanitizeExperienceHtml, hasVisibleText, makePlainPreview } = require('../utils/sanitize');
const { formatOwnerExperience, enrichPublicExperiences } = require('../utils/experiencePresenter');

const toLoggedOutPreview = (item) => ({
    id: item.id,
    company_id: item.company_id,
    company: item.company || null,
    role: item.role,
    year: item.year,
    type: item.type,
    result: item.result,
    author: item.author || 'Anonymous',
    created_at: item.created_at,
    preview: makePlainPreview(item.content, 150)
});

const findCompanyById = async (client, companyId) => {
    const { data, error } = await client
        .from('companies')
        .select('id, name, is_verified')
        .eq('id', companyId)
        .maybeSingle();

    return { data, error };
};

exports.getExperiences = async (req, res, next) => {
    try {
        const { company, company_id, year, type, role, result, page, limit } = req.validated.query;
        const from = (page - 1) * limit;
        const to = from + limit - 1;

        const supabase = createSupabaseClient();
        let query = supabase
            .from('experiences')
            .select('*', { count: 'exact' })
            .order('created_at', { ascending: false });

        const companyFilter = company_id || company;
        if (companyFilter) {
            if (isUuid(companyFilter)) {
                query = query.eq('company_id', companyFilter);
            } else {
                const { data: matchedCompanies, error: companyLookupError } = await supabase
                    .from('companies')
                    .select('id')
                    .ilike('name', `%${escapeLikePattern(companyFilter)}%`);

                if (companyLookupError) {
                    return sendError(res, 400, companyLookupError.message);
                }

                const matchedIds = (matchedCompanies || []).map((c) => c.id);
                if (!matchedIds.length) {
                    return sendSuccess(res, 200, 'Experiences fetched successfully.', {
                        experiences: [],
                        pagination: {
                            page,
                            limit,
                            total: 0,
                            totalPages: 0,
                            hasMore: false
                        }
                    });
                }

                query = query.in('company_id', matchedIds);
            }
        }

        if (year !== undefined) {
            query = query.eq('year', year);
        }
        if (type) {
            query = query.eq('type', type);
        }
        if (role) {
            query = query.ilike('role', `%${escapeLikePattern(role)}%`);
        }
        if (result) {
            query = query.eq('result', result);
        }

        const { data, error, count } = await query.range(from, to);

        if (error) {
            return sendError(res, 400, error.message);
        }

        const rows = data || [];
        const enriched = await enrichPublicExperiences(supabase, rows, req.user || null);
        // Login wall enforced server-side: logged-out callers never receive full content or author_id
        const experiences = req.user ? enriched : enriched.map(toLoggedOutPreview);
        const total = count ?? 0;
        const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

        return sendSuccess(res, 200, 'Experiences fetched successfully.', {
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

exports.getExperienceById = async (req, res, next) => {
    try {
        const { id } = req.validated.params;
        const supabase = createSupabaseClient();

        const { data, error } = await supabase
            .from('experiences')
            .select('*')
            .eq('id', id)
            .maybeSingle();

        if (error) {
            return sendError(res, 400, error.message);
        }

        if (!data) {
            return sendError(res, 404, 'Experience not found.');
        }

        const [experience] = await enrichPublicExperiences(supabase, [data], req.user);

        return sendSuccess(res, 200, 'Experience fetched successfully.', {
            experience
        });
    } catch (err) {
        return next(err);
    }
};

exports.createExperience = async (req, res, next) => {
    try {
        const { company_id, role, year, type, result, content } = req.body;

        const sanitizedContent = sanitizeExperienceHtml(content);
        if (!hasVisibleText(sanitizedContent)) {
            return sendError(res, 400, 'Content cannot be empty after removing disallowed HTML.');
        }

        const supabaseAdmin = getSupabaseAdmin();
        const { data: company, error: companyError } = await findCompanyById(supabaseAdmin, company_id);

        if (companyError) {
            return sendError(res, 400, companyError.message);
        }
        if (!company) {
            return sendError(res, 404, 'Company not found.');
        }

        const { data: created, error: insertError } = await supabaseAdmin
            .from('experiences')
            .insert({
                company_id,
                author_id: req.user.id,
                role,
                year,
                type,
                result,
                content: sanitizedContent,
                is_anonymous: false
            })
            .select('*')
            .single();

        if (insertError) {
            return sendError(res, 400, insertError.message);
        }

        return sendSuccess(res, 201, 'Experience created successfully.', {
            experience: formatOwnerExperience(created, company, req.user)
        });
    } catch (err) {
        return next(err);
    }
};

exports.updateExperience = async (req, res, next) => {
    try {
        const { id } = req.validated.params;
        const supabaseAdmin = getSupabaseAdmin();

        const { data: existing, error: lookupError } = await supabaseAdmin
            .from('experiences')
            .select('*')
            .eq('id', id)
            .maybeSingle();

        if (lookupError) {
            return sendError(res, 400, lookupError.message);
        }
        if (!existing) {
            return sendError(res, 404, 'Experience not found.');
        }
        if (existing.author_id !== req.user.id) {
            return sendError(res, 403, 'You are not authorized to update this experience.');
        }

        const updates = {};
        const allowedFields = ['company_id', 'role', 'year', 'type', 'result'];
        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                updates[field] = req.body[field];
            }
        }

        if (req.body.content !== undefined) {
            const sanitizedContent = sanitizeExperienceHtml(req.body.content);
            if (!hasVisibleText(sanitizedContent)) {
                return sendError(res, 400, 'Content cannot be empty after removing disallowed HTML.');
            }
            updates.content = sanitizedContent;
        }

        let company = null;
        if (updates.company_id) {
            const { data: foundCompany, error: companyError } = await findCompanyById(
                supabaseAdmin,
                updates.company_id
            );
            if (companyError) {
                return sendError(res, 400, companyError.message);
            }
            if (!foundCompany) {
                return sendError(res, 404, 'Company not found.');
            }
            company = foundCompany;
        } else {
            const { data: existingCompany } = await findCompanyById(supabaseAdmin, existing.company_id);
            company = existingCompany;
        }

        const { data: updated, error: updateError } = await supabaseAdmin
            .from('experiences')
            .update(updates)
            .eq('id', id)
            .eq('author_id', req.user.id)
            .select('*')
            .single();

        if (updateError) {
            return sendError(res, 400, updateError.message);
        }

        return sendSuccess(res, 200, 'Experience updated successfully.', {
            experience: formatOwnerExperience(updated, company, req.user)
        });
    } catch (err) {
        return next(err);
    }
};

exports.deleteExperience = async (req, res, next) => {
    try {
        const { id } = req.validated.params;
        const supabaseAdmin = getSupabaseAdmin();

        const { data: existing, error: lookupError } = await supabaseAdmin
            .from('experiences')
            .select('id, author_id')
            .eq('id', id)
            .maybeSingle();

        if (lookupError) {
            return sendError(res, 400, lookupError.message);
        }
        if (!existing) {
            return sendError(res, 404, 'Experience not found.');
        }
        if (existing.author_id !== req.user.id) {
            return sendError(res, 403, 'You are not authorized to delete this experience.');
        }

        const { error: deleteError } = await supabaseAdmin
            .from('experiences')
            .delete()
            .eq('id', id)
            .eq('author_id', req.user.id);

        if (deleteError) {
            return sendError(res, 400, deleteError.message);
        }

        return sendSuccess(res, 200, 'Experience deleted successfully.', { id });
    } catch (err) {
        return next(err);
    }
};
