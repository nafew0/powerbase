import assert from 'node:assert/strict';
import { test } from 'node:test';
import { base64Url } from '../src/lib/base64.ts';
import { fromTyped, hasFormatting, safeLink, toBlocks, toPlain } from '../src/lib/html.ts';
import { ago } from '../src/lib/time.ts';
import { thread } from '../src/features/feed/tree.ts';

const kinds = (html: string) => toBlocks(html).map(b => b.kind);

test('a formatted web post keeps its structure', () => {
    const blocks = toBlocks('<h2>Three steps</h2><p>Read <strong>all <em>of</em></strong> it.<br>Then:</p><ol><li>Watch</li><li>Ask<ul><li>twice</li></ul></li></ol><blockquote>Nice</blockquote><pre><code>a\n  b</code></pre>');
    assert.deepEqual(blocks.map(b => b.kind), ['heading', 'text', 'item', 'item', 'item', 'quote', 'code']);
    assert.deepEqual(blocks[1].spans, [{ text: 'Read ' }, { text: 'all ', bold: true }, { text: 'of', bold: true, italic: true }, { text: ' it.' }, { text: '\n' }, { text: 'Then:' }]);
    assert.deepEqual(blocks.slice(2, 5).map(b => [b.marker, b.depth]), [['1.', 1], ['2.', 1], ['•', 2]]);
    assert.equal(blocks[6].spans[0].text, 'a\n  b');
});
test('plain old posts still work', () => {
    assert.deepEqual(toBlocks('Hello from Miami'), [{ kind: 'text', spans: [{ text: 'Hello from Miami' }] }]);
    assert.deepEqual(toBlocks(''), []);
    assert.deepEqual(toBlocks('<p><br></p><p> &nbsp; </p>'), []);
});
test('scripts, styles and handlers leave nothing behind', () => {
    assert.equal(toPlain('<p>Hi<script>alert(1)</script><style>p{}</style><img src=x onerror=alert(1)> there</p><!-- <p>no</p> -->'), 'Hi there');
    assert.equal(toPlain('<iframe src="https://x.test">inside</iframe>ok'), 'ok');
    assert.equal(toPlain('<svg><text>no</text></svg><p title="a > b">yes</p>'), 'yes');
});
test('only ordinary links open', () => {
    assert.equal(safeLink('https://example.com/a?b=1&amp;c=2'), 'https://example.com/a?b=1&c=2');
    assert.equal(safeLink('mailto:a@example.test'), 'mailto:a@example.test');
    for (const bad of ['javascript:alert(1)', ' java\nscript:alert(1)', 'data:text/html,x', 'powerbase://join', '/post/1', 'https://', undefined]) assert.equal(safeLink(bad), undefined, String(bad));
    assert.equal(toBlocks('<a href="javascript:alert(1)">tap</a>')[0].spans[0].href, undefined);
    assert.equal(toBlocks("<a class='x' href='https://e.test'>tap</a>")[0].spans[0].href, 'https://e.test');
});
test('broken HTML does not crash or loop', () => {
    assert.equal(toPlain('5 < 6 and <b>bold'), '5 < 6 and bold');
    assert.equal(toPlain('</p></ul><li>loose</li>'), '• loose');
    assert.deepEqual(kinds('<ul><li>a</ul>after'), ['item', 'text']);
    toBlocks('<'.repeat(20000)); toBlocks('<a '.repeat(3000)); toBlocks('<b>'.repeat(2000) + 'x');
});
test('entities are decoded once', () => assert.equal(toPlain('Tom &amp; Ann &#8217;s &lt;b&gt; &amp;lt; &bogus; &#xD800;'), 'Tom & Ann ’s <b> &lt; &bogus;'));
test('typed text is safe HTML and comes back the same', () => {
    const typed = 'Hi <b>there</b> & "you"\nline two\n\nNew paragraph';
    assert.equal(fromTyped(typed), '<p>Hi &lt;b&gt;there&lt;/b&gt; &amp; &quot;you&quot;<br>line two</p><p>New paragraph</p>');
    assert.equal(toPlain(fromTyped(typed)), typed);
    assert.equal(hasFormatting(fromTyped(typed)), false);
    assert.equal(hasFormatting('<p>a <b>b</b></p>'), true);
});
test('time reads naturally', () => {
    const now = Date.parse('2026-12-23T12:00:00Z');
    assert.deepEqual(['2026-12-23T11:59:40Z', '2026-12-23T11:15:00Z', '2026-12-23T02:00:00Z', '2026-12-20T12:00:00Z'].map(t => ago(t, now)), ['just now', '45 min', '10 h', '3 d']);
    assert.equal(ago('2026-12-23T12:00:05Z', now), 'just now', 'a clock that is slightly ahead');
});
test('replies sit under their first comment', () => {
    const c = (id: string, parent: string | null, t: number) => ({ id, parent_comment_id: parent, created_at: `2026-12-23T00:00:0${t}Z` });
    const order = thread([c('b', null, 2), c('a', null, 1), c('a2', 'a1', 4), c('a1', 'a', 3), c('x', 'gone', 5)]);
    assert.deepEqual(order.map(o => o.comment.id + (o.reply ? '>' : '')), ['a', 'a1>', 'a2>', 'b', 'x']);
    assert.equal(thread([c('p', 'q', 1), c('q', 'p', 2)]).length <= 2, true, 'a loop ends');
});
test('file keys match the server encoding', () => {
    for (const s of ['users/ab/groups/1/posts/9-x.jpg', 'a', 'ab', 'abc', 'মায়া.jpg']) assert.equal(base64Url(s), Buffer.from(s, 'utf8').toString('base64url'));
});
test('reactions add, switch and take back', async () => {
    const { total, withReaction } = await import('../src/features/feed/reactions.ts');
    const post = { my_reaction: null, reactions: { like: 2 } } as Parameters<typeof withReaction>[0];
    const liked = withReaction(post, 'like');
    assert.deepEqual([liked.my_reaction, liked.reactions.like], ['like', 3]);
    const fire = withReaction(liked, 'fire');
    assert.deepEqual([fire.my_reaction, fire.reactions], ['fire', { like: 2, fire: 1 }]);
    const none = withReaction(fire, 'fire');
    assert.deepEqual([none.my_reaction, total(none.reactions)], [null, 2]);
});
