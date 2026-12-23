// Copies the web's reward rules into the app, so both play the same moments.
//   npm run sync-game
// test/game.check.ts fails when the web's files change and this was not run.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const WEB = new URL('../../src/', import.meta.url);
const HERE = new URL('../src/game/shared/', import.meta.url);

const FILES = {
    'contract.ts': 'game/contract.ts',
    'types.ts': 'game/types.ts',
    'copy.ts': 'game/copy.ts',
    'moments.ts': 'game/moments.ts',
    'director.ts': 'game/director.ts',
    'steps.ts': 'features/checklist/steps.ts',
    'badges.ts': 'features/me/badges.ts',
    'history.ts': 'features/me/history.ts',
    'streak.ts': 'features/me/streak.ts',
    'format.ts': 'features/points/format.ts',
};
const BOARD = ['rankMoves', 'nextPlace', 'timeLeft'];

const imports = text => text
    .replaceAll("'@/game/contract'", "'./contract.ts'")
    .replaceAll("'@/features/points/format'", "'./format.ts'")
    .replaceAll("'@/types'", "'./tables.ts'")
    .replaceAll("'./confetti'", "'./tables.ts'")
    .replace(/from '\.\/(contract|types|copy|moments)'/g, "from './$1.ts'");
const note = from => `// Copied from src/${from} by scripts/sync-game.mjs. Change it there.\n`;

/** One exported function, with the comment above it. */
function pick(source, name) {
    const start = source.indexOf(`export function ${name}(`);
    if (start < 0) throw new Error(`${name} is gone from the web's board.ts`);
    const comment = source.lastIndexOf('/**', start);
    return source.slice(comment, source.indexOf('\n}\n', start) + 3);
}

export function build() {
    const read = file => readFileSync(new URL(file, WEB), 'utf8');
    const out = Object.fromEntries(Object.entries(FILES).map(([name, from]) => [name, note(from) + imports(read(from))]));
    const board = read('features/leaderboard/board.ts');
    out['board.ts'] = `${note('features/leaderboard/board.ts')}import type { BoardRow } from './contract.ts';\n\n${BOARD.map(name => pick(board, name)).join('\n')}`;
    return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    for (const [name, text] of Object.entries(build())) writeFileSync(new URL(name, HERE), text);
    console.log('Copied', Object.keys(FILES).length + 1, 'files');
}
