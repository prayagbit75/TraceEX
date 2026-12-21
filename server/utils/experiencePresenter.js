const { getSupabaseAdmin } = require('../config/supabase');

const fetchCompanyMap = async (client, companyIds) => {
    const map = new Map();
    if (!companyIds.length) return map;

    const { data, error } = await client
        .from('companies')
        .select('id, name, is_verified')
        .in('id', companyIds);

    if (error || !data) return map;

    for (const company of data) {
        map.set(company.id, company);
    }
    return map;
};

// Only fetch profile display names for NON-anonymous authors; never query or return email
const fetchAuthorNameMap = async (authorIds) => {
    const map = new Map();
    if (!authorIds.length) return map;

    const supabaseAdmin = getSupabaseAdmin();
    const { data, error } = await supabaseAdmin
        .from('profiles')
        .select('*')
        .in('id', authorIds);

    if (error || !data) return map;

    for (const profile of data) {
        map.set(profile.id, profile.full_name || profile.name || 'Student');
    }
    return map;
};

const formatPublicExperience = (row, companyMap, authorNameMap) => {
    // Strip sensitive/identity fields unconditionally before building response
    const { author_id, email, profiles, ...publicFields } = row;
    const company = companyMap.get(row.company_id) || null;

    if (row.is_anonymous) {
        return {
            ...publicFields,
            company,
            author: 'Anonymous'
        };
    }

    return {
        ...publicFields,
        company,
        author_id,
        author: authorNameMap.get(author_id) || 'Student'
    };
};

const formatOwnerExperience = (row, company, user) => {
    const { email, profiles, ...fields } = row;
    const author =
        user.user_metadata?.full_name ||
        user.user_metadata?.name ||
        'Student';

    return {
        ...fields,
        company: company || null,
        author
    };
};

const enrichPublicExperiences = async (client, rows, viewerUser = null) => {
    if (!rows.length) return [];

    const companyIds = [...new Set(rows.map((r) => r.company_id).filter(Boolean))];
    const publicAuthorIds = [
        ...new Set(
            rows
                .filter((r) => !r.is_anonymous && r.author_id && r.author_id !== viewerUser?.id)
                .map((r) => r.author_id)
        )
    ];

    const [companyMap, authorNameMap] = await Promise.all([
        fetchCompanyMap(client, companyIds),
        fetchAuthorNameMap(publicAuthorIds)
    ]);

    return rows.map((row) => {
        if (viewerUser && row.author_id === viewerUser.id) {
            return formatOwnerExperience(row, companyMap.get(row.company_id) || null, viewerUser);
        }
        return formatPublicExperience(row, companyMap, authorNameMap);
    });
};

module.exports = {
    fetchCompanyMap,
    formatPublicExperience,
    formatOwnerExperience,
    enrichPublicExperiences
};
