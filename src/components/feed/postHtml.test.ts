import { describe, expect, it } from 'vitest';
import { cleanPostHtml } from './postHtml';

describe('cleanPostHtml', () => {
    it('keeps the text and its shape', () => {
        expect(cleanPostHtml('<p>Hello <strong>you</strong></p><ul><li>one</li></ul>')).toBe('<p>Hello <strong>you</strong></p><ul><li>one</li></ul>');
        expect(cleanPostHtml('Sold it – again')).toBe('Sold it –\u2060 again');
    });

    it('drops classes, styles and ids, so a post stays inside its card', () => {
        const html = cleanPostHtml('<a href="/" class="fixed inset-0 z-50" style="position:fixed" id="root" aria-label="x">Sign in again</a><div class="absolute">x</div>');
        expect(html).not.toMatch(/class|style|id=|aria/);
        expect(html).toContain('Sign in again');
    });

    it.each([
        '<img src=x onerror=alert(1)>', '<svg onload=alert(1)><a href="javascript:alert(1)">x</a></svg>', '<script>alert(1)</script>',
        '<iframe src="https://evil.test"></iframe>', '<form action="https://evil.test"><input name=p></form>', '<math><mtext></form><form><mglyph><style></math><img src onerror=alert(1)>',
        '<p onclick="alert(1)">x</p>', '<a href="java\nscript:alert(1)">x</a>', '<a href="data:text/html,<script>alert(1)</script>">x</a>', '<a href="vbscript:x">x</a>', '<base href="https://evil.test">',
    ])('leaves nothing that runs or loads: %s', dirty => {
        expect(cleanPostHtml(dirty)).not.toMatch(/<(img|svg|script|iframe|form|input|style|base|math)|on\w+=|javascript:|data:|vbscript:|evil/i);
    });

    it('opens other sites in a new tab that cannot reach back, whatever the post asked for', () => {
        for (const href of ['https://evil.test', '//evil.test', '/\\evil.test', 'https:\\\\evil.test']) {
            const link = new DOMParser().parseFromString(cleanPostHtml(`<a href="${href}" rel="opener" target="_top">x</a>`), 'text/html').querySelector('a')!;
            expect([href, link.getAttribute('target'), link.getAttribute('rel')]).toEqual([href, '_blank', 'noopener noreferrer nofollow']);
        }
        expect(cleanPostHtml('<a href="/post/1" target="_blank" rel="opener">x</a>')).toBe('<a href="/post/1">x</a>');
    });
});
