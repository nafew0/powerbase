// Posts are stored as HTML, written by the web's editor. This turns that HTML
// into plain blocks the app can draw with native text. Unknown tags keep their
// words and lose everything else, so nothing from a post can run or load.
// Tested in test/html.check.ts.

export interface Span { text: string; bold?: boolean; italic?: boolean; underline?: boolean; strike?: boolean; code?: boolean; href?: string }
export interface Block { kind: 'text' | 'heading' | 'item' | 'quote' | 'code' | 'image'; spans: Span[]; marker?: string; depth?: number; src?: string; alt?: string }

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', mdash: '—', ndash: '–', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', bull: '•', copy: '©' };
const DROP = new Set(['script', 'style', 'iframe', 'object', 'embed', 'head', 'title', 'noscript', 'template', 'svg', 'math']);
const BREAKS = new Set(['p', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'pre', 'ul', 'ol', 'li', 'section', 'article', 'table', 'tr']);

function decode(text: string): string {
    return text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (whole, name: string) => {
        if (name[0] !== '#') return ENTITIES[name.toLowerCase()] ?? whole;
        const code = name[1].toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
        return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : '';
    });
}

/** Only ordinary web and mail addresses may be opened from a post. */
export function safeLink(href: string | undefined): string | undefined {
    const link = decode(href ?? '').trim();
    return /^(https?:\/\/[^\s/]+|mailto:[^\s@]+@)/i.test(link) ? link : undefined;
}

export function toBlocks(html: string): Block[] {
    const blocks: Block[] = [];
    const open: { tag: string; href?: string }[] = [];
    const lists: { ordered: boolean; n: number }[] = [];
    let spans: Span[] = [];
    let marker: string | undefined;
    let skip: string | null = null;
    const inside = (...tags: string[]) => open.some(item => tags.includes(item.tag));

    const flush = () => {
        const pre = inside('pre');
        while (spans.length && !pre && !spans[0].text.trim()) spans.shift();
        while (spans.length && !spans[spans.length - 1].text.trim()) spans.pop();
        if (spans.length) {
            if (!pre) {
                spans[0] = { ...spans[0], text: spans[0].text.trimStart() };
                spans[spans.length - 1] = { ...spans[spans.length - 1], text: spans[spans.length - 1].text.trimEnd() };
            }
            const kind = pre ? 'code' : inside('h1', 'h2', 'h3', 'h4', 'h5', 'h6') ? 'heading' : lists.length || marker !== undefined ? 'item' : inside('blockquote') ? 'quote' : 'text';
            blocks.push(kind === 'item' ? { kind, spans, marker: marker ?? '', depth: Math.max(1, lists.length) } : { kind, spans });
            marker = undefined;
        }
        spans = [];
    };
    const add = (text: string) => {
        if (!text) return;
        const href = [...open].reverse().find(item => item.tag === 'a')?.href;
        const span: Span = { text };
        if (inside('b', 'strong')) span.bold = true;
        if (inside('i', 'em')) span.italic = true;
        if (inside('u')) span.underline = true;
        if (inside('s', 'strike', 'del')) span.strike = true;
        if (inside('code')) span.code = true;
        if (href) span.href = href;
        spans.push(span);
    };

    for (const [, comment, closing, name, attrs, text] of html.matchAll(/(<!--[\s\S]*?(?:-->|$)|<![^>]*>)|<(\/?)([a-z][a-z0-9]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>|([^<]+|<)/gi)) {
        if (comment) continue;
        if (text !== undefined) {
            if (!skip) add(inside('pre') ? decode(text) : decode(text.replace(/\s+/g, ' ')));
            continue;
        }
        const tag = name.toLowerCase();
        if (skip) { if (closing && tag === skip) skip = null; continue; }
        if (DROP.has(tag)) { if (!closing && !/\/\s*$/.test(attrs)) skip = tag; continue; }
        if (tag === 'br') { add('\n'); continue; }
        if (BREAKS.has(tag)) flush();
        if (closing) {
            const at = open.map(item => item.tag).lastIndexOf(tag);
            if (at >= 0) open.splice(at, 1);
            if ((tag === 'ul' || tag === 'ol') && lists.length) lists.pop();
            continue;
        }
        if (tag === 'img') {
            const read = (name: string) => decode(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(attrs)?.slice(1).find(Boolean) ?? '').trim();
            const src = read('src');
            if (/^(https?:\/\/|private:)[^\s]+$/i.test(src)) { flush(); blocks.push({ kind: 'image', spans: [], src, alt: read('alt') }); }
            continue;
        }
        if (/\/\s*$/.test(attrs) || tag === 'hr' || tag === 'input') continue;
        open.push(tag === 'a' ? { tag, href: safeLink(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs)?.slice(1).find(Boolean)) } : { tag });
        if (tag === 'ul' || tag === 'ol') lists.push({ ordered: tag === 'ol', n: 0 });
        if (tag === 'li') {
            const list = lists[lists.length - 1];
            if (list) list.n += 1;
            marker = list?.ordered ? `${list.n}.` : '•';
        }
    }
    flush();
    return blocks;
}

export function toPlain(html: string): string {
    return toBlocks(html).filter(block => block.kind !== 'image').map(block => `${block.marker ? `${block.marker} ` : ''}${block.spans.map(span => span.text).join('')}`).join('\n\n');
}

/** What someone typed in the app, as the simple HTML the web expects. */
export function fromTyped(text: string): string {
    const escaped = text.replace(/\r\n?/g, '\n').trim().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    return escaped.split(/\n{2,}/).map(part => `<p>${part.replace(/\n/g, '<br>')}</p>`).join('');
}

/** True when editing as plain text would lose formatting made on the web. */
export function hasFormatting(html: string): boolean {
    return toBlocks(html).some(block => block.kind !== 'text' || block.spans.some(span => span.bold || span.italic || span.underline || span.strike || span.code || span.href));
}
