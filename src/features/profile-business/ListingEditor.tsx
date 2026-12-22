import { useId, useState } from 'react';
import { Button, Chip, Modal } from '@/ui';
import { saveListing, type BusinessProfile, type Intent, type Lookups } from './business';

const INTENTS: { value: Intent; label: string }[] = [
    { value: 'offer', label: 'I offer services' },
    { value: 'find', label: 'I look for services' },
    { value: 'both', label: 'Both' },
];

/** Areas a member may choose: those of their own leagues (admins: all). */
export function ownMarkets(lookups: Lookups, profile: BusinessProfile, isAdmin: boolean) {
    const mine = lookups.leagues.filter(league => isAdmin || profile.leagues.some(l => l.slug === league.slug));
    return mine.map(league => ({ league, markets: lookups.markets.filter(m => m.group_id === league.id) }));
}

export default function ListingEditor({ profile, lookups, isAdmin, onClose, onSaved }: {
    profile: BusinessProfile; lookups: Lookups; isAdmin: boolean; onClose: () => void; onSaved: () => void;
}) {
    const id = useId();
    const [intent, setIntent] = useState<Intent | null>(profile.intent);
    const [trade, setTrade] = useState(profile.trade_id ?? '');
    const [market, setMarket] = useState(profile.market_id ?? '');
    const [headline, setHeadline] = useState(profile.headline ?? '');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const offers = intent !== 'find';
    const groups = ownMarkets(lookups, profile, isAdmin);
    const scopeOf = (slug: string) => slug === 'esmg' ? 'esmg' : 'regional';
    const fits = (tradeId: string, slug: string) => {
        const scope = lookups.trades.find(t => t.id === tradeId)?.scope;
        return !scope || scope === 'all' || scope === scopeOf(slug);
    };
    const trades = lookups.trades.filter(t => t.scope === 'all' || groups.some(g => scopeOf(g.league.slug) === t.scope));
    const areas = groups.filter(g => !offers || fits(trade, g.league.slug));

    function chooseTrade(value: string) {
        setTrade(value);
        const chosen = groups.find(g => g.markets.some(m => m.id === market));
        if (chosen && !fits(value, chosen.league.slug)) setMarket('');
    }
    async function save() {
        if (!intent) return setError('Choose what you are here for.');
        setBusy(true); setError('');
        try {
            await saveListing({ intent, trade: offers ? trade : '', market, headline });
            onSaved();
        } catch (e) {
            setError((e as Error).message);
            setBusy(false);
        }
    }
    return (
        <Modal open onClose={onClose} title="Your listing" footer={<>
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit" form={`${id}-form`} disabled={busy}>{busy ? 'Saving…' : 'Save listing'}</Button>
        </>}>
            <form id={`${id}-form`} className="space-y-5" onSubmit={e => { e.preventDefault(); void save(); }}>
                <fieldset>
                    <legend className="label">What are you here for?</legend>
                    <div className="flex flex-wrap gap-2">
                        {INTENTS.map(item => <Chip key={item.value} className="min-h-11" selected={intent === item.value} onClick={() => setIntent(item.value)}>{item.label}</Chip>)}
                    </div>
                </fieldset>
                {offers && (
                    <div>
                        <label className="label" htmlFor={`${id}-trade`}>Trade</label>
                        <select id={`${id}-trade`} className="input min-h-11" required value={trade} onChange={e => chooseTrade(e.target.value)}>
                            <option value="">Choose a trade</option>
                            {trades.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                        </select>
                    </div>
                )}
                <div>
                    <label className="label" htmlFor={`${id}-area`}>Main area</label>
                    <select id={`${id}-area`} className="input min-h-11" required value={market} onChange={e => setMarket(e.target.value)}>
                        <option value="">Choose an area</option>
                        {areas.map(g => (
                            <optgroup key={g.league.id} label={g.league.name}>
                                {g.markets.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                            </optgroup>
                        ))}
                    </select>
                    {!groups.length && <p className="mt-1 text-xs text-pb-muted">Join a league first. Areas belong to leagues.</p>}
                </div>
                <div>
                    <label className="label" htmlFor={`${id}-line`}>{offers ? 'What do you offer, in one line?' : 'What are you looking for, in one line?'}</label>
                    <input id={`${id}-line`} className="input min-h-11" required maxLength={120} value={headline} onChange={e => setHeadline(e.target.value)}
                        placeholder={offers ? 'Short films for local cafés and shops' : 'A film for my café opening'} />
                    <p className="mt-1 flex justify-between gap-3 text-xs text-pb-muted"><span>No links here.</span><span className="num">{headline.length}/120</span></p>
                </div>
                {error && <p role="alert" className="text-sm text-danger">{error}</p>}
            </form>
        </Modal>
    );
}
