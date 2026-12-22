// PowerBase mark paths, the same as the web (src/ui/brandPaths.ts). Checked by test/tokens.check.ts.
// The starburst arc is HONEST's (hnst-web/components/ui/logo/paths.ts); the
// "P" is drawn as paths so the mark needs no font. Approved by Dylan, 19 December 2026.

export const STARBURST_PATH =
    'M289.92,25.01l-21.35,7.07c-.05-.11-.09-.22-.15-.32l23.35-22.53-24.89,20.76c-.13-.1-.26-.18-.4-.26l8.96-20.58-10.32,19.92c-.18-.06-.37-.11-.56-.16l.51-28.9-2.6,28.8c-.22.03-.44.06-.66.11l-8.13-19.79,6.69,20.35c-.11.06-.23.11-.34.18l-23.47-24.45,14.56,17.37c-27.88-19.29-66.34-17.68-92.61,6.02-1.18,1.06-2.3,2.15-3.39,3.27,30.67-24.4,75.42-21.02,102.03,8.47,26.61,29.49,25.38,74.36-2.04,102.36,1.22-.97,2.42-1.98,3.6-3.04,26.18-23.62,31.78-61.54,15.64-91.2l15.47,16.11-21.87-26.09c.09-.11.15-.23.23-.34l19.8,8.56-19.09-9.96c.06-.17.11-.34.15-.51l30.36.62-30.21-2.65c-.02-.23-.05-.45-.1-.68l20.84-8.5Z';

/** Applied to STARBURST_PATH inside the 0 0 512 512 icon box. */
export const STARBURST_TRANSFORM = 'translate(46 64) scale(2.35) translate(-140 0)';

export const P_PATH =
    'M118 140H285C340 140 364 172 364 206C364 240 340 272 285 272H215V364H252V372H112V364H150V148H118Z M215 148V264H270C304 264 318 242 318 206C318 170 304 148 270 148Z';

/** Applied to P_PATH inside the 0 0 512 512 icon box. */
export const P_TRANSFORM = 'translate(-14 22)';
