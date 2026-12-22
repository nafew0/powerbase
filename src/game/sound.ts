// Reward sounds, synthesised with the Web Audio API (docs/DESIGN.md §7.4):
// no audio files and no licences. Quiet by design (master gain ≈ −14 dB).
// Browsers only allow audio after a user gesture, so nothing plays until
// `unlockAudio()` has run inside a tap or click.

export type SoundName = 'tap' | 'coin' | 'streak' | 'milestone' | 'fanfare' | 'drumroll' | 'unlock';

const STORAGE_KEY = 'pb-sound';
const MASTER_GAIN = 0.2;

let context: AudioContext | null = null;
let master: GainNode | null = null;
/** Where the sound that is being written goes: its own gain, so it can be stopped. */
let output: GainNode | null = null;
const listeners = new Set<(on: boolean) => void>();

export function isSoundEnabled(): boolean {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(STORAGE_KEY) !== 'off';
}

export function setSoundEnabled(on: boolean): void {
    window.localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off');
    listeners.forEach(listener => listener(on));
}

export function onSoundSettingChange(listener: (on: boolean) => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

/** Call from a user gesture (tap, click, key press). Safe to call many times. */
export function unlockAudio(): void {
    if (typeof window === 'undefined') return;
    const AudioCtor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;
    if (!context) {
        context = new AudioCtor();
        master = context.createGain();
        master.gain.value = MASTER_GAIN;
        master.connect(context.destination);
    }
    // 'suspended' before the first tap, 'interrupted' on an iPhone after a call.
    if (context.state !== 'running') void context.resume();
}

interface ToneOptions {
    type?: OscillatorType;
    gain?: number;
    attack?: number;
    slideTo?: number;
    filter?: number;
}

function tone(frequency: number, start: number, duration: number, options: ToneOptions = {}) {
    if (!context || !output) return;
    const { type = 'sine', gain = 0.3, attack = 0.006, slideTo, filter } = options;
    const osc = context.createOscillator();
    const amp = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    let node: AudioNode = osc;
    if (filter) {
        const lowpass = context.createBiquadFilter();
        lowpass.type = 'lowpass';
        lowpass.frequency.value = filter;
        osc.connect(lowpass);
        node = lowpass;
    }
    node.connect(amp);
    amp.connect(output);
    osc.start(start);
    osc.stop(start + duration + 0.05);
}

function noise(start: number, duration: number, gain: number, highpass = 0, lowpass = 0) {
    if (!context || !output) return;
    const length = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const amp = context.createGain();
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    let node: AudioNode = source;
    if (highpass) {
        const filter = context.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = highpass;
        node.connect(filter);
        node = filter;
    }
    if (lowpass) {
        const filter = context.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = lowpass;
        node.connect(filter);
        node = filter;
    }
    node.connect(amp);
    amp.connect(output);
    source.start(start);
}

const NOTE = {
    G4: 392, C5: 523.25, E5: 659.25, G5: 783.99, B5: 987.77, C6: 1046.5, D6: 1174.66, E6: 1318.51, G6: 1567.98,
};

/** The podium takes its timing from this (layers/PodiumReveal.tsx). */
export const DRUMROLL_SECONDS = 4.4;

const SOUNDS: Record<SoundName, (t: number) => void> = {
    tap: t => tone(1200, t, 0.04, { gain: 0.12 }),
    // Two bright coin pings and a soft sparkle
    coin: t => {
        tone(NOTE.B5, t, 0.12, { type: 'triangle', gain: 0.32 });
        tone(NOTE.E6, t + 0.07, 0.32, { type: 'triangle', gain: 0.32 });
        tone(NOTE.E6 * 2, t + 0.07, 0.2, { gain: 0.05 });
    },
    // Rising two-note chime
    streak: t => {
        tone(NOTE.G5, t, 0.22, { type: 'triangle', gain: 0.28 });
        tone(NOTE.D6, t + 0.14, 0.45, { type: 'triangle', gain: 0.3 });
        tone(NOTE.D6 * 2, t + 0.16, 0.3, { gain: 0.05 });
    },
    // Major arpeggio
    milestone: t => {
        [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6].forEach((f, i) =>
            tone(f, t + i * 0.08, i === 3 ? 0.6 : 0.25, { type: 'triangle', gain: 0.26 }));
        tone(NOTE.C6 * 2, t + 0.24, 0.4, { gain: 0.04 });
    },
    // Short brass fanfare: two pickups into a held chord
    fanfare: t => {
        const brass = (f: number, start: number, dur: number) => {
            tone(f, start, dur, { type: 'sawtooth', gain: 0.14, attack: 0.02, filter: 2400 });
            tone(f * 1.003, start, dur, { type: 'sawtooth', gain: 0.1, attack: 0.02, filter: 1800 });
        };
        [NOTE.G4, NOTE.C5].forEach(f => brass(f, t, 0.14));
        [NOTE.G4, NOTE.C5].forEach(f => brass(f, t + 0.16, 0.14));
        [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6].forEach(f => brass(f, t + 0.34, 1.1));
        noise(t + 0.34, 0.9, 0.05, 6000);
    },
    // Snare roll that swells under the whole podium, ending on a cymbal as first place rises
    drumroll: t => {
        const hits = Math.round(DRUMROLL_SECONDS / 0.05);
        for (let i = 0; i < hits; i++) noise(t + i * 0.05, 0.06, 0.012 + 0.12 * (i / hits) ** 2, 1200, 7000);
        noise(t + DRUMROLL_SECONDS, 1.2, 0.16, 5000);
    },
    // Shimmer upwards
    unlock: t => {
        [NOTE.C6, NOTE.E6, NOTE.G6].forEach((f, i) => tone(f, t + i * 0.05, 0.5, { gain: 0.08 }));
        tone(NOTE.C5, t, 0.5, { type: 'triangle', gain: 0.12, slideTo: NOTE.C6 });
    },
};

/** Plays a sound and returns a function that fades it out early (a skipped drum roll). */
export function playSound(name: SoundName): () => void {
    if (!isSoundEnabled() || !context || !master || context.state !== 'running') return () => undefined;
    const now = context.currentTime;
    const gain = context.createGain();
    gain.connect(master);
    output = gain;
    SOUNDS[name](now + 0.01);
    output = null;
    return () => {
        if (context) gain.gain.setTargetAtTime(0, context.currentTime, 0.05);
    };
}
