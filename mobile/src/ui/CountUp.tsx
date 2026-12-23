import { useEffect, useRef, useState } from 'react';
import { Txt } from './Txt';
import { useStill } from '@/game/settings';

type TxtProps = React.ComponentProps<typeof Txt>;

/** A number that rolls to its new value. Screen readers hear only the result. */
export function CountUp({ value, ms = 900, ...props }: { value: number; ms?: number } & Omit<TxtProps, 'children'>) {
    const still = useStill();
    const [shown, setShown] = useState(still ? value : 0);
    const from = useRef(shown);
    useEffect(() => {
        if (still) { setShown(value); from.current = value; return; }
        const start = from.current;
        const began = Date.now();
        let frame = 0;
        const step = () => {
            const p = Math.min(1, (Date.now() - began) / ms);
            const now = Math.round(start + (value - start) * (1 - (1 - p) ** 4));
            from.current = now;
            setShown(now);
            if (p < 1) frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
        return () => cancelAnimationFrame(frame);
    }, [ms, still, value]);
    return <Txt accessibilityLabel={String(value)} {...props}>{shown.toLocaleString('en-US')}</Txt>;
}
