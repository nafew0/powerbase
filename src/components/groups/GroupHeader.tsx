import { APP_CONFIG } from '@/config/app';
import { Link } from 'react-router-dom';
import { Settings, Users, Lock, Globe, LogOut, Trophy, UserPlus } from 'lucide-react';
import type { GroupWithDetails } from '@/services/group';
import { hasPermission } from '@/services/group';
import { groupKind, groupPath, kindWords } from '@/lib/groupKind';

interface GroupHeaderProps {
    group: GroupWithDetails;
    onJoin?: () => void;
    onLeave?: () => void;
    isJoining?: boolean;
    isLeaving?: boolean;
}

export default function GroupHeader({
    group,
    onJoin,
    onLeave,
    isJoining = false,
    isLeaving = false,
}: GroupHeaderProps) {
    const canEditSettings = hasPermission(group.user_role, 'edit_settings');

    return (
        <div className="card overflow-hidden">
            {/* Cover image */}
            <div className="relative h-48 bg-honest-nebula-deep">
                {group.cover_url && (
                    <img
                        src={group.cover_url}
                        alt=""
                        className="w-full h-full object-cover"
                    />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
            </div>

            {/* Content */}
            <div className="relative px-6 pb-6">
                {/* Avatar - positioned to overlap cover */}
                <div className="absolute -top-12 left-6">
                    {group.avatar_url ? (
                        <img
                            src={group.avatar_url}
                            alt={group.name}
                            className="w-24 h-24 rounded-xl object-cover border-4 border-pb-border bg-pb-surface"
                        />
                    ) : (
                        <div className="w-24 h-24 rounded-xl bg-pb-accent/15 flex items-center justify-center text-pb-accent-text text-3xl font-bold border-4 border-pb-border">
                            {group.name.charAt(0).toUpperCase()}
                        </div>
                    )}
                </div>

                {/* Actions - top right */}
                <div className="flex justify-end pt-4 gap-2">
                    {group.is_member ? (
                        <>
                            {canEditSettings && (
                                <Link
                                    to={groupPath(group, '/settings')}
                                    className="btn-secondary min-h-11"
                                >
                                    <Settings className="w-4 h-4" />
                                    Settings
                                </Link>
                            )}
                            {group.user_role !== 'admin' && (
                                <button
                                    onClick={onLeave}
                                    disabled={isLeaving || APP_CONFIG.demo.enabled}
                                    className="btn-secondary min-h-11"
                                >
                                    <LogOut className="w-4 h-4" />
                                    {isLeaving ? 'Leaving...' : 'Leave'}
                                </button>
                            )}
                        </>
                    ) : (
                        !group.is_private && (
                            <button
                                onClick={onJoin}
                                disabled={isJoining || APP_CONFIG.demo.enabled}
                                className="btn-primary min-h-11"
                            >
                                <UserPlus className="w-4 h-4" />
                                {isJoining ? 'Joining...' : `Join ${kindWords(groupKind(group)).One}`}
                            </button>
                        )
                    )}
                </div>

                {/* Group info */}
                <div className="mt-8">
                    <div className="flex flex-col items-left gap-3">
                        <h1 className="text-2xl text-pb-text">
                            {group.name}
                        </h1>
                        {group.is_private ? (
                            <div className="flex items-center gap-1 text-pb-muted">
                                <Lock className="w-4 h-4" />
                                <span className="text-sm">Private</span>
                            </div>
                        ) : (
                            <div className="flex items-center gap-1 text-pb-muted">
                                <Globe className="w-4 h-4" />
                                <span className="text-sm">Public</span>
                            </div>
                        )}
                    </div>

                    {group.description && (
                        <p className="text-pb-muted mt-2 max-w-2xl">
                            {group.description}
                        </p>
                    )}

                    {/* Stats */}
                    <div className="flex items-center gap-6 mt-4">
                        <div className="flex items-center gap-2 text-pb-muted">
                            <Users className="w-5 h-5" />
                            <span className="font-medium">{group.member_count}</span>
                            <span>members</span>
                        </div>
                        {groupKind(group) === 'league' && (
                            <Link to={groupPath(group, '/leaderboard')} className="flex min-h-11 items-center gap-2 text-sm font-medium text-pb-accent-text hover:underline">
                                <Trophy className="h-4 w-4" />
                                Leaderboard
                            </Link>
                        )}
                        {group.is_member && group.user_role && (
                            <span className={`
                                text-sm px-3 py-1 rounded-full font-medium
                                ${group.user_role === 'admin' ? 'bg-pb-accent/15 text-pb-accent-text' :
                                    group.user_role === 'moderator' ? 'bg-warning/15 text-warning' :
                                        'bg-pb-raised text-pb-muted'}
                            `}>
                                {group.user_role.charAt(0).toUpperCase() + group.user_role.slice(1)}
                            </span>
                        )}
                    </div>

                    {/* Creator info */}
                    {group.creator && (<div className="flex items-center gap-2 mt-4 pt-4 border-t border-pb-border">
                        <span className="text-sm text-pb-muted">Created by</span>
                        <Link
                            to={`/profile/${group.creator.username}`}
                            className="flex items-center gap-2 group"
                        >
                            {group.creator.avatar_url ? (
                                <img
                                    src={group.creator.avatar_url}
                                    alt={group.creator.display_name}
                                    className="w-6 h-6 rounded-full object-cover"
                                />
                            ) : (
                                <div className="w-6 h-6 rounded-full bg-pb-accent/15 flex items-center justify-center text-pb-accent-text text-xs font-medium">
                                    {group.creator.display_name.charAt(0).toUpperCase()}
                                </div>
                            )}
                            <span className="text-sm font-medium text-pb-text group-hover:text-pb-accent-text transition-colors">
                                {group.creator.display_name}
                            </span>
                        </Link>
                    </div>)}
                </div>
            </div>
        </div>
    );
}
