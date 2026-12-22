import { useRef } from 'react';

/**
 * Lets a text field keep its own text. Writing the text back on every letter
 * loses letters on a slow phone: an older value lands on top of newer typing.
 * The field starts again only for a value that was not typed here.
 */
export function useOwnText(value: string | undefined, onChangeText?: (text: string) => void) {
    const typed = useRef(new Set([value]));
    const round = useRef({ key: 0, start: value });
    if (!typed.current.has(value)) {
        typed.current = new Set([value]);
        round.current = { key: round.current.key + 1, start: value };
    }
    return {
        key: round.current.key,
        defaultValue: round.current.start,
        onChangeText: (text: string) => { typed.current.add(text); onChangeText?.(text); },
    };
}
