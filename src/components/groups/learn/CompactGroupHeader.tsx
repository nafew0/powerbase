import { Link } from 'react-router-dom';
import { ArrowLeft, Calendar, Lock, Settings, Trophy, UserPlus, Users } from 'lucide-react';
import type { GroupWithDetails } from '@/services/group';
import { hasPermission } from '@/services/group';
import { groupKind, groupPath, kindWords } from '@/lib/groupKind';
import { PB_FEATURES } from '@/config/features';
import { Button, PAGE_FRAME } from '@/ui';

interface CompactGroupHeaderProps {
    group: GroupWithDetails;
    canEditSettings?: boolean;
    onJoin: () => void;
    onLeave: () => void;
    isJoining: boolean;
    isLeaving: boolean;
}

export default function CompactGroupHeader({ group, canEditSettings = false, onJoin, onLeave, isJoining, isLeaving }: CompactGroupHeaderProps) {
    const words = kindWords(groupKind(group));
    const showSettings = canEditSettings || hasPermission(group.user_role, 'edit_settings');

    return (
        <header className="relative overflow-hidden border-b border-pb-border bg-pb-surface">
            {group.cover_url && (
                <>
                    <img src={group.cover_url} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />
                    <div className="absolute inset-0 bg-gradient-to-r from-pb-surface via-pb-surface/80 to-transparent" />
                </>
            )}
            <div className={`${PAGE_FRAME} relative flex flex-wrap items-center gap-x-4 gap-y-3 py-4`}>
                <Link to={words.base} className="btn-ghost -ml-3 min-h-11 min-w-11 p-2" aria-label={`All ${words.many}`}><ArrowLeft className="h-5 w-5" /></Link>
                {group.avatar_url && <img src={group.avatar_url} alt="" className="h-12 w-12 flex-shrink-0 rounded-xl object-cover" />}
                <div className="min-w-0 flex-1 basis-48">
                    <h1 className="flex items-center gap-2 text-2xl font-semibold text-pb-text">
                        <span className="min-w-0 break-words">{group.name}</span>
                        {group.is_private && <Lock className="h-4 w-4 flex-shrink-0 text-pb-muted" aria-label="Private" />}
                    </h1>
                    {group.description && <p className="line-clamp-2 text-sm text-pb-muted">{group.description}</p>}
                </div>
                <div className="flex items-center gap-2">
                    <span className="flex items-center gap-1.5 text-sm text-pb-muted" title="Members">
                        <Users className="h-4 w-4" /><span className="num">{group.member_count}</span>
                    </span>
                    {group.is_member
                        ? group.user_role !== 'admin' && <Button variant="ghost" size="sm" className="min-h-11" disabled={isLeaving} onClick={onLeave}>Leave</Button>
                        : !group.is_private && <Button disabled={isJoining} onClick={onJoin}><UserPlus className="h-4 w-4" />{isJoining ? 'Joining…' : 'Join'}</Button>}
                    {groupKind(group) === 'league' && (
                        <Link to={groupPath(group, '/leaderboard')} className="btn-ghost min-h-11 min-w-11 p-2" title="Leaderboard" aria-label={`Leaderboard of ${group.name}`}>
                            <Trophy className="h-5 w-5" />
                        </Link>
                    )}
                    {PB_FEATURES.calendar && (
                        <Link to={`/calendar?group=${group.id}`} className="btn-ghost min-h-11 min-w-11 p-2" title="Events" aria-label={`Events of this ${words.one}`}>
                            <Calendar className="h-5 w-5" />
                        </Link>
                    )}
                    {showSettings && (
                        <Link to={groupPath(group, '/settings')} className="btn-ghost min-h-11 min-w-11 p-2" title={`${words.One} settings`} aria-label={`${words.One} settings`}>
                            <Settings className="h-5 w-5" />
                        </Link>
                    )}
                </div>
            </div>
        </header>
    );
}
