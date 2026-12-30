import { Fragment, useCallback, useEffect, useState } from 'react';
import { BookOpen, ChevronRight, Compass, Settings2 } from 'lucide-react';
import { Link, Route, Routes } from 'react-router-dom';
import { PB_FEATURES } from '@/config/features';
import { useAuth } from '@/contexts/AuthContext';
import { Button, Card, EmptyState, Page, PageHead, Skeleton } from '@/ui';
import { getGuides, type GuideCard } from './api';
import GuidePage from './GuidePage';

/** Short guides to read. Applicants see the same pages under /join, with only the guides the database gives them. */
export default function LibraryPage({ waiting = false }: { waiting?: boolean }) {
    const base = waiting ? '/join/library' : '/library';
    // Applicants read inside the join screen, which has its own width.
    const Frame = waiting ? Fragment : Page;
    return (
        <Frame>
            <Routes>
                <Route index element={<Shelf base={base} waiting={waiting} />} />
                <Route path=":slug" element={<GuidePage base={base} waiting={waiting} />} />
                <Route path="*" element={<Shelf base={base} waiting={waiting} />} />
            </Routes>
        </Frame>
    );
}

function Shelf({ base, waiting }: { base: string; waiting: boolean }) {
    const { isPlatformAdmin } = useAuth();
    const [guides, setGuides] = useState<GuideCard[]>();
    const [failed, setFailed] = useState(false);
    const load = useCallback(async () => {
        setFailed(false);
        try { setGuides(await getGuides()); } catch { setFailed(true); }
    }, []);
    useEffect(() => { void load(); }, [load]);

    return (
        <div>
            <PageHead title="Library" text={waiting ? 'Read these while you wait. The rest opens when you are approved.' : 'Short guides to read when you have a few minutes.'}>
                {isPlatformAdmin && !waiting && <Link to="/admin/library" className="btn-secondary min-h-11"><Settings2 className="h-4 w-4" aria-hidden="true" />Manage guides</Link>}
            </PageHead>
            <div className="space-y-4">
                {failed && <Card className="space-y-3 text-sm">
                    <p role="alert">The guides did not load. Check your connection and try again.</p>
                    <Button variant="secondary" onClick={() => void load()}>Try again</Button>
                </Card>}
                {!guides && !failed && <div className="space-y-3" role="status" aria-label="Loading guides">{[0, 1, 2].map(n => <Skeleton key={n} className="h-24 w-full" rounded="rounded-2xl" />)}</div>}
                {guides?.length === 0 && <Card><EmptyState icon={<BookOpen className="h-10 w-10 text-pb-accent-text" />} title="No guides yet. They appear here as soon as they are ready." /></Card>}
                {guides && guides.length > 0 && <ul className={`grid gap-4 ${waiting ? '' : 'md:grid-cols-2'}`}>
                    {guides.map(guide => (
                        <li key={guide.id} className="min-w-0">
                            <Link to={`${base}/${guide.slug}`} className="card-hover flex h-full items-center gap-4 p-5">
                                <span className="min-w-0 flex-1">
                                    <span className="eyebrow block">{guide.minutes} {guide.minutes === 1 ? 'minute' : 'minutes'}</span>
                                    <span className="mt-1 block text-lg font-semibold text-pb-text">{guide.title}</span>
                                    {guide.summary && <span className="mt-1 block text-sm text-pb-muted">{guide.summary}</span>}
                                </span>
                                <ChevronRight className="h-5 w-5 shrink-0 text-pb-muted" aria-hidden="true" />
                            </Link>
                        </li>
                    ))}
                </ul>}
                {PB_FEATURES.howItWorks && (
                    <Link to={waiting ? '/join/how-it-works' : '/how-it-works'} className="card-hover flex items-center gap-4 p-5">
                        <Compass className="h-6 w-6 shrink-0 text-pb-accent-text" aria-hidden="true" />
                        <span className="min-w-0 flex-1">
                            <span className="block text-base font-semibold text-pb-text">How PowerBase works</span>
                            <span className="mt-0.5 block text-sm text-pb-muted">Points, streaks, badges, requests and the rest, with the exact numbers.</span>
                        </span>
                        <ChevronRight className="h-5 w-5 shrink-0 text-pb-muted" aria-hidden="true" />
                    </Link>
                )}
            </div>
        </div>
    );
}
