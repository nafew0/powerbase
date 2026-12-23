import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { sayError, uploadProblem } from '../src/api/errors.ts';
import { screenFor } from '../src/features/inbox/links.ts';
import { HOW } from '../src/features/library/how.ts';
import { canBlock } from '../src/features/safety/people.ts';

const web = (path: string) => readFileSync(new URL(`../../src/features/${path}`, import.meta.url), 'utf8');

test('"How PowerBase works" says what the web says', () => {
    const page = web('library/HowItWorksPage.tsx');
    const words = page.replace(/<Row what="([^"]+)"(?: note="([^"]+)")? points="([^"]+)" \/>/g, ' $1 | $2 | $3 ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
    for (const part of HOW) {
        assert.ok(page.includes(`title="${part.title}"`), part.title);
        for (const line of part.lines) assert.ok(words.includes((line.points ? `${line.text} | ${line.note ?? ''} | ${line.points}` : line.text).replace(/\s+/g, ' ')), line.text);
    }
    assert.equal((page.match(/<Part title=/g) ?? []).length, HOW.length);
});

test('the reasons are the ones the web sends', () => {
    const ours = [...readFileSync(new URL('../src/api/safety.ts', import.meta.url), 'utf8').matchAll(/\['(\w+)', '([^']+)'\]/g)].map(match => [match[1], match[2]]);
    const theirs = [...web('moderation/api.ts').matchAll(/value: '(\w+)', label: '([^']+)'/g)].map(match => [match[1], match[2]]);
    assert.equal(ours.length, 6);
    assert.deepEqual(ours, theirs);
});

test('the team and former members cannot be blocked', () => {
    assert.equal(canBlock({ username: 'maya', role: 'user' }, 'user'), true);
    assert.equal(canBlock({ username: 'dylan', role: 'superadmin' }, 'user'), false);
    assert.equal(canBlock({ username: 'maya', role: 'user' }, 'moderator'), false);
    assert.equal(canBlock({ username: 'former_member', role: 'user' }, 'user'), false);
});

test('a refusal is told in the database\'s words, anything else is not', () => {
    assert.equal(sayError({ code: 'P0001', message: 'Links are for badge holders' }, 'Try again.'), 'Links are for badge holders.');
    assert.equal(sayError({ code: '42501', message: 'row-level security' }, 'Try again.'), 'Try again.');
    assert.equal(sayError(new TypeError('Network request failed'), 'Try again.'), 'Try again.');
});

test('a photo that is not taken says why', () => {
    assert.equal(sayError(uploadProblem(413, 'Files can be up to 10 MB'), 'Try again.'), 'Files can be up to 10 MB.');
    assert.match(sayError(uploadProblem(413), 'Try again.'), /too large/);
    assert.match(sayError(uploadProblem(429), 'Try again.'), /few minutes/);
    assert.equal(sayError(uploadProblem(500), 'Try again.'), 'Try again.');
});

test('P8 and P9 links open the right screen', () => {
    const id = '38e7c45c-6394-4d7d-910b-94af2376ea38';
    assert.equal(screenFor('/library'), '/library');
    assert.equal(screenFor('/library/welcome'), '/library?open=welcome');
    assert.equal(screenFor(`/calendar?event=${id}`), `/event/${id}`);
    assert.equal(screenFor('/calendar?event=nope'), '/calendar');
    assert.equal(screenFor('/?compose=1'), '/compose');
    assert.equal(screenFor('/'), '/');
});
