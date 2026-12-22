import { useMemo, type MouseEvent } from 'react';
import DOMPurify from 'dompurify';
import { useNavigate } from 'react-router-dom';

const OPTIONS = {
    ALLOWED_TAGS: ['p', 'br', 'h2', 'h3', 'ul', 'ol', 'li', 'strong', 'em', 'blockquote', 'a'],
    ALLOWED_ATTR: ['href'],
    ALLOW_DATA_ATTR: false,
};
export interface Heading { id: string; text: string }

/** Applicants have the Library and "How PowerBase works" under /join. Other pages wait. */
function applicantLink(href: string): string | null {
    return /^\/(library|how-it-works)(\/|$)/.test(href) ? `/join${href}` : null;
}

/** The text ready to show: cleaned again whatever is stored, headings with an anchor. */
export function prepareGuide(html: string, waiting = false): { html: string; headings: Heading[] } {
    const box = new DOMParser().parseFromString(DOMPurify.sanitize(html, OPTIONS), 'text/html').body;
    const headings = [...box.querySelectorAll('h2')].map((heading, index) => {
        heading.id = `part-${index + 1}`;
        heading.className = 'scroll-mt-24';
        return { id: heading.id, text: heading.textContent ?? '' };
    });
    box.querySelectorAll('a').forEach(link => {
        const href = link.getAttribute('href') ?? '';
        if (href.startsWith('/')) {
            const to = waiting ? applicantLink(href) : href;
            if (to) link.setAttribute('href', to); else link.replaceWith(...link.childNodes);
        } else { link.target = '_blank'; link.rel = 'noopener noreferrer'; }
    });
    return { html: box.innerHTML, headings };
}

export function GuideBody({ html }: { html: string }) {
    const navigate = useNavigate();
    // Links to our own pages open without a reload.
    function open(event: MouseEvent) {
        const href = (event.target as Element).closest('a')?.getAttribute('href');
        if (!href?.startsWith('/') || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
        event.preventDefault();
        navigate(href);
    }
    return <div className="rich-content text-base text-pb-text" onClick={open} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** One text without the page around it, for the editor's preview and earlier versions. */
export function GuidePreview({ html }: { html: string }) {
    const ready = useMemo(() => prepareGuide(html), [html]);
    return <GuideBody html={ready.html} />;
}
