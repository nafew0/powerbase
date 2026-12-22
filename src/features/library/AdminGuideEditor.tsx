import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, History } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { Button, Card, Chip, EmptyState, Modal, Skeleton, Tabs, askFirst, tell } from '@/ui';
import { AdminPage } from '../join/shared';
import { ChangedMeanwhile, getGuide, getVersions, publishGuide, saveGuide, type Guide, type GuideVersion } from './api';
import { GuidePreview } from './GuideBody';
import { GuideEditor } from './GuideEditor';

type Text = Pick<Guide, 'title' | 'summary' | 'body'>;
type Draft = Text & { version: number; at: string };
const same = (a: Text, b: Text) => a.title === b.title && a.summary === b.summary && a.body === b.body;
const moment = (at: string) => new Date(at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

// What was typed but not saved stays in this browser, so a closed tab loses nothing.
const draftKey = (id: string) => `powerbase-guide-draft:${id}`;
function readDraft(id: string): Draft | null {
    try { return JSON.parse(localStorage.getItem(draftKey(id)) ?? 'null') as Draft | null; } catch { return null; }
}
function keepDraft(id: string, draft: Draft | null) {
    try {
        if (draft) localStorage.setItem(draftKey(id), JSON.stringify(draft)); else localStorage.removeItem(draftKey(id));
    } catch { /* A full or closed store only costs the safety copy. */ }
}

export default function AdminGuideEditor() {
    const { slug = '' } = useParams();
    const [guide, setGuide] = useState<Guide | null>();
    const [failed, setFailed] = useState(false);
    const load = useCallback(async () => {
        setFailed(false);
        try { setGuide(await getGuide(slug)); } catch { setFailed(true); }
    }, [slug]);
    useEffect(() => { void load(); }, [load]);

    return (
        <AdminPage title={guide ? guide.title : 'Guide'}>
            <Link to="/admin/library" className="inline-flex min-h-11 items-center gap-2 font-medium text-pb-accent-text hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden="true" />All guides</Link>
            {failed && <Card className="space-y-3"><p role="alert">This guide did not load. Check your connection and try again.</p><Button variant="secondary" onClick={() => void load()}>Try again</Button></Card>}
            {guide === undefined && !failed && <Skeleton className="h-96 w-full" rounded="rounded-2xl" />}
            {guide === null && <EmptyState title="There is no guide at this address." />}
            {guide && <Editor key={guide.id} guide={guide} onSaved={load} />}
        </AdminPage>
    );
}

function Editor({ guide, onSaved }: { guide: Guide; onSaved: () => Promise<void> }) {
    const [text, setText] = useState<Text>({ title: guide.title, summary: guide.summary, body: guide.body });
    // The version the text started from. A save must name it.
    const [version, setVersion] = useState(guide.version);
    const [saved, setSaved] = useState<Text>(text);
    const [filled, setFilled] = useState(0);
    const [view, setView] = useState<'write' | 'read'>('write');
    const [draft, setDraft] = useState(() => { const kept = readDraft(guide.id); return kept && !same(kept, guide) ? kept : null; });
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [newer, setNewer] = useState<Guide>();
    const [versions, setVersions] = useState<GuideVersion[]>();
    const [showing, setShowing] = useState<GuideVersion>();
    const dirty = !same(text, saved);

    useEffect(() => {
        if (!dirty) return;
        const timer = window.setTimeout(() => keepDraft(guide.id, { ...text, version, at: new Date().toISOString() }), 500);
        const warn = (event: BeforeUnloadEvent) => event.preventDefault();
        window.addEventListener('beforeunload', warn);
        return () => { window.clearTimeout(timer); window.removeEventListener('beforeunload', warn); };
    }, [dirty, text, version, guide.id]);

    const fill = (next: Text) => { setText({ title: next.title, summary: next.summary, body: next.body }); setFilled(n => n + 1); setView('write'); };

    async function save(from = version) {
        setBusy(true);
        setError('');
        try {
            const made = await saveGuide(guide.id, from, text);
            const clean = { ...text, title: text.title.trim(), summary: text.summary.trim() };
            setVersion(made);
            setSaved(clean);
            setText(clean);
            setNewer(undefined);
            setDraft(null);
            keepDraft(guide.id, null);
            tell(guide.published_at ? 'Saved. Members see the new text now.' : 'Saved. The guide is still hidden.');
            await onSaved();
        } catch (e) {
            if (e instanceof ChangedMeanwhile) setNewer(await getGuide(guide.slug).catch(() => null) ?? undefined);
            else setError((e as Error).message);
        } finally { setBusy(false); }
    }
    async function publish() {
        if (!await askFirst({ title: `Publish “${guide.title}”?`, text: 'Members can read it at once.', action: 'Publish' })) return;
        try { await publishGuide(guide.id, true); tell('Published. Members can read it now.'); await onSaved(); } catch (e) { setError((e as Error).message); }
    }
    async function openVersions() {
        try { setVersions(await getVersions(guide.id)); } catch { setError('The earlier versions did not load. Please try again.'); }
    }
    const closeVersions = () => { setVersions(undefined); setShowing(undefined); };

    return <>
        <div className="flex flex-wrap items-center gap-2 text-pb-muted">
            <Chip>{guide.published_at ? 'Published' : 'Hidden'}</Chip>
            <span>Version {version}, saved {moment(guide.updated_at)}</span>
            <Button variant="ghost" size="sm" className="min-h-11" onClick={() => void openVersions()}><History className="h-4 w-4" aria-hidden="true" />Earlier versions</Button>
        </div>
        {draft && (
            <Card className="space-y-3 border-warning/60" role="status">
                <p>You wrote something here on {moment(draft.at)} and did not save it.{draft.version !== guide.version && ' The guide was changed after that.'}</p>
                <div className="flex flex-wrap gap-2">
                    <Button className="min-h-11" onClick={() => { fill(draft); setDraft(null); }}>Continue with it</Button>
                    <Button variant="ghost" className="min-h-11" onClick={() => { keepDraft(guide.id, null); setDraft(null); }}>Throw it away</Button>
                </div>
            </Card>
        )}
        <label className="block">Title<input className="input mt-2" maxLength={80} value={text.title} onChange={e => setText({ ...text, title: e.target.value })} /></label>
        <label className="block">Short description<input className="input mt-2" maxLength={200} value={text.summary} onChange={e => setText({ ...text, summary: e.target.value })} placeholder="One line for the list of guides" /></label>
        <Tabs value={view} onChange={setView} tabs={[{ value: 'write', label: 'Write' }, { value: 'read', label: 'Preview' }]} />
        <div className={view === 'write' ? '' : 'hidden'}>
            <GuideEditor key={filled} initial={text.body} label="Text of the guide" onChange={body => setText(current => ({ ...current, body }))} />
        </div>
        {view === 'read' && <Card className="px-5 py-6 sm:px-8">{text.body ? <GuidePreview html={text.body} /> : <p className="text-pb-muted">Nothing written yet.</p>}</Card>}

        {newer && (
            <Card className="space-y-3 border-warning/60" role="alert">
                <p className="font-semibold">Someone else saved this guide after you opened it.</p>
                <p className="text-pb-muted">Your text is still here and nothing is lost. Look at the other text first if you can.</p>
                <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" className="min-h-11" onClick={() => void openVersions()}>See the other text</Button>
                    <Button className="min-h-11" disabled={busy} onClick={() => void save(newer.version)}>Save mine on top</Button>
                    <Button variant="ghost" className="min-h-11" onClick={() => { fill(newer); setVersion(newer.version); setSaved({ title: newer.title, summary: newer.summary, body: newer.body }); setNewer(undefined); keepDraft(guide.id, null); }}>Use theirs</Button>
                </div>
            </Card>
        )}
        {error && <p role="alert" className="text-danger">{error}</p>}
        <div className="sticky bottom-0 -mx-1 flex flex-wrap items-center gap-2 border-t border-pb-border bg-pb-bg px-1 py-3">
            <Button className="min-h-11" disabled={busy || !dirty || text.title.trim().length < 3} onClick={() => void save()}>{busy ? 'Saving…' : 'Save'}</Button>
            {!guide.published_at && <Button variant="secondary" className="min-h-11" disabled={busy || dirty} onClick={() => void publish()}>Publish</Button>}
            {guide.published_at && <Link className="btn-ghost min-h-11" to={`/library/${guide.slug}`}>See it in the Library</Link>}
            <span className="text-pb-muted" role="status">{dirty ? 'Not saved yet' : 'Everything is saved'}</span>
        </div>

        <Modal open={Boolean(versions)} onClose={closeVersions} title={showing ? `Version ${showing.version}` : 'Earlier versions'} size="lg" footer={showing && <>
            <Button variant="secondary" className="min-h-11" onClick={() => setShowing(undefined)}>Back to the list</Button>
            <Button className="min-h-11" onClick={() => { fill(showing); closeVersions(); tell('The older text is in the editor. Press Save to use it.'); }}>Bring this text back</Button>
        </>}>
            {showing ? <div className="space-y-3"><h3 className="text-lg font-semibold">{showing.title}</h3>{showing.summary && <p className="text-pb-muted">{showing.summary}</p>}<GuidePreview html={showing.body} /></div> : (
                <ul className="divide-y divide-pb-border text-sm">
                    {versions?.map(item => (
                        <li key={item.version}>
                            <button type="button" className="flex min-h-11 w-full items-center justify-between gap-3 py-3 text-left hover:text-pb-accent-text" onClick={() => setShowing(item)}>
                                <span><span className="font-medium">Version {item.version}{item.version === guide.version && ' (now)'}</span><span className="block text-pb-muted">{item.writer ? `${item.writer.display_name}, ` : item.version === 1 ? 'First text, ' : ''}{moment(item.saved_at)}</span></span>
                                <span className="text-pb-accent-text">Read</span>
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </Modal>
    </>;
}
