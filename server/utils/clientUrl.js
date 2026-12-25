const getAllowedOrigins = () => {
    const raw = process.env.CLIENT_URL || '';
    return raw
        .split(',')
        .map((origin) => origin.trim().replace(/\/+$/, ''))
        .filter(Boolean);
};

const getPrimaryClientUrl = () => {
    const origins = getAllowedOrigins();
    return origins[0] || null;
};

module.exports = {
    getAllowedOrigins,
    getPrimaryClientUrl
};
