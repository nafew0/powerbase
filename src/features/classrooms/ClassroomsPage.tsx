import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GraduationCap, Lock, Plus, Search, Users } from 'lucide-react';
import { CreateGroupModal } from '@/components/groups';
import { useAuth } from '@/contexts/AuthContext';
import { groupPath } from '@/lib/groupKind';
import { getGroups, type GroupWithDetails } from '@/services/group';
import { Button, EmptyState, ProgressBar, Skeleton } from '@/ui';
import { getClassroomProgress, type ClassroomProgress } from './progress';

function ClassroomCard({ classroom, progress }: { classroom: GroupWithDetails; progress?: ClassroomProgress }) {
    const lessons = progress?.lessons ?? 0;
    const completed = progress?.completed ?? 0;
    return (
        <Link to={groupPath(classroom)} className="card-hover flex h-full flex-col overflow-hidden">
            <div className="relative flex aspect-video items-center justify-center overflow-hidden bg-gradient-to-br from-honest-void-3 to-honest-nebula-deep">
                {classroom.cover_url
                    ? <img src={classroom.cover_url} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                    : <GraduationCap className="h-12 w-12 text-honest-gold" />}
                {classroom.is_private && (
                    <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-lg bg-honest-void/80 px-2 py-1 text-xs text-honest-starlight">
                        <Lock className="h-3 w-3" />Private
                    </span>
                )}
            </div>
            <div className="flex flex-1 flex-col gap-2 p-4">
                <h2 className="text-lg font-semibold text-pb-text">{classroom.name}</h2>
                {classroom.description && <p className="line-clamp-3 text-sm text-pb-muted">{classroom.description}</p>}
                <div className="mt-auto space-y-2 pt-3">
                    <ProgressBar value={lessons ? completed / lessons : 0} label={`${classroom.name} progress`} />
                    <div className="flex items-center justify-between text-xs text-pb-muted">
                        <span className="num">{lessons ? `${completed} of ${lessons} lessons` : 'No lessons yet'}</span>
                        <span className="num inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" />{classroom.member_count}</span>
                    </div>
                </div>
            </div>
        </Link>
    );
}

export default function ClassroomsPage() {
    const { user, isPlatformAdmin } = useAuth();
    const navigate = useNavigate();
    const [classrooms, setClassrooms] = useState<GroupWithDetails[]>();
    const [progress, setProgress] = useState<Record<string, ClassroomProgress>>({});
    const [failed, setFailed] = useState(false);
    const [query, setQuery] = useState('');
    const [creating, setCreating] = useState(false);
    const userId = user?.id;

    const load = useCallback(async () => {
        if (!userId) return;
        setFailed(false);
        try {
            // Private classrooms come back only for their members and admins.
            const { groups } = await getGroups({ userId, kind: 'classroom', includePrivate: true, limit: 100 });
            setClassrooms(groups);
            setProgress(await getClassroomProgress(groups.map(group => group.id), userId));
        } catch {
            setFailed(true);
        }
    }, [userId]);

    useEffect(() => { void load(); }, [load]);

    const text = query.trim().toLowerCase();
    const visible = classrooms?.filter(room => `${room.name} ${room.description ?? ''}`.toLowerCase().includes(text));

    return (
        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-semibold text-pb-text">Classrooms</h1>
                    <p className="mt-1 text-sm text-pb-muted">Learn at your own pace, one lesson at a time.</p>
                </div>
                {isPlatformAdmin && <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" />Create classroom</Button>}
            </div>

            {Boolean(classrooms?.length) && (
                <div className="relative mb-6 max-w-md">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-pb-muted" />
                    <input className="input pl-9" type="search" aria-label="Search classrooms" placeholder="Search classrooms..."
                        value={query} onChange={event => setQuery(event.target.value)} />
                </div>
            )}

            {failed ? <EmptyState title="Classrooms could not be loaded." action={<Button onClick={() => void load()}>Try again</Button>} />
                : !visible ? (
                    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                        {[0, 1, 2].map(i => <Skeleton key={i} className="h-72 w-full" rounded="rounded-2xl" />)}
                    </div>
                ) : visible.length ? (
                    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                        {visible.map(room => <ClassroomCard key={room.id} classroom={room} progress={progress[room.id]} />)}
                    </div>
                ) : (
                    <EmptyState
                        icon={<GraduationCap className="h-12 w-12 text-pb-accent-text" />}
                        title={text ? 'No classrooms found' : isPlatformAdmin ? 'Create your first classroom, then add modules and lessons.' : 'The first classroom is on its way.'}
                        action={!text && isPlatformAdmin && <Button onClick={() => setCreating(true)}>Create classroom</Button>}
                    />
                )}

            <CreateGroupModal kind="classroom" isOpen={creating} onClose={() => setCreating(false)} onSuccess={room => navigate(groupPath(room))} />
        </div>
    );
}
