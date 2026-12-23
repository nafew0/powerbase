import type { BuyerRequest, ProviderRequest, RequestBase } from '../../api/requests';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const first = (name: string) => name.split(' ')[0];

/** "today at 10:20", "tomorrow at 10:20", "on Monday at 10:20", "on 6 January". In the phone's own time. */
export function dayTime(iso: string, now = Date.now()): string {
    const date = new Date(iso);
    const midnight = (value: number | Date) => { const day = new Date(value); day.setHours(0, 0, 0, 0); return day.getTime(); };
    const days = Math.round((midnight(date) - midnight(now)) / DAY);
    const time = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    if (days === 0) return `today at ${time}`;
    if (days === 1) return `tomorrow at ${time}`;
    if (days === -1) return `yesterday at ${time}`;
    if (Math.abs(days) < 7) return `on ${date.toLocaleDateString('en-US', { weekday: 'long' })} at ${time}`;
    return `on ${onDay(iso)}`;
}
/** "January 6". */
export const onDay = (iso: string | number) => new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });

/** What is left of the holder's 24 hours: how full the ring is, and the clock in it. */
export function holderTime(opensAt: string, now = Date.now()): { value: number; big: string; small: string; spoken: string } {
    const left = Math.max(0, Date.parse(opensAt) - now);
    const [h, m, s] = [Math.floor(left / HOUR), Math.floor(left / 60_000) % 60, Math.floor(left / 1000) % 60];
    return {
        value: Math.min(1, left / DAY),
        big: h ? `${h}h` : `${m}m`,
        small: h ? `${m}m` : `${s}s`,
        spoken: h ? `${h} hours and ${m} minutes left` : `${m} minutes left`,
    };
}

const CLOSED: Record<NonNullable<BuyerRequest['close_reason']>, string> = {
    connected: 'Closed. You connected.', not_needed: 'Closed. No longer needed.', no_match: 'Closed without a match.',
    expired: 'Closed after 14 days.', left_league: 'Closed when you left the league.',
};
const people = (n: number) => (n === 1 ? '1 person is interested' : `${n} people are interested`);

/** Where a buyer's own request stands, in one line. */
export function buyerLine(request: BuyerRequest): string {
    if (request.status === 'closed') {
        if (request.connected && request.connected_with) return `Closed. You connected with ${request.connected_with}.`;
        return request.close_reason ? CLOSED[request.close_reason] : 'Closed.';
    }
    const count = request.interested.length;
    if (request.with_holder) {
        const holder = request.holder ? first(request.holder.display_name) : 'The badge holder';
        return count ? `${holder} sees it first, and is interested.` : `${holder} holds this badge and sees it first.`;
    }
    return count ? `${people(count)}.` : 'Open to everyone who matches. No answers yet.';
}

export function providerLine(request: ProviderRequest): string {
    if (request.status === 'closed') return 'Closed.';
    if (request.my_interest) return `You are interested. Now it is ${first(request.buyer.display_name)}’s turn.`;
    return request.with_holder ? 'Only you can see this now.' : `Open until ${onDay(request.closes_at)}.`;
}

/** The people a buyer can name when asked with whom they talked, each once. */
export function peopleOn(request: BuyerRequest): { user_id: string; display_name: string }[] {
    const all = [...request.interested, ...(request.recommendation ? [request.recommendation] : [])];
    return all.filter((person, i) => all.findIndex(other => other.user_id === person.user_id) === i);
}

/** The soonest moment one of these opens to everyone. */
export function nextOpening(requests: RequestBase[], now = Date.now()): number | null {
    const times = requests.filter(request => request.with_holder).map(request => Date.parse(request.opens_at)).filter(time => time > now);
    return times.length ? Math.min(...times) : null;
}

export interface Step { text: string; state: 'done' | 'now' | 'later' }
/** What happened to an open request and what comes next. */
export function timeline(request: BuyerRequest, now = Date.now()): Step[] {
    const created = Date.parse(request.created_at);
    const held = Date.parse(request.opens_at) > created;
    const steps: Step[] = [{ text: `Sent to ${held && request.holder ? request.holder.display_name : held ? 'the badge holder' : 'everyone who matches'} ${dayTime(request.created_at, now)}`, state: 'done' }];
    if (held) steps.push({ text: `${request.with_holder ? 'Opens' : 'Opened'} to everyone who matches ${dayTime(request.opens_at, now)}`, state: request.with_holder ? 'now' : 'done' });
    if (!request.connected) {
        const asks = [3, 7].map(day => created + day * DAY).find(time => time > now);
        if (request.follow_up) steps.push({ text: 'Tell us if you talked to anyone', state: 'now' });
        else if (asks) steps.push({ text: `We ask if you talked to anyone on ${onDay(asks)}`, state: 'later' });
    }
    steps.push({ text: `Closes on ${onDay(request.closes_at)}`, state: 'later' });
    if (!steps.some(step => step.state === 'now')) { const next = steps.find(step => step.state === 'later'); if (next) next.state = 'now'; }
    return steps;
}
