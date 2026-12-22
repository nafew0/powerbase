import { useRef, useState, type KeyboardEvent } from 'react';

export interface Bar { label: string; value: number | null; text: string; running: boolean }

/**
 * One number over the weeks, with its goal as a dashed line. One series, so one
 * colour; the running week is an outline because it is not finished. Hover, or
 * tab in and use the arrow keys, for the counts. The table below the chart has
 * the same values.
 */
export function WeekBars({ bars, goal, goalText, name }: { bars: Bar[]; goal: number; goalText: string; name: string }) {
    const [at, setAt] = useState<number>();
    const row = useRef<HTMLDivElement>(null);
    const top = Math.max(goal, ...bars.map(bar => bar.value ?? 0)) * 1.12;
    const shown = at === undefined ? undefined : bars[at];

    function walk(event: KeyboardEvent) {
        const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
        if (!step || at === undefined) return;
        event.preventDefault();
        const next = Math.min(bars.length - 1, Math.max(0, at + step));
        (row.current?.children[next] as HTMLElement | undefined)?.focus();
    }
    return (
        <div>
            <div className="relative h-32 border-b border-pb-border">
                <div className="pointer-events-none absolute inset-x-0 z-10 border-t-[1.5px] border-dashed border-pb-muted" style={{ bottom: `${goal / top * 100}%` }} aria-hidden="true">
                    <span className="absolute -top-5 left-0 rounded bg-pb-surface pr-1.5 text-xs text-pb-muted num">Goal {goalText}</span>
                </div>
                <div ref={row} role="group" aria-label={`${name} by week. Use the arrow keys.`} className="absolute inset-0 flex" onKeyDown={walk}>
                    {bars.map((bar, index) => (
                        <button key={bar.label} type="button" tabIndex={index === (at ?? bars.length - 2) ? 0 : -1} aria-label={`${bar.running ? 'This week so far' : `Week of ${bar.label}`}: ${bar.text}`}
                            className="group flex h-full min-w-0 flex-1 cursor-default items-end justify-center rounded-t-lg px-[3px]"
                            onPointerEnter={() => setAt(index)} onPointerLeave={() => setAt(undefined)} onFocus={() => setAt(index)} onBlur={() => setAt(undefined)}>
                            {bar.value === null
                                ? <span className="mb-1 text-xs text-pb-muted" aria-hidden="true">–</span>
                                : <span className={`block w-full max-w-6 rounded-t transition-[filter] group-hover:brightness-110 ${bar.running ? 'border border-b-0 border-pb-accent bg-pb-accent/15' : 'bg-pb-accent'}`} style={{ height: `max(2px, ${bar.value / top * 100}%)` }} />}
                        </button>
                    ))}
                </div>
                {shown && at !== undefined && (
                    <div className="pointer-events-none absolute bottom-full z-20 mb-1 w-max max-w-[14rem] rounded-xl border border-pb-border bg-pb-surface px-3 py-2 text-xs"
                        style={at < bars.length / 2 ? { left: `${at / bars.length * 100}%` } : { right: `${(bars.length - 1 - at) / bars.length * 100}%` }}>
                        <span className="block text-sm font-semibold text-pb-text">{shown.text}</span>
                        <span className="text-pb-muted">{shown.running ? 'This week so far' : `Week of ${shown.label}`}</span>
                    </div>
                )}
            </div>
            <div className="flex text-xs text-pb-muted num" aria-hidden="true">
                {bars.map((bar, index) => <span key={bar.label} className={`flex min-w-0 flex-1 justify-center pt-1.5 ${(bars.length - 1 - index) % 2 ? 'invisible' : ''}`}><span className="whitespace-nowrap">{bar.running ? 'Now' : bar.label}</span></span>)}
            </div>
        </div>
    );
}

export default WeekBars;
