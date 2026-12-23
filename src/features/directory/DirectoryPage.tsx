import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, Star, Users } from 'lucide-react';
import { PB_FEATURES } from '@/config/features';
import { useAuth } from '@/contexts/AuthContext';
import { Button, Chip, EmptyState, Skeleton } from '@/ui';
import { PAGE_SIZE, searchDirectory, useLookups, type DirectoryRow } from '../profile-business/business';
import ListingCard from './ListingCard';

// The filters live in the address, so Back returns to the same results.
export default function DirectoryPage() {
    const { user } = useAuth();
    const { lookups, failed: listsFailed } = useLookups();
    const [params, setParams] = useSearchParams();
    const query = params.get('q') ?? '';
    const trade = params.get('trade') ?? '';
    const area = params.get('area') ?? '';
    const league = params.get('league') ?? '';
    const [text, setText] = useState(query);
    const [rows, setRows] = useState<DirectoryRow[]>();
    const [failed, setFailed] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const latest = useRef(0);

    const change = useCallback((next: Record<string, string>) => {
        setParams(current => {
            const updated = new URLSearchParams(current);
            for (const [key, value] of Object.entries(next)) {
                if (value) updated.set(key, value); else updated.delete(key);
            }
            return updated;
        }, { replace: true });
    }, [setParams]);

    useEffect(() => {
        if (text.trim() === query) return;
        const timer = window.setTimeout(() => {
            // Someone who just opened a profile has left, even while that page still loads.
            if (window.location.pathname.startsWith('/directory')) change({ q: text.trim() });
        }, 300);
        return () => window.clearTimeout(timer);
    }, [text, query, change]);

    const load = useCallback(async (offset: number) => {
        const request = ++latest.current;
        setFailed(false);
        if (offset) setLoadingMore(true); else setRows(undefined);
        try {
            const page = await searchDirectory({ query, trade, area, league, offset });
            // A slower, older answer must not replace a newer one.
            if (request !== latest.current) return;
            setRows(current => offset && current
                ? [...current, ...page.filter(row => !current.some(seen => seen.user_id === row.user_id))] : page);
        } catch {
            if (request === latest.current) setFailed(true);
        } finally {
            if (request === latest.current) setLoadingMore(false);
        }
    }, [query, trade, area, league]);
    useEffect(() => { void load(0); }, [load]);

    const total = rows?.[0]?.total ?? 0;
    const filtered = Boolean(query || trade || area || league);
    const areaLeagues = lookups?.leagues.filter(item => !league || item.id === league) ?? [];

    return (
        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-semibold text-pb-text">Directory</h1>
                    <p className="mt-1 text-sm text-pb-muted">Find a member by trade, area or name.</p>
                </div>
                {PB_FEATURES.contacts && <Link to="/contacts" className="btn-secondary min-h-11"><Star className="h-4 w-4" />Saved contacts</Link>}
            </div>

            <div role="search" className="mb-6 space-y-3">
                <div className="grid gap-3 md:grid-cols-[2fr_1fr_1fr]">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-pb-muted" />
                        <input type="search" className="input min-h-11 pl-9" aria-label="Search the directory" maxLength={100}
                            placeholder="Try “videographer Miami”" value={text} onChange={e => setText(e.target.value)} />
                    </div>
                    <select className="input min-h-11" aria-label="Trade" value={trade} disabled={!lookups} onChange={e => change({ trade: e.target.value })}>
                        <option value="">All trades</option>
                        {lookups?.trades.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                    </select>
                    <select className="input min-h-11" aria-label="Area" value={area} disabled={!lookups} onChange={e => change({ area: e.target.value })}>
                        <option value="">All areas</option>
                        {areaLeagues.map(item => (
                            <optgroup key={item.id} label={item.name}>
                                {lookups?.markets.filter(m => m.group_id === item.id).map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                            </optgroup>
                        ))}
                    </select>
                </div>
                {!listsFailed && (
                    <div role="group" aria-label="League" className="flex min-h-11 flex-wrap gap-2">
                        <Chip className="min-h-11" selected={!league} onClick={() => change({ league: '' })}>All leagues</Chip>
                        {lookups?.leagues.map(item => (
                            <Chip key={item.id} className="min-h-11" league={item.name} selected={league === item.id} onClick={() => {
                                // An area of another league would leave no results.
                                const keepsArea = lookups.markets.some(m => m.id === area && m.group_id === item.id);
                                change(league === item.id ? { league: '' } : { league: item.id, ...(keepsArea ? {} : { area: '' }) });
                            }}>{item.name}</Chip>
                        ))}
                    </div>
                )}
                {listsFailed && <p role="alert" className="text-sm text-danger">The filters could not be loaded. Search still works.</p>}
            </div>

            <div className="mb-3 flex min-h-5 flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm">
                <p aria-live="polite" className="text-pb-muted num">
                    {rows && !failed && rows.length > 0 && `${total} ${total === 1 ? 'member' : 'members'}`}
                </p>
                {/* The request form can start from the same trade and area. */}
                {PB_FEATURES.requests && trade && area && (
                    <Link to={`/requests?${new URLSearchParams({ tab: 'new', trade, area })}`} className="btn-secondary min-h-11">Ask with a request</Link>
                )}
            </div>
            {failed && !rows ? <EmptyState title="The directory could not be loaded." action={<Button onClick={() => void load(0)}>Try again</Button>} />
                : !rows ? (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading members">
                        {[0, 1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-52 w-full" rounded="rounded-2xl" />)}
                    </div>
                ) : rows.length ? (
                    <>
                        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {rows.map(row => (
                                <li key={row.user_id} className="min-w-0">
                                    <ListingCard member={row} own={row.user_id === user?.id} saved={row.saved}
                                        onSavedChange={saved => setRows(current => current?.map(item => item.user_id === row.user_id ? { ...item, saved } : item))} />
                                </li>
                            ))}
                        </ul>
                        {rows.length < total && (
                            <div className="mt-6 text-center">
                                {failed && <p role="alert" className="mb-2 text-sm text-danger">More members could not be loaded.</p>}
                                <Button variant="secondary" disabled={loadingMore} onClick={() => void load(rows.length)}>
                                    {loadingMore ? 'Loading…' : `Show ${Math.min(PAGE_SIZE, total - rows.length)} more`}
                                </Button>
                            </div>
                        )}
                    </>
                ) : (
                    <EmptyState icon={<Users className="h-12 w-12 text-pb-accent-text" />}
                        title={filtered ? 'Nobody matches yet. Try fewer words or another area.' : 'The first listings are on their way.'}
                        action={filtered && <Button variant="secondary" onClick={() => { setText(''); setParams({}, { replace: true }); }}>Clear the search</Button>} />
                )}
        </div>
    );
}
