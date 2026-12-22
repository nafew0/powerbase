import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eventDays, eventState, eventTimes, monthWeeks, offsetName, safeMeeting } from '../src/features/calendar/time.ts';
import { finishes, pathThrough, position, spots } from '../src/features/learn/path.ts';
import { hasFormatting, toBlocks, toPlain } from '../src/lib/html.ts';

const at = (month: number, day: number, hour: number, minute = 0) => new Date(2027, month, day, hour, minute).toISOString();
const event = (start_time: string, end_time: string) => ({ start_time, end_time });

test('event times read like a person wrote them', () => {
    const morning = eventTimes(event(at(0, 2, 9), at(0, 2, 11)));
    assert.equal(morning.day, 'Saturday, January 2');
    assert.match(morning.hours, /^9:00 to 11:00\sAM \S+/);
    assert.match(eventTimes(event(at(0, 2, 11), at(0, 2, 13))).hours, /^11:00\sAM to 1:00\sPM/);
    assert.match(eventTimes(event(at(0, 2, 20), at(0, 3, 1))).hours, /^8:00\sPM to Sun, Jan 3, 1:00\sAM/);
});

test('an event is upcoming, on now, or over', () => {
    const e = event(at(0, 2, 9), at(0, 2, 11));
    assert.equal(eventState(e, Date.parse(at(0, 2, 8))), 'upcoming');
    assert.equal(eventState(e, Date.parse(at(0, 2, 10))), 'live');
    assert.equal(eventState(e, Date.parse(at(0, 2, 11))), 'past');
});

test('months and days', () => {
    for (let month = 0; month < 24; month++) {
        const weeks = monthWeeks(2026, month);
        assert.ok(weeks.every(week => week.length === 7));
        // Every date sits under its own weekday.
        assert.ok(weeks.every(week => week.every((day, i) => !day || day.getDay() === i)));
        assert.equal(weeks.flat().filter(Boolean).length, new Date(2026, month + 1, 0).getDate());
    }
    assert.deepEqual([offsetName(0), offsetName(-360), offsetName(300), offsetName(-330)], ['GMT', 'GMT+6', 'GMT-5', 'GMT+5:30']);
    assert.deepEqual(eventDays(event(at(0, 2, 9), at(0, 2, 11))), ['2027-0-2']);
    assert.deepEqual(eventDays(event(at(0, 31, 20), at(1, 1, 2))), ['2027-0-31', '2027-1-1']);
    assert.deepEqual(eventDays(event(at(0, 2, 20), at(0, 3, 0))), ['2027-0-2']);
    assert.equal(safeMeeting('javascript:alert(1)'), null);
    assert.equal(safeMeeting('https://meet.example.test/x'), 'https://meet.example.test/x');
});

test('the lesson path and the place on it', () => {
    const points = spots(5, 390);
    assert.ok(points.every(p => p.x > 40 && p.x < 350));
    assert.equal(pathThrough(points, 1).includes('C'), false);
    assert.equal(pathThrough(points).match(/C/g)?.length, 4);
    const lesson = (id: string, done: boolean) => ({ id, title: id, video_platform: null, module_id: 'm', done });
    const modules = [{ id: 'm', title: 'M', description: null, lessons: [lesson('a', true), lesson('b', false)] }, { id: 'n', title: 'N', description: null, lessons: [lesson('c', false)] }];
    const here = position(modules, 'b');
    assert.deepEqual([here.index, here.total, here.previous?.id, here.next?.id, here.module?.id], [1, 3, 'a', 'c', 'm']);
    assert.equal(finishes(here.module, 'b'), true);
    assert.equal(finishes(modules[0], 'a'), false);
    assert.equal(position(modules, 'gone').next, null);
});

test('lesson pictures are kept, and only from safe addresses', () => {
    const blocks = toBlocks('<p>Look</p><img src="https://x.test/a.png" alt="A &amp; B"><p><img src="javascript:alert(1)"><img src="data:image/png;base64,x">End</p>');
    assert.deepEqual(blocks.map(block => block.kind), ['text', 'image', 'text']);
    assert.deepEqual([blocks[1].src, blocks[1].alt], ['https://x.test/a.png', 'A & B']);
    assert.equal(toPlain('<p>Look</p><img src="https://x.test/a.png">'), 'Look');
    assert.equal(hasFormatting('<p>a</p><img src="https://x.test/a.png">'), true);
});
