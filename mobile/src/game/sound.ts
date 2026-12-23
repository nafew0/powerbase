import type { AudioPlayer } from 'expo-audio';
import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import { choice } from './settings';

// The web's own sounds, recorded by scripts/build-sounds.mjs.
const FILES = {
    coin: require('../../assets/sounds/coin.wav'),
    streak: require('../../assets/sounds/streak.wav'),
    milestone: require('../../assets/sounds/milestone.wav'),
    fanfare: require('../../assets/sounds/fanfare.wav'),
    drumroll: require('../../assets/sounds/drumroll.wav'),
} as const;
export type SoundName = keyof typeof FILES;

const players = new Map<SoundName, AudioPlayer>();
let ready: Promise<typeof import('expo-audio') | null> | null = null;

/** The phone's silent switch wins, and music that is playing goes on. */
function load() {
    // An app built without the sound part stays quiet instead of failing.
    ready ??= Platform.OS === 'web' || !requireOptionalNativeModule('ExpoAudio') ? Promise.resolve(null) : import('expo-audio')
        .then(async audio => {
            await audio.setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers', shouldPlayInBackground: false });
            for (const name of Object.keys(FILES) as SoundName[]) players.set(name, audio.createAudioPlayer(FILES[name]));
            return audio;
        })
        .catch(() => null);
    return ready;
}

/** Reads the sounds ahead of time, so the first coin is not late. */
export const prepareSounds = () => { if (choice('sound')) void load(); };

/** Plays a sound; the function it returns stops it early (a skipped drum roll). */
export function playSound(name: SoundName): () => void {
    if (!choice('sound')) return () => undefined;
    let stopped = false;
    void load().then(async audio => {
        if (!audio || stopped) return;
        const player = players.get(name);
        if (!player) return;
        if (player.currentTime > 0) await player.seekTo(0);
        if (!stopped) player.play();
    }).catch(() => undefined);
    return () => { stopped = true; players.get(name)?.pause(); };
}
