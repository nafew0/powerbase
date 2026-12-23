import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useReducedMotion } from 'react-native-reanimated';

// Sound and motion are choices about this phone, not about the account, so
// they stay after signing out.
const KEYS = { sound: 'pb-sound', calm: 'pb-less-motion' } as const;
const state = { sound: true, calm: false };
const listeners = new Set<() => void>();
const tell = () => listeners.forEach(listener => listener());
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

void AsyncStorage.multiGet(Object.values(KEYS)).then(pairs => {
    const saved = Object.fromEntries(pairs);
    state.sound = saved[KEYS.sound] !== 'off';
    state.calm = saved[KEYS.calm] === 'on';
    tell();
}).catch(() => undefined);

function set(key: keyof typeof KEYS, on: boolean) {
    state[key] = on;
    void AsyncStorage.setItem(KEYS[key], on ? 'on' : 'off').catch(() => undefined);
    tell();
}

export const soundOn = () => state.sound;
export const useSoundOn = () => useSyncExternalStore(subscribe, soundOn);
export const setSoundOn = (on: boolean) => set('sound', on);
export const useLessMotion = () => useSyncExternalStore(subscribe, () => state.calm);
export const setLessMotion = (on: boolean) => set('calm', on);

/** True when nothing should move: the phone asks for it, or the member did here. */
export function useStill(): boolean {
    const phone = useReducedMotion();
    return useLessMotion() || phone;
}
