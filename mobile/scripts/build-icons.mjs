// Builds the app icons from the approved artwork (../scripts/brand/icon.svg).
// Run `npm run icons` in mobile/. Uses the browser the web tests already have.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const { chromium } = createRequire(`${root}/package.json`)('@playwright/test');
const art = readFileSync(`${root}/scripts/brand/icon.svg`, 'utf8').replace(' rx="114"', '');
const background = art.replace(/<g transform[\s\S]*<\/g>\s*<path[\s\S]*?\/>/, '');
const mark = (scale, extra = '') => art
    .replace(/<rect[^>]*\/>/, `<g transform="translate(256 256) scale(${scale}) translate(-262 -230)"${extra}>`)
    .replace('</svg>', '</g></svg>');
const white = svg => svg.replace(/fill="url\(#(flare|metal)\)"/g, 'fill="#ffffff"');

const jobs = [
    ['icon.png', art, 1024],
    ['android-icon-background.png', background, 1024],
    ['android-icon-foreground.png', mark(0.72), 1024], // stays inside Android's safe circle
    ['android-icon-monochrome.png', white(mark(0.72)), 1024],
    ['splash-icon.png', mark(1.2), 1024],
    ['favicon.png', art, 48],
];
const browser = await chromium.launch();
for (const [file, svg, size] of jobs) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
    await page.screenshot({ path: fileURLToPath(new URL(`../assets/${file}`, import.meta.url)), omitBackground: file !== 'icon.png' });
    await page.close();
    console.log(file);
}
await browser.close();
