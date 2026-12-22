import { useRef } from 'react';
import type { GameState } from '@/game/contract';
import { doneCount } from './steps';

/** Shows the checklist while steps are open, and stays for the rest of the visit when the last one is ticked. */
export function useChecklistOpen(game: GameState | null): boolean {
    const wasOpen = useRef(false);
    if (game?.competes && doneCount(game) < 6) wasOpen.current = true;
    return Boolean(game?.competes) && wasOpen.current;
}
