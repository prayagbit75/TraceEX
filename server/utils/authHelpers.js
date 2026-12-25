const hasPasswordProvider = (user) => {
    const providers = Array.isArray(user?.app_metadata?.providers)
        ? user.app_metadata.providers
        : [];

    if (providers.includes('email')) {
        return true;
    }
    if (providers.length > 0) {
        return false;
    }
    return user?.app_metadata?.provider === 'email';
};

module.exports = {
    hasPasswordProvider
};
