const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Escape Postgres LIKE/ILIKE wildcard characters so user input is treated literally
const escapeLikePattern = (value) => value.replace(/[\\%_]/g, '\\$&');

const isUuid = (value) => typeof value === 'string' && UUID_REGEX.test(value);

module.exports = {
    escapeLikePattern,
    isUuid
};
