import { lazy, Suspense, useCallback, useEffect, useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, Pencil, Plus } from 'lucide-react';
import { Link, Route, Routes, useNavigate } from 'react-router-dom';
import { Button, Card, Chip, EmptyState, Modal, Skeleton, askFirst, tell } from '@/ui';
import { AdminPage } from '../join/shared';
import { createGuide, getGuides, orderGuides, publishGuide, RULES, type GuideCard } from './api';

const AdminGuideEditor = lazy(() => import('./AdminGuideEditor'));
const day = (at: string) => new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

/** Admin, Library: write, order, publish and hide guides. */
export default function AdminLibraryPage() {
    return (
        <Routes>
            <Route index element={<AdminPage title="Library"><Shelf /></AdminPage>} />
            <Route path=":slug" element={<Suspense fallback={<Skeleton className="h-96 w-full" rounded="rounded-2xl" />}><AdminGuideEditor /></Suspense>} />
        </Routes>
    );
}

function Shelf() {
    const navigate = useNavigate();
    const [guides, setGuides] = useState<GuideCard[]>();
    const [failed, setFailed] = useState(false);
    const [busy, setBusy] = useState(false);
    const [adding, setAdding] = useState(false);
    const [title, setTitle] = useState('');
    const load = useCallback(async () => {
        setFailed(false);
        try { setGuides(await getGuides({ hidden: true })); } catch { setFailed(true); }
    }, []);
    useEffect(() => { void load(); }, [load]);

    async function change(work: () => Promise<void>, done: string) {
        setBusy(true);
        try { await work(); tell(done); } catch (e) { tell((e as Error).message, { bad: true }); }
        await load();
        setBusy(false);
    }
    function move(index: number, by: number) {
        if (!guides) return;
        const next = [...guides];
        [next[index], next[index + by]] = [next[index + by], next[index]];
        setGuides(next);
        void change(() => orderGuides(next.map(guide => guide.id)), `${guides[index].title} is now number ${index + by + 1}.`);
    }
    async function toggle(guide: GuideCard) {
        const hide = Boolean(guide.published_at);
        const who = guide.while_waiting ? 'Members and people waiting for approval' : 'Members';
        if (!await askFirst(hide
            ? { title: `Hide “${guide.title}”?`, text: `${who} can no longer read it. The text stays here and you can publish it again.`, action: 'Hide' }
            : { title: `Publish “${guide.title}”?`, text: `${who} can read it at once.`, action: 'Publish' })) return;
        await change(() => publishGuide(guide.id, !hide), hide ? `${guide.title} is hidden.` : `${guide.title} is published.`);
    }
    async function add(event: FormEvent) {
        event.preventDefault();
        setBusy(true);
        try {
            const id = await createGuide(title);
            const made = (await getGuides({ hidden: true })).find(guide => guide.id === id);
            navigate(`/admin/library/${made?.slug ?? ''}`);
        } catch (e) { tell((e as Error).message, { bad: true }); }
        finally { setBusy(false); }
    }

    return <>
        <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-xl text-pb-muted">What members read in the Library, in this order. Changes to a published guide are visible as soon as you save. A new guide stays hidden until you publish it.</p>
            <Button className="min-h-11" onClick={() => setAdding(true)}><Plus className="h-4 w-4" aria-hidden="true" />New guide</Button>
        </div>
        {failed && <Card className="space-y-3"><p role="alert">The guides did not load. Check your connection and try again.</p><Button variant="secondary" onClick={() => void load()}>Try again</Button></Card>}
        {!guides && !failed && <div role="status" aria-label="Loading guides" className="space-y-3">{[0, 1, 2].map(n => <Skeleton key={n} className="h-24 w-full" rounded="rounded-2xl" />)}</div>}
        {guides?.length === 0 && <EmptyState title="No guides yet. Start with a new one." />}
        <ol className="space-y-3">
            {guides?.map((guide, index) => (
                <li key={guide.id}>
                    <Card className="flex flex-wrap items-center gap-x-4 gap-y-3">
                        <div className="order-last flex shrink-0 sm:order-none sm:flex-col">
                            <button type="button" className="btn-ghost h-11 w-11 p-0 sm:h-9" aria-label={`Move ${guide.title} up`} disabled={busy || index === 0} onClick={() => move(index, -1)}><ArrowUp className="h-4 w-4" /></button>
                            <button type="button" className="btn-ghost h-11 w-11 p-0 sm:h-9" aria-label={`Move ${guide.title} down`} disabled={busy || index === guides.length - 1} onClick={() => move(index, 1)}><ArrowDown className="h-4 w-4" /></button>
                        </div>
                        <div className="min-w-0 flex-1 basis-52">
                            <h2 className="font-sans text-base font-semibold"><Link className="hover:underline" to={`/admin/library/${guide.slug}`}>{guide.title}</Link></h2>
                            {guide.summary && <p className="mt-0.5 text-pb-muted">{guide.summary}</p>}
                            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-pb-muted">
                                <Chip>{guide.published_at ? 'Published' : 'Hidden'}</Chip>
                                {guide.while_waiting && <Chip>Also for people waiting for approval</Chip>}
                                <span>{guide.minutes} min · Changed {day(guide.updated_at)}</span>
                            </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <Link className="btn-secondary min-h-11" to={`/admin/library/${guide.slug}`} aria-label={`Edit ${guide.title}`}><Pencil className="h-4 w-4" aria-hidden="true" />Edit</Link>
                            {guide.slug !== RULES && <Button variant="ghost" className="min-h-11" disabled={busy} aria-label={`${guide.published_at ? 'Hide' : 'Publish'} ${guide.title}`} onClick={() => void toggle(guide)}>
                                {guide.published_at ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}{guide.published_at ? 'Hide' : 'Publish'}
                            </Button>}
                        </div>
                    </Card>
                </li>
            ))}
        </ol>
        <p className="text-pb-muted">The rules cannot be hidden, because the welcome checklist needs them. <Link className="text-pb-accent-text underline" to="/how-it-works">How PowerBase works</Link> is a page of its own: its numbers come from the app, so a programmer changes it together with the rules.</p>
        <Modal open={adding} onClose={() => setAdding(false)} title="New guide">
            <form className="space-y-4 text-sm" onSubmit={add}>
                <label className="block">Title<input autoFocus className="input mt-2" required minLength={3} maxLength={80} value={title} onChange={e => setTitle(e.target.value)} /></label>
                <p className="text-pb-muted">It starts hidden. The title also makes its web address, which stays the same when you change the title later.</p>
                <div className="flex justify-end gap-2"><Button variant="secondary" className="min-h-11" onClick={() => setAdding(false)}>Cancel</Button><Button type="submit" className="min-h-11" disabled={busy || title.trim().length < 3}>Start writing</Button></div>
            </form>
        </Modal>
    </>;
}
