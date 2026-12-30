import { useSyncExternalStore } from 'react';

/** True while the media query matches. Use it to leave out work, not only to hide it. */
export function useMediaQuery(query: string): boolean {
    return useSyncExternalStore(
        listener => {
            const media = window.matchMedia(query);
            media.addEventListener('change', listener);
            return () => media.removeEventListener('change', listener);
        },
        () => window.matchMedia(query).matches,
        () => false,
    );
}

/** The width where the side menu appears (docs/DESIGN.md §5). */
export const DESKTOP = '(min-width: 1024px)';

/** The width where a page has room for a right rail too. The same as Tailwind's `xl`. */
export const WIDE = '(min-width: 1280px)';
