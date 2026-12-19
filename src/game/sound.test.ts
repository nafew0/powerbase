import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isSoundEnabled, onSoundSettingChange, playSound, setSoundEnabled } from './sound';

describe('reward sounds', () => {
    beforeEach(() => window.localStorage.clear());

    it('is on by default and remembers the member choice', () => {
        expect(isSoundEnabled()).toBe(true);
        setSoundEnabled(false);
        expect(isSoundEnabled()).toBe(false);
        setSoundEnabled(true);
        expect(isSoundEnabled()).toBe(true);
    });

    it('tells listeners when the setting changes', () => {
        const listener = vi.fn();
        const stop = onSoundSettingChange(listener);
        setSoundEnabled(false);
        stop();
        setSoundEnabled(true);
        expect(listener).toHaveBeenCalledTimes(1);
        expect(listener).toHaveBeenCalledWith(false);
    });

    it('stays silent before audio is unlocked by a tap', () => {
        expect(() => playSound('fanfare')).not.toThrow();
    });
});
