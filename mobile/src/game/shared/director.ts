// Copied from src/game/director.ts by scripts/sync-game.mjs. Change it there.
import { enqueue, isOverlay } from './moments.ts';
import type { RewardEvent } from './types.ts';

/** How long a small reward has the screen to itself before the next one starts. */
export const HOLD_MS = { 1: 1000, 2: 1000, 3: 1300 } as const;
const AFTER_OVERLAY_MS = 450;
const RETRY_WHILE_TYPING_MS = 400;

export interface Stage {
    play: (event: RewardEvent) => void;
    /** More points while the coins are in the air: "+3" becomes "+6". */
    join: (points: number) => void;
    /** A full-screen moment never opens over someone who is typing. */
    isTyping: () => boolean;
}

/** Decides what plays when: one thing at a time, in order (docs/DESIGN.md §7.1). */
export class RewardDirector {
    private waiting: RewardEvent[] = [];
    private playing: RewardEvent | null = null;
    private timer: ReturnType<typeof setTimeout> | null = null;
    private open = false;

    constructor(private readonly stage: Stage) {}

    /** The visuals are loaded: start with whatever came in before. */
    start() {
        this.open = true;
        this.next();
    }

    add(events: RewardEvent[]) {
        const rest = events.filter(event => !this.joined(event));
        this.waiting = enqueue(this.waiting, rest);
        this.next();
    }

    /** The member closed the full-screen moment. */
    closed() {
        if (!this.playing || !isOverlay(this.playing)) return;
        this.playing = null;
        this.wait(AFTER_OVERLAY_MS);
    }

    stop() {
        this.open = false;
        this.playing = null;
        if (this.timer) clearTimeout(this.timer);
        this.timer = null;
    }

    private joined(event: RewardEvent): boolean {
        const now = this.playing;
        if (event.tier !== 1 || now?.tier !== 1 || now.counted !== event.counted) return false;
        this.stage.join(event.points);
        return true;
    }

    private next() {
        const event = this.waiting[0];
        if (!this.open || this.playing || this.timer || !event) return;
        if (isOverlay(event) && this.stage.isTyping()) return this.wait(RETRY_WHILE_TYPING_MS);
        this.waiting = this.waiting.slice(1);
        this.playing = event;
        this.stage.play(event);
        if (event.tier < 4) this.wait(HOLD_MS[event.tier as 1 | 2 | 3], true);
    }

    private wait(ms: number, finishes = false) {
        this.timer = setTimeout(() => {
            this.timer = null;
            if (finishes) this.playing = null;
            this.next();
        }, ms);
    }
}
