import { useSyncExternalStore } from 'react';

// Reduced motion comes from the device, or from the member's own switch on the Me
// page (docs/DESIGN.md §7.5). The switch can only calm things down: it never turns
// motion back on for someone whose device asks for less.

const STORAGE_KEY = 'pb-motion';
const QUERY = '(prefers-reduced-motion: reduce)';
const listeners = new Set<() => void>();

function deviceQuery(): MediaQueryList | null {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(QUERY) : null;
}

export function deviceWantsLessMotion(): boolean {
    return deviceQuery()?.matches ?? false;
}

export function isMotionReduced(): boolean {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(STORAGE_KEY) === 'less' || deviceWantsLessMotion();
}

/** index.css stills CSS animations while this attribute is set. */
function apply() {
    if (typeof document === 'undefined') return;
    if (isMotionReduced()) document.documentElement.dataset.motion = 'less';
    else delete document.documentElement.dataset.motion;
}

export function setMotionReduced(less: boolean): void {
    window.localStorage.setItem(STORAGE_KEY, less ? 'less' : 'full');
    apply();
    listeners.forEach(listener => listener());
}

function subscribe(listener: () => void): () => void {
    listeners.add(listener);
    const query = deviceQuery();
    const onChange = () => { apply(); listener(); };
    query?.addEventListener?.('change', onChange);
    return () => {
        listeners.delete(listener);
        query?.removeEventListener?.('change', onChange);
    };
}

/** True when animations should become plain fades and number changes. */
export function useLessMotion(): boolean {
    return useSyncExternalStore(subscribe, isMotionReduced, () => false);
}

apply();
