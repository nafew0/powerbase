import { useCallback, useEffect, useState } from 'react';
import { Avatar, Button, Card, Skeleton } from '@/ui';
import { getBlockedMembers, onPeopleChanged, unblockMember } from './api';

type Row = Awaited<ReturnType<typeof getBlockedMembers>>[number];

/** Settings, Privacy: who you blocked, with Unblock. */
export default function BlockedMembers() {
    const [rows, setRows] = useState<Row[]>();
    const [failed, setFailed] = useState(false);
    const [busy, setBusy] = useState<string>();
    const [error, setError] = useState('');
    const load = useCallback(async () => {
        setFailed(false);
        try { setRows(await getBlockedMembers()); } catch { setFailed(true); }
    }, []);
    useEffect(() => { void load(); return onPeopleChanged(() => void load()); }, [load]);
    async function unblock(row: Row) {
        setBusy(row.user_id);
        setError('');
        try { await unblockMember(row.user_id); } catch (e) { setError((e as Error).message); } finally { setBusy(undefined); }
    }
    return (
        <Card className="space-y-4 text-sm text-pb-text">
            <div>
                <h2 className="text-lg font-semibold">Blocked members</h2>
                <p className="mt-1 text-pb-muted">You do not see each other, and your chat is hidden. After unblocking, posts and the chat come back. You may still find a blocked member’s name on the leaderboard.</p>
            </div>
            {error && <p role="alert" className="text-danger">{error}</p>}
            {failed ? <div className="space-y-3"><p role="alert">Your list did not load.</p><Button variant="secondary" onClick={() => void load()}>Try again</Button></div>
                : !rows ? <Skeleton className="h-14 w-full" />
                    : rows.length === 0 ? <p className="text-pb-muted">You have not blocked anyone. Use the three dots on a post, comment, chat or profile.</p>
                        : <ul className="divide-y divide-pb-border">
                            {rows.map(row => (
                                <li key={row.user_id} className="flex items-center gap-3 py-3">
                                    <Avatar name={row.display_name} src={row.avatar_url} size={40} />
                                    <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{row.display_name}</span><span className="block truncate text-pb-muted">@{row.username}</span></span>
                                    <Button variant="secondary" size="sm" className="min-h-11" disabled={busy === row.user_id} onClick={() => void unblock(row)} aria-label={`Unblock ${row.display_name}`}>Unblock</Button>
                                </li>
                            ))}
                        </ul>}
        </Card>
    );
}
