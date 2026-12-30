import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Pencil } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button, Card, EmptyState, Skeleton, Tick } from '@/ui';
import { getGuide, getGuides, markRulesRead, RULES, rulesReadAt, type Guide, type GuideCard } from './api';
import { GuideBody, prepareGuide } from './GuideBody';

const minutes = (n: number) => `${n} ${n === 1 ? 'minute' : 'minutes'} to read`;

/** One guide, with its parts beside it, the next one below, and for the rules the last step. */
export default function GuidePage({ base, waiting = false }: { base: string; waiting?: boolean }) {
    const { slug = '' } = useParams();
    const { isPlatformAdmin } = useAuth();
    const [guide, setGuide] = useState<Guide | null>();
    const [others, setOthers] = useState<GuideCard[]>([]);
    const [failed, setFailed] = useState(false);

    const load = useCallback(async () => {
        setFailed(false);
        try {
            const [found, all] = await Promise.all([getGuide(slug), getGuides()]);
            setGuide(found);
            setOthers(all);
        } catch { setFailed(true); }
    }, [slug]);
    useEffect(() => { setGuide(undefined); window.scrollTo(0, 0); void load(); }, [load]);
    useEffect(() => {
        if (!guide) return;
        const before = document.title;
        document.title = `${guide.title} · PowerBase`;
        return () => { document.title = before; };
    }, [guide]);
    const text = useMemo(() => guide ? prepareGuide(guide.body, waiting) : null, [guide, waiting]);

    // Applicants have "Back to my application" above the page.
    const back = waiting ? null : <Link to={base} className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-pb-accent-text hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Library</Link>;
    if (failed) return <>{back}<Card className="space-y-3 text-sm">
        <p role="alert">This guide did not load. Check your connection and try again.</p>
        <Button variant="secondary" onClick={() => void load()}>Try again</Button>
    </Card></>;
    if (guide === undefined || (guide && !text)) return <>{back}<Card className="space-y-4" role="status" aria-label="Loading the guide">
        <Skeleton className="h-7 w-2/3" />{[0, 1, 2, 3, 4].map(n => <Skeleton key={n} className="h-4 w-full" />)}
    </Card></>;
    if (!guide || !text) return <>{back}<Card><EmptyState title={waiting ? 'This guide opens when you are approved, or it is not here anymore.' : 'This guide is not here. It may have been hidden.'} action={<Link className="btn-secondary" to={base}>See all guides</Link>} /></Card></>;

    const at = others.findIndex(other => other.id === guide.id);
    const next = at < 0 ? undefined : others[at + 1] ?? (others.length > 1 ? others[0] : undefined);
    return (
        <div className="space-y-4">
            <div className={`flex items-center justify-between gap-3 ${waiting ? 'hidden' : ''}`}>
                {back}
                {isPlatformAdmin && !waiting && <Link to={`/admin/library/${guide.slug}`} className="btn-ghost min-h-11"><Pencil className="h-4 w-4" aria-hidden="true" />Edit</Link>}
            </div>
            <div className={text.headings.length > 2 && !waiting ? 'xl:grid xl:grid-cols-rail xl:gap-6' : ''}>
                <div className="min-w-0 space-y-4">
                    <Card padded={false} className="px-5 py-6 sm:px-8 sm:py-8">
                        <article className="mx-auto max-w-[46rem]">
                            <header className="mb-6 border-b border-pb-border pb-6">
                                <p className="eyebrow">{minutes(guide.minutes)}{!guide.published_at && ' · Hidden'}</p>
                                <h1 className="mt-2 text-2xl text-pb-text">{guide.title}</h1>
                                {guide.summary && <p className="mt-2 text-base text-pb-muted">{guide.summary}</p>}
                            </header>
                            <GuideBody html={text.html} />
                        </article>
                    </Card>
                    {guide.slug === RULES && <RulesDone waiting={waiting} />}
                    {next && (
                        <Link to={`${base}/${next.slug}`} className="card-hover flex min-h-11 items-center gap-4 p-5">
                            <span className="min-w-0 flex-1">
                                <span className="eyebrow block">{at + 1 < others.length ? 'Next guide' : 'Start again with'}</span>
                                <span className="mt-1 block text-base font-semibold text-pb-text">{next.title}</span>
                                <span className="mt-0.5 block text-sm text-pb-muted">{minutes(next.minutes)}</span>
                            </span>
                            <ArrowRight className="h-5 w-5 shrink-0 text-pb-accent-text" aria-hidden="true" />
                        </Link>
                    )}
                </div>
                {text.headings.length > 2 && !waiting && (
                    <nav aria-label="In this guide" className="hidden xl:block">
                        <div className="sticky top-24 space-y-2 border-l border-pb-border pl-4">
                            <p className="eyebrow">In this guide</p>
                            <ul className="text-sm">
                                {text.headings.map(heading => <li key={heading.id}><a href={`#${heading.id}`} className="block py-1.5 text-pb-muted transition-colors hover:text-pb-text">{heading.text}</a></li>)}
                            </ul>
                        </div>
                    </nav>
                )}
            </div>
        </div>
    );
}

/** The last checklist step. The reward plays by itself (docs/REWARD_CONTRACT.md); applicants see it once they are in. */
function RulesDone({ waiting }: { waiting: boolean }) {
    const [readAt, setReadAt] = useState<string | null>();
    const [justNow, setJustNow] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    useEffect(() => { rulesReadAt().then(setReadAt, () => setReadAt(null)); }, []);

    async function done() {
        setBusy(true);
        setError('');
        try {
            await markRulesRead();
            setJustNow(true);
            setReadAt(new Date().toISOString());
        } catch { setError('That was not saved. Please try again.'); }
        finally { setBusy(false); }
    }
    return (
        <Card className="space-y-3 text-sm" aria-live="polite">
            {readAt ? (
                <p className="flex items-center gap-3 text-pb-text">
                    <Tick size={24} draw={justNow} />
                    <span>{justNow ? 'Thank you. ' : ''}You read the rules{justNow ? '' : ` on ${new Date(readAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}`}.{waiting && ' That step of your welcome checklist is already done.'}</span>
                </p>
            ) : <>
                <p className="text-pb-muted">Reading the rules is one of the six steps of the welcome checklist.</p>
                <Button size="lg" className="w-full sm:w-auto" disabled={busy || readAt === undefined} onClick={() => void done()}>I have read the rules</Button>
                {error && <p role="alert" className="text-danger">{error}</p>}
            </>}
        </Card>
    );
}
