import { describe, expect, it } from 'vitest';
import { cleanPaste, guideLink } from './guideHtml';

// The same pattern as guide_body_ok() in the database.
const allowed = (html: string) => !/[<>]/.test(html.replace(/<\/?(p|h2|h3|ul|ol|li|strong|em|blockquote|a)>|<br>|<a href="(https:\/\/[^"<>\s]+|\/([a-z0-9][^"<>\s]*)?)">/g, ''));

describe('guide text', () => {
    it.each([
        ['plain text becomes a paragraph', 'Hello', '<p>Hello</p>'],
        ['browser line blocks become paragraphs', '<div>One</div><div>Two</div><div><br></div>', '<p>One</p>\n<p>Two</p>'],
        ['old bold and italic', '<p><b>Hi</b> <i>you</i></p>', '<p><strong>Hi</strong> <em>you</em></p>'],
        ['bold from a word processor', '<p><span style="font-weight:700">Hi</span></p>', '<p><strong>Hi</strong></p>'],
        ['a wrapper that only looks bold', '<b style="font-weight:normal"><p>One</p><p>Two</p></b>', '<p>One</p>\n<p>Two</p>'],
        ['headings use two sizes', '<h1><b>Big</b></h1><h4>Small</h4>', '<h2>Big</h2>\n<h3>Small</h3>'],
        ['lists, also nested beside an item', '<ul><li><p>One</p></li><ul><li>Two</li></ul></ul>', '<ul><li>One<ul><li>Two</li></ul></li></ul>'],
        ['a quote with paragraphs', '<blockquote><p>One</p><p>Two</p></blockquote>', '<blockquote>One<br>Two</blockquote>'],
        ['scripts, pictures and handlers go', '<p onclick="x()">Hi<script>alert(1)</script><img src=x onerror=alert(1)></p>', '<p>Hi</p>'],
        ['a bad link keeps its words', '<p><a href="javascript:alert(1)">here</a></p>', '<p>here</p>'],
        ['a good link keeps its address', '<p><a class="x" href="https://example.test/?a=1&amp;b=2">here</a></p>', '<p><a href="https://example.test/?a=1&amp;b=2">here</a></p>'],
        ['brackets are text', '<p>1 &lt; 2 &amp; 3</p>', '<p>1 &lt; 2 &amp; 3</p>'],
        ['a table becomes lines', '<table><tr><td>One</td><td>Two</td></tr></table>', '<p>One</p>\n<p>Two</p>'],
        ['nothing stays nothing', '<p><br></p><div> </div>', ''],
    ])('%s', (_name, html, expected) => {
        const made = cleanPaste(html);
        expect(made).toBe(expected);
        expect(allowed(made)).toBe(true);
        expect(cleanPaste(made)).toBe(made);
    });

    it.each([
        ['/library/rules', '/library/rules'], ['/', '/'], ['//example.test', null], ['https://example.test', 'https://example.test/'],
        ['http://example.test/a', 'https://example.test/a'], ['www.example.test/a', 'https://www.example.test/a'], ['example.test', 'https://example.test/'],
        ['javascript:alert(1)', null], ['mailto:a@example.test', null], ['hello', null], ['', null],
    ])('link %s', (raw, expected) => expect(guideLink(raw)).toBe(expected));
});
