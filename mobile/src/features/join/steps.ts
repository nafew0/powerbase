// The application's steps and checks: the same rules as the web form
// (src/features/join/ApplicationForm.tsx). Tested in test/join.check.ts.

export interface Choices {
    leagues: { id: string; name: string; slug: string; description: string | null }[];
    trades: { id: string; name: string; scope: string }[];
    markets: { id: string; name: string; group_id: string }[];
}

export type Intent = 'find' | 'offer' | 'both';
export type Step = 'name' | 'intent' | 'leagues' | 'work' | 'value' | 'heard' | 'terms';

export interface Answers {
    name: string;
    avatar: string | null;
    intent: Intent | null;
    leagues: string[];
    trade: string | null;
    market: string | null;
    value: string;
    heard: string;
    agreed: boolean;
}

export const EMPTY_ANSWERS: Answers = { name: '', avatar: null, intent: null, leagues: [], trade: null, market: null, value: '', heard: '', agreed: false };

/** Invited people skip the leagues and both questions. Everyone accepts the terms. */
export function stepsFor(intent: Intent | null, invited: boolean): Step[] {
    const steps: Step[] = ['name', 'intent'];
    if (!invited) steps.push('leagues');
    if (intent === 'offer' || intent === 'both') steps.push('work');
    if (!invited) steps.push('value', 'heard');
    steps.push('terms');
    return steps;
}

const fits = (scope: string, slug: string) => scope === 'all' || scope === (slug === 'esmg' ? 'esmg' : 'regional');

export function tradesFor(choices: Choices, leagueIds: string[]) {
    const leagues = choices.leagues.filter(league => leagueIds.includes(league.id));
    return choices.trades.filter(trade => leagues.some(league => fits(trade.scope, league.slug)));
}

/** Areas grouped by league, only from leagues where the trade exists. */
export function areasFor(choices: Choices, leagueIds: string[], tradeId: string | null) {
    const scope = choices.trades.find(trade => trade.id === tradeId)?.scope;
    if (!scope) return [];
    return choices.leagues
        .filter(league => leagueIds.includes(league.id) && fits(scope, league.slug))
        .map(league => ({ league, areas: choices.markets.filter(market => market.group_id === league.id) }));
}

export function isReady(step: Step, a: Answers): boolean {
    switch (step) {
        case 'name': return a.name.trim().length >= 1 && a.name.trim().length <= 80;
        case 'intent': return a.intent !== null;
        case 'leagues': return a.leagues.length > 0;
        case 'work': return Boolean(a.trade && a.market);
        case 'value': return a.value.trim().length >= 15 && a.value.trim().length <= 500;
        case 'heard': return a.heard.trim().length >= 2 && a.heard.trim().length <= 120;
        case 'terms': return a.agreed;
    }
}
