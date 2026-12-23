import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useReducedMotion } from 'react-native-reanimated';

// Choices about this phone, not about the account, so they stay after signing out.
const KEYS = { sound: 'pb-sound', vibration: 'pb-vibration', calm: 'pb-less-motion', day: 'pb-day-theme' } as const;
type Choice = keyof typeof KEYS;
const state: Record<Choice, boolean> = { sound: true, vibration: true, calm: false, day: false };
const listeners = new Set<() => void>();
const tell = () => listeners.forEach(listener => listener());
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

void AsyncStorage.multiGet(Object.values(KEYS)).then(pairs => {
    const saved = Object.fromEntries(pairs);
    for (const name of Object.keys(KEYS) as Choice[]) if (saved[KEYS[name]]) state[name] = saved[KEYS[name]] === 'on';
    tell();
}).catch(() => undefined);

export function setChoice(name: Choice, on: boolean): void {
    state[name] = on;
    void AsyncStorage.setItem(KEYS[name], on ? 'on' : 'off').catch(() => undefined);
    tell();
}
export const choice = (name: Choice) => state[name];
export const useChoice = (name: Choice) => useSyncExternalStore(subscribe, () => state[name]);

/** True when nothing should move: the phone asks for it, or the member did here. */
export function useStill(): boolean {
    const phone = useReducedMotion();
    return useChoice('calm') || phone;
}
