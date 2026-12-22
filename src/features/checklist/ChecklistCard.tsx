import { useEffect, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CHECKLIST_STEPS, type ChecklistStep, type GameState } from '@/game/contract';
import { CHECKLIST_COPY } from '@/game/copy';
import { Card, ProgressBar, Tick } from '@/ui';
import { doneCount, openStep } from './steps';

/** The six welcome steps. A step that is ticked while you look at it draws its tick. */
export function ChecklistCard({ game, short = false }: { game: GameState; short?: boolean }) {
    const known = useRef(game.steps);
    const [fresh, setFresh] = useState<ChecklistStep[]>([]);
    useEffect(() => {
        const added = game.steps.filter(step => !known.current.includes(step));
        known.current = game.steps;
        if (added.length) setFresh(added);
    }, [game.steps]);

    const done = doneCount(game);
    const open = CHECKLIST_STEPS.filter(step => !game.steps.includes(step));
    const finished = CHECKLIST_STEPS.filter(step => game.steps.includes(step));
    // The rail keeps to what is next; the Me page shows all six.
    const shown = short ? [...finished.filter(step => fresh.includes(step)), ...open.slice(0, 3)] : [...open, ...finished];

    return (
        <Card className="space-y-4" id="checklist">
            <div className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                    <h2 className="text-lg text-pb-text">Welcome checklist</h2>
                    <span className="text-sm text-pb-muted num">{done} of 6</span>
                </div>
                <ProgressBar value={done / 6} label="Welcome checklist" celebrateAtFull />
            </div>
            <ul className="-mx-2">
                {shown.map(step => {
                    if (game.steps.includes(step)) {
                        return (
                            <li key={step} className="flex min-h-11 items-center gap-3 px-2 py-1.5 text-sm text-pb-muted">
                                <Tick size={22} draw={fresh.includes(step)} delay={0.3} />
                                {CHECKLIST_COPY[step]}
                            </li>
                        );
                    }
                    const { title, hint, to } = openStep(step, game);
                    return (
                        <li key={step}>
                            <Link to={to} className="group flex min-h-11 items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-pb-raised/60">
                                <span className="h-[22px] w-[22px] shrink-0 rounded-full border-2 border-dashed border-pb-muted/50 transition-colors group-hover:border-pb-accent" aria-hidden="true" />
                                <span className="min-w-0 flex-1">
                                    <span className="block text-sm font-medium text-pb-text">{title}</span>
                                    <span className="block text-xs text-pb-muted">{hint}</span>
                                </span>
                                <ChevronRight className="h-4 w-4 shrink-0 text-pb-muted transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                            </Link>
                        </li>
                    );
                })}
            </ul>
            {short && open.length > 3 && <Link to="/me" className="block text-sm font-medium text-pb-accent-text hover:underline">See all six</Link>}
        </Card>
    );
}

export default ChecklistCard;
