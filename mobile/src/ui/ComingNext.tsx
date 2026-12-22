import { Screen } from './Screen';
import { Txt } from './Txt';

/** Stand-in for a tab whose phase has not been built (docs/MOBILE_PLAN.md §8). */
export function ComingNext({ title, text, seed }: { title: string; text: string; seed: number }) {
    return <Screen title={title} seed={seed}><Txt v="lead" color="muted">{text}</Txt></Screen>;
}
