import { Lock } from 'lucide-react';
import { GroupMembers, GroupTabs, GroupAssets, GroupRecordings } from '@/components/groups';
import { AnnouncementBanner } from '@/components/admin';
import CompactGroupHeader from './learn/CompactGroupHeader';
import type { TabValue } from '@/components/groups/GroupTabs';
import type { GroupWithDetails } from '@/services/group';
import PostFeed from '@/components/feed/PostFeed';

interface SidebarGroupLayoutProps {
    group: GroupWithDetails;
    canViewContent: boolean;
    activeTab: TabValue;
    onTabChange: (tab: TabValue) => void;
    onJoin: () => void;
    onLeave: () => void;
    isJoining: boolean;
    isLeaving: boolean;
    onMemberChange: () => void;
}

export default function SidebarGroupLayout({
    group,
    canViewContent,
    activeTab,
    onTabChange,
    onJoin,
    onLeave,
    isJoining,
    isLeaving,
    onMemberChange,
}: SidebarGroupLayoutProps) {
    if (!canViewContent) {
        return (
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div className="card p-12 text-center">
                    <div className="w-16 h-16 mx-auto mb-4 bg-pb-raised rounded-full flex items-center justify-center">
                        <Lock className="w-8 h-8 text-pb-muted" />
                    </div>
                    <h3 className="text-lg font-medium text-pb-text mb-2">
                        This is a private league
                    </h3>
                    <p className="text-pb-muted max-w-md mx-auto">
                        Only its members see what is inside. Ask an admin to add you.
                    </p>
                </div>
            </div>
        );
    }

    return (
        <>
            {/* First on every screen: which league this is, join or leave, its board. */}
            <CompactGroupHeader group={group} onJoin={onJoin} onLeave={onLeave} isJoining={isJoining} isLeaving={isLeaving} />
            <AnnouncementBanner groupId={group.id} />
            <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8">
                    <div className="min-w-0 space-y-4 lg:col-span-2">
                        <div className="overflow-x-auto border-b border-pb-border scrollbar-hide">
                            <GroupTabs activeTab={activeTab} onTabChange={onTabChange} variant="inline" />
                        </div>
                        {activeTab === 'feed' && <PostFeed groupId={group.id} canPost={group.is_member} />}
                        {activeTab === 'assets' && <GroupAssets groupId={group.id} userRole={group.user_role} />}
                        {activeTab === 'recordings' && <GroupRecordings groupId={group.id} userRole={group.user_role} />}
                    </div>
                    <aside className="space-y-6" aria-label="Members">
                        <GroupMembers groupId={group.id} userRole={group.user_role} compact={true} limit={5} onMemberChange={onMemberChange} />
                    </aside>
                </div>
            </div>
        </>
    );
}
