import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arcPath, HORIZON, horizonY, polar, seeded, sparkPoints, tabCenter } from '../src/ui/geometry.ts';
import { PLANETS, planetIndex } from '../src/ui/planets.ts';

test('the horizon starts and ends at the edge and peaks in the middle', () => {
    assert.equal(horizonY(0), HORIZON.edge);
    assert.equal(horizonY(1), HORIZON.edge);
    assert.equal(horizonY(0.5), 14);
    assert.equal(horizonY(0.1), horizonY(0.9));
});
test('tabs are evenly spaced', () => assert.deepEqual([0, 1, 2, 3, 4].map(i => +tabCenter(i).toFixed(2)), [0.1, 0.3, 0.5, 0.7, 0.9]));
test('angles run clockwise from the top', () => {
    const right = polar(50, 40, 90);
    assert.ok(Math.abs(right.x - 90) < 1e-9 && Math.abs(right.y - 50) < 1e-9);
});
test('a full circle still draws', () => assert.match(arcPath(50, 40, -180, 180), /^M50\.00 90\.00 A40 40 0 1 1 /));
test('the spark has sixteen points', () => assert.equal(sparkPoints(13, 12).split(' ').length, 16));
test('the same seed gives the same sky', () => {
    const [a, b] = [seeded(3), seeded(3)];
    for (let i = 0; i < 20; i++) { const v = a(); assert.equal(v, b()); assert.ok(v >= 0 && v < 1); }
});
test('a member keeps the same planet', () => {
    assert.equal(planetIndex('Arif Khan'), planetIndex(' arif khan '));
    for (const name of ['', 'Ø', 'মায়া', 'Imani Lee']) assert.ok(PLANETS[planetIndex(name)]);
});
test('planets are spread evenly over many names', () => {
    const seen = PLANETS.map(() => 0);
    for (let i = 0; i < 1000; i++) seen[planetIndex(`Member ${i} Name${i * 7}`)]++;
    assert.ok(Math.min(...seen) > 60 && Math.max(...seen) < 140, seen.join(' '));
});
