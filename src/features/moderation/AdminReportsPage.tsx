import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import DOMPurify from 'dompurify';
import { commentLink } from '@/lib/commentLink';
import { format } from 'date-fns';
import { X } from 'lucide-react';
import { useAssetUrl } from '@/hooks/useAssetUrl';
import { Avatar, Button, Card, Chip, EmptyState, Skeleton, Tabs } from '@/ui';
import { AdminPage } from '../join/shared';
import {
    addBlockedWord, getBlockedWords, getModerationLog, getReportedItems, KIND_LABEL, LOG_LABEL, LOG_PAGE, reasonLabel, removeBlockedWord, REPORTS_PAGE,
    type Decision, type LogRow, type ReportedItem, type ReportPerson,
} from './api';
import { DecisionDialog } from './dialogs';

type View = 'open' | 'closed' | 'log' | 'words';
const when = (at: string) => format(new Date(at), 'MMM d, h:mm a');

export default function AdminReportsPage() {
    return <AdminPage title="Reports"><Reports /></AdminPage>;
}

function Reports() {
    const [params, setParams] = useSearchParams();
    const asked = params.get('tab');
    const view: View = asked === 'closed' || asked === 'log' || asked === 'words' ? asked : 'open';
    const [open, setOpen] = useState<number>();
    return <>
        <div className="-mx-4 overflow-x-auto px-4 pb-1">
            <Tabs value={view} onChange={value => setParams(value === 'open' ? {} : { tab: value })} className="whitespace-nowrap"
                tabs={[{ value: 'open', label: 'Open', count: open }, { value: 'closed', label: 'Handled' }, { value: 'log', label: 'Log' }, { value: 'words', label: 'Blocked words' }]} />
        </div>
        {view === 'log' ? <Log /> : view === 'words' ? <Words /> : <Queue key={view} state={view} onCount={setOpen} />}
    </>;
}

function Loading() {
    return <div className="space-y-3" role="status" aria-label="Loading">{[0, 1, 2].map(n => <Skeleton key={n} className="h-40 w-full" rounded="rounded-2xl" />)}</div>;
}
function Failed({ retry }: { retry: () => void }) {
    return <Card className="space-y-3"><p role="alert">This did not load. Check your connection and try again.</p><Button variant="secondary" onClick={retry}>Try again</Button></Card>;
}

function Queue({ state, onCount }: { state: 'open' | 'closed'; onCount: (count: number) => void }) {
    const [items, setItems] = useState<ReportedItem[]>();
    const [total, setTotal] = useState(0);
    const [failed, setFailed] = useState(false);
    const [notice, setNotice] = useState('');
    const load = useCallback(async (offset = 0) => {
        setFailed(false);
        try {
            const page = await getReportedItems(state, offset);
            setItems(before => offset && before ? [...before, ...page.rows] : page.rows);
            setTotal(page.total);
            onCount(page.open);
        } catch { setFailed(true); }
    }, [state, onCount]);
    useEffect(() => { void load(); }, [load]);

    if (failed) return <Failed retry={() => void load()} />;
    if (!items) return <Loading />;
    return <>
        {notice && <p role="status">{notice}</p>}
        {items.length === 0 && <EmptyState title={state === 'open' ? 'No open reports. A new one also comes to your alerts.' : 'Nothing handled yet.'} />}
        {items.map(item => <Item key={`${item.kind}-${item.target_id}`} item={item} onDone={text => { setNotice(text); void load(); }} />)}
        {items.length < total && <Button variant="secondary" onClick={() => void load(Math.floor(items.length / REPORTS_PAGE) * REPORTS_PAGE)}>Show more</Button>}
    </>;
}

const DONE: Record<Decision, string> = { dismiss: 'Report dismissed.', hide: 'Hidden, and the points are taken back.', restore: 'Visible again.', warn: 'Warning sent.', remove: 'Member removed.' };
const STATE: Record<ReportedItem['state'], string | null> = { visible: null, edited: 'Edited since', hidden: 'Hidden', deleted: 'Deleted by the writer' };

function Item({ item, onDone }: { item: ReportedItem; onDone: (notice: string) => void }) {
    const [action, setAction] = useState<Decision | null>(null);
    const close = useCallback(() => setAction(null), []);
    const { member, snapshot } = item;
    const name = member?.display_name ?? 'Former member';
    const written = item.kind === 'post' || item.kind === 'comment';
    const actions: { action: Decision; label: string; danger?: boolean }[] = [];
    if (item.is_open) actions.push({ action: 'dismiss', label: 'Dismiss' });
    if (written && item.state !== 'deleted') actions.push(item.state === 'hidden' ? { action: 'restore', label: 'Show again' } : { action: 'hide', label: `Hide ${item.kind}` });
    if (member) actions.push({ action: 'warn', label: 'Warn' });
    if (member && !member.removed) actions.push({ action: 'remove', label: 'Remove member', danger: true });

    return (
        <Card className="space-y-4 break-words">
            <div className="flex flex-wrap items-center gap-2">
                <Chip>{KIND_LABEL[item.kind]}</Chip>
                {snapshot.where && <span className="min-w-0 truncate text-pb-muted">in {snapshot.where}</span>}
                {STATE[item.state] && <Chip>{STATE[item.state]}</Chip>}
                <span className="ml-auto text-pb-muted">{when(item.newest)}</span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
                <Person person={member} detail={member ? record(member) : 'This account was deleted'} />
                {member && (member.warnings > 0 || member.hidden > 0 || member.removed) && <Link className="text-pb-accent-text underline" to={`?tab=log&member=${member.id}`}>See their record</Link>}
            </div>

            <div className="space-y-2 rounded-xl bg-pb-raised p-4">
                <p className="eyebrow">As reported</p>
                {item.kind === 'message' && snapshot.context ? <Conversation lines={snapshot.context} name={name} /> : <>
                    {snapshot.title && item.kind === 'post' && <p className="font-semibold">{snapshot.title}</p>}
                    {item.kind === 'post'
                        ? <div className="rich-content max-h-80 overflow-y-auto" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(snapshot.content ?? '', { ALLOWED_TAGS: ['p', 'br', 'b', 'i', 'em', 'strong', 'u', 'ul', 'ol', 'li', 'blockquote', 'h1', 'h2', 'h3'], ALLOWED_ATTR: [] }) }} />
                        : <p className="whitespace-pre-line">{snapshot.content || (item.kind === 'member' ? 'The whole profile was reported.' : 'The text is no longer stored.')}</p>}
                </>}
                {!!snapshot.photos?.length && <div className="flex flex-wrap gap-2">{snapshot.photos.map(photo => <Photo key={photo} stored={photo} />)}</div>}
                {item.link && item.state !== 'deleted' && <Link className="inline-block text-pb-accent-text underline" to={item.kind === 'comment' ? commentLink(item.link, item.target_id) : item.link}>Open it</Link>}
            </div>

            <ul className="space-y-2">
                {item.by.map((report, index) => (
                    <li key={index} className="border-l-2 border-pb-border pl-3">
                        <strong>{reasonLabel(report.reason)}</strong>
                        <span className="text-pb-muted">{report.reporter ? `, from ${report.reporter.display_name}` : item.about_me ? '' : ', from a former member'}, {when(report.at)}</span>
                        {report.note && <span className="mt-0.5 block whitespace-pre-line">{report.note}</span>}
                    </li>
                ))}
            </ul>
            {item.decisions.length > 0 && (
                <ul className="space-y-1 text-pb-muted">
                    {item.decisions.map((entry, index) => <li key={index}><strong className="text-pb-text">{LOG_LABEL[entry.action]}</strong> by {entry.admin ?? 'a former admin'}, {when(entry.at)}: {entry.reason}</li>)}
                </ul>
            )}

            {item.about_me ? <p className="text-pb-muted">This is about you, so another admin has to decide. You are not shown who reported it.</p>
                : actions.length > 0 && (
                    <div className="flex flex-wrap gap-2 border-t border-pb-border pt-4">
                        {actions.map(entry => <Button key={entry.action} size="sm" className="min-h-11" variant={entry.danger ? 'danger' : 'secondary'} onClick={() => setAction(entry.action)}>{entry.label}</Button>)}
                    </div>
                )}
            <DecisionDialog action={action} onClose={close} kind={item.kind} id={item.target_id} name={name} onDone={done => onDone(DONE[done])} />
        </Card>
    );
}

function record(member: NonNullable<ReportedItem['member']>) {
    const parts = [`@${member.username}`];
    if (member.removed) parts.push('removed');
    if (member.warnings) parts.push(member.warnings === 1 ? '1 warning' : `${member.warnings} warnings`);
    if (member.hidden) parts.push(`${member.hidden} hidden`);
    return parts.join(' · ');
}

function Person({ person, detail }: { person: ReportPerson | null; detail: string }) {
    const line = <>
        <Avatar name={person?.display_name ?? 'Former member'} src={person?.avatar_url} size={40} />
        <span className="min-w-0"><span className="block truncate font-semibold">{person?.display_name ?? 'Former member'}</span><span className="block truncate text-pb-muted">{detail}</span></span>
    </>;
    return person ? <Link to={`/profile/${person.username}`} className="flex min-w-0 items-center gap-3">{line}</Link> : <span className="flex min-w-0 items-center gap-3">{line}</span>;
}

function Conversation({ lines, name }: { lines: NonNullable<ReportedItem['snapshot']['context']>; name: string }) {
    return (
        <ul className="space-y-2">
            {lines.map((line, index) => (
                <li key={index} className={line.reported ? 'rounded-lg border border-pb-accent px-3 py-2' : 'px-3 text-pb-muted'}>
                    <span className="block text-xs text-pb-muted">{line.from_reporter ? 'Reporter' : name}, {when(line.at)}{line.reported && ' · reported'}</span>
                    <span className="whitespace-pre-line">{line.content}</span>
                </li>
            ))}
        </ul>
    );
}

function Photo({ stored }: { stored: string }) {
    const { url, error } = useAssetUrl(stored);
    if (error) return <span className="text-pb-muted">A photo that is no longer stored</span>;
    return url ? <a href={url} target="_blank" rel="noopener noreferrer"><img src={url} alt="Reported photo" className="h-28 w-28 rounded-xl object-cover" /></a> : <Skeleton className="h-28 w-28" />;
}

function Log() {
    const [params, setParams] = useSearchParams();
    const member = params.get('member') ?? undefined;
    const [rows, setRows] = useState<LogRow[]>();
    const [total, setTotal] = useState(0);
    const [failed, setFailed] = useState(false);
    const load = useCallback(async (offset = 0) => {
        setFailed(false);
        try {
            const page = await getModerationLog(member, offset);
            setRows(before => offset && before ? [...before, ...page.rows] : page.rows);
            setTotal(page.total);
        } catch { setFailed(true); }
    }, [member]);
    useEffect(() => { setRows(undefined); void load(); }, [load]);

    if (failed) return <Failed retry={() => void load()} />;
    if (!rows) return <Loading />;
    return <>
        <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-pb-muted">Every decision, with its reason. Nothing is ever removed from this list.</p>
            {member && <Button variant="secondary" size="sm" className="min-h-11" onClick={() => setParams({ tab: 'log' })}>Show everyone</Button>}
        </div>
        {rows.length === 0 ? <EmptyState title="No decisions yet." /> : (
            <Card padded={false}>
                <ul className="divide-y divide-pb-border">
                    {rows.map(row => (
                        <li key={row.id} className="space-y-2 p-4 break-words">
                            <div className="flex flex-wrap items-center gap-2">
                                <strong>{LOG_LABEL[row.action]}</strong>
                                {row.kind && row.kind !== 'member' && (row.link ? <Link className="text-pb-accent-text underline" to={row.link}>{KIND_LABEL[row.kind]}</Link> : <span className="text-pb-muted">{KIND_LABEL[row.kind]}</span>)}
                                <span className="ml-auto text-pb-muted">{when(row.at)}</span>
                            </div>
                            <p>{row.reason}</p>
                            <p className="text-pb-muted">
                                {row.member ? <button type="button" className="text-pb-accent-text underline" onClick={() => setParams({ tab: 'log', member: row.member!.id })}>{row.member.display_name}</button> : 'Former member'}
                                , by {row.admin ?? 'PowerBase'}
                            </p>
                        </li>
                    ))}
                </ul>
            </Card>
        )}
        {rows.length < total && <Button variant="secondary" onClick={() => void load(Math.floor(rows.length / LOG_PAGE) * LOG_PAGE)}>Show more</Button>}
    </>;
}

function Words() {
    const [words, setWords] = useState<string[]>();
    const [failed, setFailed] = useState(false);
    const [word, setWord] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const load = useCallback(async () => {
        setFailed(false);
        try { setWords((await getBlockedWords()).map(row => row.word)); } catch { setFailed(true); }
    }, []);
    useEffect(() => { void load(); }, [load]);
    async function change(work: () => Promise<void>) {
        setBusy(true);
        setError('');
        try { await work(); await load(); return true; } catch (e) { setError((e as Error).message); return false; } finally { setBusy(false); }
    }
    async function add(event: FormEvent) {
        event.preventDefault();
        if (await change(() => addBlockedWord(word.trim().toLowerCase().replace(/\s+/g, ' ')))) setWord('');
    }

    if (failed) return <Failed retry={() => void load()} />;
    if (!words) return <Loading />;
    return (
        <Card className="space-y-5">
            <p className="text-pb-muted">A post, comment or chat message with one of these words is not sent, and the writer is told which word to leave out. Capitals do not matter. Only whole words count, so “class” is safe when “ass” is on the list.</p>
            <form onSubmit={event => void add(event)} className="flex flex-wrap gap-2">
                <input className="input min-w-0 flex-1" value={word} maxLength={40} onChange={event => setWord(event.target.value)} aria-label="Word or short phrase to block" placeholder="Word or short phrase" />
                <Button type="submit" disabled={busy || word.trim().length < 2}>Add</Button>
            </form>
            {error && <p role="alert" className="text-danger">{error}</p>}
            {words.length === 0 ? <p className="text-pb-muted">No words are blocked.</p> : (
                <ul className="flex flex-wrap gap-2">
                    {words.map(item => (
                        <li key={item} className="inline-flex items-center gap-1 rounded-xl border border-pb-border bg-pb-surface pl-3">
                            {item}
                            <button type="button" disabled={busy} onClick={() => void change(() => removeBlockedWord(item))} aria-label={`Allow “${item}” again`} className="flex h-10 w-10 items-center justify-center rounded-xl text-pb-muted hover:text-pb-text"><X className="h-4 w-4" /></button>
                        </li>
                    ))}
                </ul>
            )}
        </Card>
    );
}
