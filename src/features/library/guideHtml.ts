// The text of a guide: a short list of tags and nothing else. The database
// refuses anything outside this list (guide_body_ok in the P9 migration), so the
// editor writes exactly this, whatever was typed or pasted.

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\u00a0/g, ' ');
const SKIP = new Set(['SCRIPT', 'STYLE', 'META', 'LINK', 'TITLE', 'TEMPLATE', 'IFRAME', 'OBJECT', 'SVG', 'IMG']);
const BLOCKS = 'p, div, h1, h2, h3, h4, h5, h6, ul, ol, blockquote, section, article, header, footer, main, table, tr, td, th, pre, hr';

/** An address a guide may link to: a page here, or https. Null when it is neither. */
export function guideLink(raw: string): string | null {
    let href = raw.trim();
    if (/^\/(?!\/)/.test(href)) return /^\/([a-z0-9][^"<>\s]*)?$/.test(href) ? href : null;
    if (/^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+([/?#]|$)/i.test(href)) href = `https://${href}`;
    href = href.replace(/^http:\/\//i, 'https://');
    try {
        const url = new URL(href);
        return url.protocol === 'https:' && url.hostname.includes('.') && !/["<>\s]/.test(url.href) ? url.href : null;
    } catch { return null; }
}

function inline(node: Node): string {
    if (node.nodeType === Node.TEXT_NODE) return escape((node.textContent ?? '').replace(/[ \t\r\n]+/g, ' '));
    if (!(node instanceof Element) || SKIP.has(node.tagName.toUpperCase())) return '';
    if (node.tagName === 'BR') return '<br>';
    const inside = [...node.childNodes].map(inline).join('');
    if (!inside.trim()) return inside;
    if (node.tagName === 'A') {
        const href = guideLink(node.getAttribute('href') ?? '');
        return href ? `<a href="${href.replace(/&(?!amp;)/g, '&amp;')}">${inside}</a>` : inside;
    }
    // Word processors mark bold and italic with styles.
    const style = (node as HTMLElement).style;
    const weight = style?.fontWeight ?? '';
    const bold = ['B', 'STRONG'].includes(node.tagName) ? !['normal', '400'].includes(weight) : weight === 'bold' || Number(weight) >= 600;
    const italic = ['I', 'EM'].includes(node.tagName) || style?.fontStyle === 'italic';
    return `${bold ? '<strong>' : ''}${italic ? '<em>' : ''}${inside}${italic ? '</em>' : ''}${bold ? '</strong>' : ''}`;
}

const trim = (html: string) => html.replace(/^(\s|<br>)+|(\s|<br>)+$/g, '');
const wrap = (tag: string, html: string) => trim(html) ? [`<${tag}>${trim(html)}</${tag}>`] : [];

function list(node: Element): string {
    const items: string[] = [];
    for (const child of node.children) {
        if (child.tagName === 'UL' || child.tagName === 'OL') {
            // Browsers sometimes put a nested list beside its item, not inside it.
            const inner = list(child);
            if (inner) items.push(items.length ? items.pop()!.replace(/<\/li>$/, `${inner}</li>`) : `<li>${inner}</li>`);
            continue;
        }
        const nested = [...child.childNodes].filter(n => n instanceof Element && /^(UL|OL)$/.test(n.tagName)) as Element[];
        const text = trim([...child.childNodes].filter(n => !nested.includes(n as Element)).map(inline).join(''));
        const inner = nested.map(list).join('');
        if (text || inner) items.push(`<li>${text}${inner}</li>`);
    }
    const tag = node.tagName.toLowerCase();
    return items.length ? `<${tag}>${items.join('')}</${tag}>` : '';
}

function blocks(parent: Node): string[] {
    const out: string[] = [];
    let run = '';
    const flush = () => { out.push(...wrap('p', run)); run = ''; };
    for (const node of parent.childNodes) {
        const tag = node instanceof Element ? node.tagName.toUpperCase() : '';
        if (SKIP.has(tag)) continue;
        if (!tag || !(node as Element).matches(BLOCKS)) {
            // Pasted pages can hide paragraphs inside a span or a bold tag.
            if (tag && (node as Element).querySelector(BLOCKS)) { flush(); out.push(...blocks(node)); } else run += inline(node);
            continue;
        }
        flush();
        if (tag === 'UL' || tag === 'OL') { const made = list(node as Element); if (made) out.push(made); }
        else if (tag === 'H1' || tag === 'H2') out.push(...wrap('h2', inlineOnly(node)));
        else if (/^H[3-6]$/.test(tag)) out.push(...wrap('h3', inlineOnly(node)));
        else if (tag === 'BLOCKQUOTE') out.push(...wrap('blockquote', blocks(node).map(b => b.replace(/<\/?(p|h2|h3|ul|ol|li|blockquote)>/g, '')).join('<br>')));
        else if ((node as Element).querySelector(BLOCKS)) out.push(...blocks(node));
        else out.push(...wrap('p', inline(node)));
    }
    flush();
    return out;
}
// The heading already is bold.
const inlineOnly = (node: Node) => [...node.childNodes].map(inline).join('').replace(/<\/?strong>/g, '');

/** What the editor shows, as the text to store. */
export const toGuideHtml = (root: Node): string => blocks(root).join('\n');

/** The same for a pasted page. Nothing in it runs: the parser makes a dead document. */
export const cleanPaste = (html: string): string => toGuideHtml(new DOMParser().parseFromString(html, 'text/html').body);
