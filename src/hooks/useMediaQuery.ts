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

/** The width where the side menu and the right rail appear (docs/DESIGN.md §5). */
export const DESKTOP = '(min-width: 1024px)';
