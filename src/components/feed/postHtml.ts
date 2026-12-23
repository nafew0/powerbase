import DOMPurify from 'dompurify';

// A post is written by a member and shown to everyone. Only the shape of the text and
// the address of a link come through. Not `class`: with the app's own classes a post
// could lay itself over the whole screen. Not `target` and `rel`: we decide those.
const SAFE = {
    ALLOWED_TAGS: [
        'p', 'br', 'b', 'i', 'em', 'strong', 'u', 's', 'strike',
        'ul', 'ol', 'li', 'blockquote', 'pre', 'code',
        'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
        'a', 'span', 'div',
    ],
    ALLOWED_ATTR: ['href'],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
};

/** A post's text, ready to show. Cleaned on every read, whatever is stored. */
export function cleanPostHtml(html: string): string {
    const box = new DOMParser().parseFromString(DOMPurify.sanitize(html, SAFE), 'text/html').body;
    box.querySelectorAll('a[href]').forEach(link => {
        let own = false;
        try { own = new URL(link.getAttribute('href')!, window.location.origin).origin === window.location.origin; } catch { link.removeAttribute('href'); }
        if (!own) { link.setAttribute('target', '_blank'); link.setAttribute('rel', 'noopener noreferrer nofollow'); }
    });
    return box.innerHTML
        // Regular spaces instead of &nbsp;, so the browser can break lines
        .replace(/&nbsp;/g, ' ')
        // Breaks after a dash come from the editor, not from the writer
        .replace(/([-–—])\s*<br\s*\/?>\s*/gi, '$1 ')
        .replace(/([-–—])\s*<\/p>\s*<p[^>]*>\s*/gi, '$1 ')
        // Word Joiner (U+2060) after dashes prevents a line break there
        .replace(/([–—])/g, '$1\u2060');
}
