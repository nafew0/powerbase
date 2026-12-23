// Records the web's own reward sounds (src/game/sound.ts) as files for the app.
//   npm run sounds
// It runs that file in a browser with a recording audio context, so nothing is
// written twice. Uses the web project's Playwright.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire, stripTypeScriptTypes } from 'node:module';

const { chromium } = createRequire(new URL('../../package.json', import.meta.url))('@playwright/test');
const RATE = 22050;
const LENGTH = { tap: 0.15, coin: 0.5, streak: 0.75, milestone: 1, fanfare: 1.6, drumroll: 5.7, unlock: 0.7 };
const source = stripTypeScriptTypes(readFileSync(new URL('../../src/game/sound.ts', import.meta.url), 'utf8'));
const out = new URL('../assets/sounds/', import.meta.url);
mkdirSync(out, { recursive: true });

function wav(samples) {
    const data = Buffer.alloc(44 + samples.length * 2);
    data.write('RIFF', 0); data.writeUInt32LE(36 + samples.length * 2, 4); data.write('WAVEfmt ', 8);
    data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(1, 22);
    data.writeUInt32LE(RATE, 24); data.writeUInt32LE(RATE * 2, 28); data.writeUInt16LE(2, 32); data.writeUInt16LE(16, 34);
    data.write('data', 36); data.writeUInt32LE(samples.length * 2, 40);
    samples.forEach((value, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, value)) * 32767), 44 + i * 2));
    return data;
}

const browser = await chromium.launch();
const page = await browser.newPage();
const recorded = [];
for (const [name, seconds] of Object.entries(LENGTH)) {
    const samples = await page.evaluate(async ({ source, name, seconds, rate }) => {
        let recorder;
        Object.defineProperty(window, 'localStorage', { configurable: true, value: { getItem: () => 'on', setItem: () => undefined } });
        window.AudioContext = class extends OfflineAudioContext {
            constructor() { super(1, Math.ceil(seconds * rate), rate); recorder = this; }
            get state() { return 'running'; }
        };
        const sound = await import(`data:text/javascript;charset=utf-8,${encodeURIComponent(`${source}\n// ${name}`)}`);
        sound.unlockAudio();
        sound.playSound(name);
        return Array.from((await recorder.startRendering()).getChannelData(0));
    }, { source, name, seconds, rate: RATE });
    recorded.push({ name, samples, peak: samples.reduce((most, value) => Math.max(most, Math.abs(value)), 0) });
}
await browser.close();

// All louder by the same amount: the loudest one peaks at -14 dB (docs/DESIGN.md §7.5).
const gain = 10 ** (-14 / 20) / Math.max(...recorded.map(item => item.peak));
for (const { name, samples, peak } of recorded) {
    if (peak < 0.005) throw new Error(`${name} is silent`);
    writeFileSync(new URL(`${name}.wav`, out), wav(samples.map(value => value * gain)));
    console.log(name.padEnd(10), `${(samples.length / RATE).toFixed(2)}s`, `peak ${(20 * Math.log10(peak * gain)).toFixed(1)} dB`);
}
