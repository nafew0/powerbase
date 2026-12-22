import { useMemo } from 'react';
import DOMPurify from 'dompurify';

const OPTIONS = {
    ALLOWED_TAGS: ['p', 'br', 'b', 'i', 'em', 'strong', 'u', 's', 'strike', 'ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'h1', 'h2', 'h3', 'a', 'span', 'div', 'img'],
    ALLOWED_ATTR: ['href', 'src', 'alt'],
    ALLOW_DATA_ATTR: false,
};

/** A lesson's written part. Cleaned again on every read, whatever is stored. */
export default function LessonNotes({ html }: { html: string }) {
    const clean = useMemo(() => {
        const box = document.createElement('div');
        box.innerHTML = DOMPurify.sanitize(html, OPTIONS);
        box.querySelectorAll('a').forEach(link => { link.target = '_blank'; link.rel = 'noopener noreferrer'; });
        box.querySelectorAll('img').forEach(image => { image.loading = 'lazy'; });
        return box.innerHTML;
    }, [html]);
    return <div className="rich-content text-base text-pb-text" dangerouslySetInnerHTML={{ __html: clean }} />;
}
