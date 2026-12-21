const { createSupabaseClient, getSupabaseAdmin } = require('../config/supabase');
const { sendSuccess, sendError } = require('../utils/response');
const { escapeLikePattern } = require('../utils/queryHelpers');

const normalizeCompanyName = (name) => name.trim().replace(/\s+/g, ' ');

const findCompanyByName = async (client, name) => {
    const { data, error } = await client
        .from('companies')
        .select('*')
        .ilike('name', escapeLikePattern(name))
        .limit(1)
        .maybeSingle();

    return { data, error };
};

exports.getCompanies = async (req, res, next) => {
    try {
        const { search, page, limit } = req.validated.query;
        const from = (page - 1) * limit;
        const to = from + limit - 1;

        const supabase = createSupabaseClient();
        let query = supabase
            .from('companies')
            .select('*', { count: 'exact' })
            .order('is_verified', { ascending: false })
            .order('name', { ascending: true });

        if (search) {
            query = query.ilike('name', `%${escapeLikePattern(search)}%`);
        }

        const { data, error, count } = await query.range(from, to);

        if (error) {
            return sendError(res, 400, error.message);
        }

        const total = count ?? 0;
        const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

        return sendSuccess(res, 200, 'Companies fetched successfully.', {
            companies: data || [],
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

exports.createCompany = async (req, res, next) => {
    try {
        const name = normalizeCompanyName(req.body.name);
        const supabaseAdmin = getSupabaseAdmin();

        const { data: existing, error: lookupError } = await findCompanyByName(supabaseAdmin, name);

        if (lookupError) {
            return sendError(res, 400, lookupError.message);
        }

        if (existing) {
            return sendError(res, 409, 'Company already exists.', {
                company: existing,
                duplicate: true
            });
        }

        const { data: created, error: insertError } = await supabaseAdmin
            .from('companies')
            .insert({ name, is_verified: false })
            .select('*')
            .single();

        if (insertError) {
            // Handle concurrent insert hitting a case-insensitive unique constraint
            if (insertError.code === '23505') {
                const { data: raced } = await findCompanyByName(supabaseAdmin, name);
                if (raced) {
                    return sendError(res, 409, 'Company already exists.', {
                        company: raced,
                        duplicate: true
                    });
                }
            }
            return sendError(res, 400, insertError.message);
        }

        return sendSuccess(res, 201, 'Company created successfully.', {
            company: created
        });
    } catch (err) {
        return next(err);
    }
};
