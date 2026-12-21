/**
 * Strips HTML tags and decodes HTML entities into clean single-line plain text.
 * @param {string} value - Raw HTML or plain text
 * @returns {string} Plain text
 */
export const stripHtml = (value) => {
    if (!value) return "";
    const str = String(value);
    if (!/[<>]|&[a-z#0-9]+;/i.test(str)) return str.trim();
    if (typeof DOMParser !== "undefined") {
        const doc = new DOMParser().parseFromString(str, "text/html");
        return (doc.body.textContent || "").replace(/\s+/g, " ").trim();
    }
    return str.replace(/<[^>]*>/g, " ").replace(/&nbsp;/gi, " ").replace(/\s+/g, " ").trim();
};

/**
 * Truncates an HTML content by stripping HTML tags and limited by word count.
 * @param {string} html - Raw HTML or text to truncate
 * @param {number} limit - Word limit
 * @returns {string} Truncated text
 */
export const truncateWords = (html, limit = 25) => {
    if (!html) return "";
    const text = html.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").trim();
    const words = text.split(/\s+/).filter(Boolean);
    if (words.length <= limit) return text;
    return words.slice(0, limit).join(" ") + "...";
};
