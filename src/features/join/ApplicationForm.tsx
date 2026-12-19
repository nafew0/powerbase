import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/services/supabase';
import { uploadAvatar } from '@/services/s3';
import { Button, ProgressBar } from '@/ui';
import { useRewardContext } from '@/game';
import type { Database } from '@/types';
import { LeaguePicker, useChoices } from './shared';

const intents = { find: 'Find services', offer: 'Offer services', both: 'Both' };
const headings = {
    name: 'Tell us your name', intent: 'What brings you here?', leagues: 'Choose your leagues',
    work: 'What do you offer?', value: 'How will you add value to this community?', heard: 'How did you hear about PowerBase?',
};

export default function ApplicationForm({ joined, submitted }: { joined?: string[]; submitted: () => void }) {
    const { user, profile } = useAuth();
    const [params, setParams] = useSearchParams();
    const invalidSource = 'This QR code is invalid. Open the original link or join without a code.';
    const source = params.get('src')?.trim().toLowerCase() || null;
    const { choices, error: loadError } = useChoices();
    const { celebrate } = useRewardContext();
    const [index, setIndex] = useState(0);
    const [name, setName] = useState(profile?.display_name === 'New User' ? '' : profile?.display_name ?? '');
    const [avatar, setAvatar] = useState(profile?.avatar_url ?? null);
    const [intent, setIntent] = useState<keyof typeof intents>();
    const [ids, setIds] = useState<string[]>(joined ?? []);
    const [trade, setTrade] = useState('');
    const [market, setMarket] = useState('');
    const [value, setValue] = useState('');
    const [heard, setHeard] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const offering = intent === 'offer' || intent === 'both';
    const steps: (keyof typeof headings)[] = ['name','intent'];
    if (!joined) steps.push('leagues');
    if (offering) steps.push('work');
    if (!joined) steps.push('value','heard');
    const step = steps[index];
    const last = index === steps.length - 1;
    const leagues = choices?.leagues.filter(g => ids.includes(g.id)) ?? [];
    const available = (scope: string, slug: string) => scope === 'all' || scope === (slug === 'esmg' ? 'esmg' : 'regional');
    const trades = choices?.trades.filter(t => leagues.some(g => available(t.scope, g.slug))) ?? [];
    const scope = trades.find(t => t.id === trade)?.scope;
    const valid = { name: name.trim(), intent, leagues: ids.length, work: trade && market,
        value: value.trim().length >= 15, heard: heard.trim().length >= 2 }[step];

    async function next(e: FormEvent) {
        e.preventDefault();
        if (busy || !valid || !intent && last) return;
        setError('');
        if (!last) return setIndex(index + 1);
        setBusy(true);
        try {
            // PostgREST accepts null for optional SQL arguments. The generated
            // signature represents all named arguments as non-null.
            const args = {
                p_name: name.trim(), p_avatar: avatar, p_intent: intent, p_leagues: ids,
                p_trade: offering ? trade : null, p_market: offering ? market : null,
                p_contribution: value.trim(), p_heard: heard.trim(), p_source: joined ? null : source,
            };
            const { error } = await supabase.rpc('submit_join', args as Database['public']['Functions']['submit_join']['Args']);
            if (error) {
                setError(error.message === 'Unknown QR source' ? invalidSource
                    : 'Could not save your answers. Check your details and try again.');
                return;
            }
            if (joined) return window.location.replace('/');
            celebrate({ tier: 3, title: 'Application sent', detail: 'Thank you for introducing yourself.' });
            submitted();
        } finally {
            setBusy(false);
        }
    }

    if (!choices) return <p>{loadError || 'Loading leagues…'}</p>;
    return <form className="space-y-5" onSubmit={next}>
        <ProgressBar value={(index + 3) / (steps.length + 2)} label="Your progress" />
        <p className="eyebrow text-pb-accent-text">{joined ? 'Welcome to PowerBase' : 'Your application'}</p>
        <h1 className="text-2xl font-semibold">{headings[step]}</h1>
        <fieldset key={step} disabled={busy} className="min-w-0 space-y-4">
            {step === 'name' && <>
                <label className="block">Full name
                    <input className="input mt-2 w-full" autoComplete="name" required maxLength={80} value={name} onChange={e => setName(e.target.value)} />
                </label>
                <label className="block">Photo (optional)
                    <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="input mt-2 w-full"
                        onChange={async e => {
                            const file = e.target.files?.[0];
                            if (!file || !user) return;
                            setBusy(true); setError('');
                            try { setAvatar((await uploadAvatar(file, user.id)).url); }
                            catch { setError('Photo upload failed. Try an image under 5 MB or continue without it.'); }
                            finally { setBusy(false); }
                        }} />
                </label>
                {avatar && <img alt="Your photo" src={avatar} className="h-16 w-16 rounded-full object-cover" />}
            </>}
            {step === 'intent' && (Object.keys(intents) as (keyof typeof intents)[]).map(key => (
                <Button block key={key} className="min-h-11" aria-pressed={intent === key}
                    variant={intent === key ? 'primary' : 'secondary'} onClick={() => setIntent(key)}>{intents[key]}</Button>
            ))}
            {step === 'leagues' && <>
                <p className="text-pb-muted">Choose one or more. You can join more later.</p>
                <LeaguePicker choices={choices} ids={ids} change={nextIds => { setIds(nextIds); setMarket(''); setTrade(''); }} />
                {choices.leagues.map(g => <p key={g.id} className="text-pb-muted"><strong>{g.name}</strong> · {g.description}</p>)}
            </>}
            {step === 'work' && <>
                <label className="block">Trade or subject
                    <select required className="input mt-2 w-full" value={trade} onChange={e => { setTrade(e.target.value); setMarket(''); }}>
                        <option value="">Choose a trade</option>
                        {trades.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                </label>
                <label className="block">Primary area
                    <select required disabled={!trade} className="input mt-2 w-full" value={market} onChange={e => setMarket(e.target.value)}>
                        <option value="">Choose an area</option>
                        {leagues.filter(g => scope && available(scope, g.slug)).map(g => <optgroup label={g.name} key={g.id}>
                            {choices.markets.filter(m => m.group_id === g.id).map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                        </optgroup>)}
                    </select>
                </label>
            </>}
            {step === 'value' && <label className="block">Write one or two sentences (15–500 characters).
                <textarea required minLength={15} maxLength={500} rows={5} className="input mt-2 w-full" value={value} onChange={e => setValue(e.target.value)} />
            </label>}
            {step === 'heard' && <input aria-label={headings.heard} required minLength={2} maxLength={120} className="input w-full"
                value={heard} placeholder="A friend, a meetup, a business card…" onChange={e => setHeard(e.target.value)} />}
        </fieldset>
        {error && <p role="alert" className="text-danger">{error}</p>}
        {source && error === invalidSource && <Button type="button" variant="ghost" onClick={() => {
            setParams(previous => { previous.delete('src'); return previous; }, { replace: true });
            setError('');
        }}>Continue without a QR code</Button>}
        <div className="flex gap-2">
            {index > 0 && <Button variant="ghost" disabled={busy} onClick={() => { setError(''); setIndex(index - 1); }}>Back</Button>}
            <Button className="min-h-11 flex-1" type="submit" disabled={busy || !valid}>
                {busy ? 'Saving…' : !last ? 'Continue' : joined ? 'Enter PowerBase' : 'Submit application'}
            </Button>
        </div>
    </form>;
}
