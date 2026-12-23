import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chatTime, dayName, layout } from '../src/features/inbox/days.ts';
import { screenFor } from '../src/features/inbox/links.ts';

const id = '4161d2f4-95c6-4e56-828c-16646df7f2ca';
const now = new Date(2026, 11, 23, 14, 0).getTime();
const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute).toISOString();

test('alert links open the right screen', () => {
    assert.equal(screenFor(`/messages/${id}`), `/messages/${id}`);
    assert.equal(screenFor(`/post/${id}`), `/post/${id}`);
    assert.equal(screenFor(`/posts/${id}`), `/post/${id}`);
    assert.equal(screenFor(`/post/${id}?comment=1#x`), `/post/${id}`);
    assert.equal(screenFor('/profile/user_5b7f5292'), '/member/user_5b7f5292');
    assert.equal(screenFor('/'), '/');
    assert.equal(screenFor('/me'), '/me');
    assert.equal(screenFor(`/classrooms/sales-basics?lesson=${id}&comment=${id}`), `/lesson/${id}`);
    assert.equal(screenFor('/classrooms/sales-basics?lesson=1'), '/classrooms/sales-basics');
    assert.equal(screenFor(`/post/${id}?lesson=${id}`), `/post/${id}`);
});

test('odd links open nothing', () => {
    for (const link of [null, undefined, '', 'https://example.test', '//example.test', '/post/1', '/profile/../admin', 'javascript:alert(1)', '/admin']) assert.equal(screenFor(link), null, String(link));
});

test('days and times', () => {
    assert.equal(dayName(at(23, 0, 5), now), 'Today');
    assert.equal(dayName(at(22, 23, 59), now), 'Yesterday');
    assert.match(dayName(at(19, 12), now), /^\p{L}+$/u);
    assert.match(dayName(at(2, 12), now), /2/);
    assert.equal(chatTime(at(22, 9), now), 'Yesterday');
    assert.ok(chatTime(at(19, 9), now).length <= 3);
});

test('a chat shows each day once, and the time after a pause or an answer', () => {
    const list = [['b', at(23, 13, 30)], ['a', at(23, 13, 1)], ['a', at(23, 13, 0)], ['a', at(23, 9)], ['a', at(22, 9)]]
        .map(([sender_id, created_at]) => ({ sender_id, created_at }));
    const rows = layout(list, now);
    assert.deepEqual(rows.map(row => row.day), [null, null, null, 'Today', 'Yesterday']);
    assert.deepEqual(rows.map(row => row.last), [true, true, false, true, true]);
    assert.deepEqual(layout([], now), []);
});
