import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as webBrand from '../../src/ui/brandPaths.ts';
import { CONFETTI_COLORS, HONEST as WEB, LEAGUE_COLORS } from '../../src/ui/tokens.ts';
import { CONFETTI, HONEST, LEAGUES, ROLES } from '../src/theme/tokens.ts';
import * as brand from '../src/ui/brandPaths.ts';

test('the palette matches the web', () => assert.deepEqual(HONEST, WEB));
test('confetti and league colours match the web', () => {
    assert.deepEqual(CONFETTI, CONFETTI_COLORS);
    assert.deepEqual(LEAGUES, LEAGUE_COLORS);
});
test('the logo matches the web', () => assert.deepEqual({ ...brand }, { ...webBrand }));

function luminance(hex: string) {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: string, b: string) => {
    const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
    return (x + 0.05) / (y + 0.05);
};

for (const [name, c] of Object.entries(ROLES)) {
    test(`${name}: text is readable (4.5:1)`, () => {
        for (const ink of ['text', 'muted', 'faint', 'accentText', 'error', 'good'] as const) {
            for (const ground of ['bg', 'surface', 'well'] as const) {
                assert.ok(contrast(c[ink], c[ground]) >= 4.5, `${ink} on ${ground}: ${contrast(c[ink], c[ground]).toFixed(2)}`);
            }
        }
        assert.ok(contrast(c.onAccent, c.accent) >= 4.5, 'button text');
    });
}
