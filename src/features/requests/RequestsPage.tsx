import { useCallback, useEffect, useState } from 'react';
import { Route, Routes, useSearchParams } from 'react-router-dom';
import { ClipboardList, Inbox } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Button, EmptyState, Skeleton, Tabs } from '@/ui';
import NewRequest from './NewRequest';
import { BuyerCard, ProviderCard } from './RequestCard';
import RequestDetail from './RequestDetail';
import { getForMe, getMine, MAX_OPEN, nextOpening, useLiveReload, type BuyerRequest, type ProviderRequest } from './requests';

type Tab = 'new' | 'mine' | 'for-me';
const isTab = (value: string | null): value is Tab => value === 'new' || value === 'mine' || value === 'for-me';

export default function RequestsPage() {
    return (
        <Routes>
            <Route index element={<RequestTabs />} />
            <Route path=":id" element={<RequestDetail />} />
        </Routes>
    );
}

function RequestTabs() {
    const { user } = useAuth();
    const [params, setParams] = useSearchParams();
    const [lists, setLists] = useState<{ mine: BuyerRequest[]; forMe: ProviderRequest[] }>();
    const [failed, setFailed] = useState(false);
    const [first, setFirst] = useState<Tab>();

    const load = useCallback(async () => {
        try {
            const [mine, forMe] = await Promise.all([getMine(), getForMe()]);
            setLists({ mine, forMe });
            setFailed(false);
            // Without a tab in the address, start where something is waiting.
            // Later reloads must not move the member to another tab.
            setFirst(current => current ?? (forMe.some(r => r.can_answer && !r.my_interest) ? 'for-me' : mine.length ? 'mine' : forMe.length ? 'for-me' : 'new'));
        } catch { setFailed(true); }
    }, []);
    useEffect(() => { void load(); }, [load]);
    useLiveReload(user?.id, load, lists ? nextOpening([...lists.mine, ...lists.forMe]) : null);

    const wanted = params.get('tab');
    const tab = isTab(wanted) ? wanted : params.has('trade') ? 'new' : first;
    const show = (value: Tab) => setParams({ tab: value }, { replace: true });
    const open = lists?.mine.filter(r => r.status === 'open').length ?? 0;
    const waiting = lists?.forMe.filter(r => r.can_answer && !r.my_interest).length ?? 0;

    return (
        <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
            <h1 className="text-2xl font-semibold text-pb-text">Requests</h1>
            <p className="mt-1 text-sm text-pb-muted">Say what you need. The right people answer, and you choose.</p>
            <Tabs<Tab> className="mb-6 mt-5" value={tab ?? 'new'} onChange={show} tabs={[
                { value: 'new', label: 'New' },
                { value: 'mine', label: 'Mine', count: open || undefined },
                { value: 'for-me', label: 'For me', count: waiting || undefined },
            ]} />
            {failed && lists && <p role="alert" className="mb-4 text-sm text-danger">The latest changes could not be loaded.</p>}
            {failed && !lists ? <EmptyState title="Your requests could not be loaded." action={<Button onClick={() => void load()}>Try again</Button>} />
                : !lists || !tab ? <div className="space-y-4" role="status" aria-label="Loading">{[0, 1].map(i => <Skeleton key={i} className="h-44 w-full" rounded="rounded-2xl" />)}</div>
                    : tab === 'new' ? (open >= MAX_OPEN
                        ? <EmptyState icon={<ClipboardList className="h-12 w-12 text-pb-accent-text" />} title={`You have ${MAX_OPEN} open requests. Close one to send another.`}
                            action={<Button onClick={() => show('mine')}>See my requests</Button>} />
                        : <NewRequest />)
                        : tab === 'mine' ? (lists.mine.length
                            ? <ul className="space-y-4">{lists.mine.map(r => <li key={r.id}><BuyerCard request={r} /></li>)}</ul>
                            : <EmptyState icon={<ClipboardList className="h-12 w-12 text-pb-accent-text" />} title="You have not asked for anything yet."
                                action={<Button onClick={() => show('new')}>Ask for a service</Button>} />)
                            : lists.forMe.length
                                ? <ul className="space-y-4">{lists.forMe.map(r => <li key={r.id}><ProviderCard request={r} /></li>)}</ul>
                                : <EmptyState icon={<Inbox className="h-12 w-12 text-pb-accent-text" />}
                                    title="No requests for you right now. They match the trade and areas on your profile." />}
        </div>
    );
}
