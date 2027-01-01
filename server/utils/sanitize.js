const sanitizeHtml = require('sanitize-html');

// Allow TipTap rich-text formatting while stripping scripts, iframes, styles, and event handlers
const TIPTAP_SANITIZE_OPTIONS = {
    allowedTags: [
        'h1', 'h2', 'h3', 'h4',
        'p', 'br', 'hr', 'blockquote',
        'strong', 'b', 'em', 'i', 'u', 's', 'del',
        'code', 'pre', 'mark', 'sub', 'sup',
        'ul', 'ol', 'li',
        'a',
        'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td'
    ],
    allowedAttributes: {
        a: ['href', 'target', 'rel'],
        code: ['class'],
        ol: ['start'],
        th: ['colspan', 'rowspan'],
        td: ['colspan', 'rowspan']
    },
    allowedClasses: {
        code: [/^language-[a-z0-9-]+$/i]
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    disallowedTagsMode: 'discard',
    transformTags: {
        a: (_tagName, attribs) => ({
            tagName: 'a',
            attribs: {
                ...attribs,
                rel: 'noopener noreferrer nofollow'
            }
        })
    }
};

const sanitizeExperienceHtml = (html) => {
    return sanitizeHtml(html, TIPTAP_SANITIZE_OPTIONS).trim();
};

const hasVisibleText = (html) => {
    const plainText = sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} }).trim();
    return plainText.length > 0;
};

const makePlainPreview = (html = '', maxLength = 150) => {
    const plainText = sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} })
        .replace(/\s+/g, ' ')
        .trim();
    if (plainText.length <= maxLength) {
        return plainText;
    }
    return `${plainText.slice(0, maxLength).trimEnd()}…`;
};

module.exports = {
    sanitizeExperienceHtml,
    hasVisibleText,
    makePlainPreview
};
