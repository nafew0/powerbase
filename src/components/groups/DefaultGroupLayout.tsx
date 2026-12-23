import { Lock } from 'lucide-react';
import { GroupHeader, GroupMembers, GroupTabs, GroupAssets, GroupRecordings } from '@/components/groups';
import type { TabValue } from '@/components/groups/GroupTabs';
import type { GroupWithDetails } from '@/services/group';
import PostFeed from '@/components/feed/PostFeed';

interface DefaultGroupLayoutProps {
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

export default function DefaultGroupLayout({
    group,
    canViewContent,
    activeTab,
    onTabChange,
    onJoin,
    onLeave,
    isJoining,
    isLeaving,
    onMemberChange,
}: DefaultGroupLayoutProps) {
    return (
        <div>
            {/* Group Header */}
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <GroupHeader
                    group={group}
                    onJoin={onJoin}
                    onLeave={onLeave}
                    isJoining={isJoining}
                    isLeaving={isLeaving}
                />
            </div>

            {/* Tabs */}
            {canViewContent && (
                <GroupTabs activeTab={activeTab} onTabChange={onTabChange} />
            )}

            {/* Content */}
            {canViewContent ? (
                <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                        {/* Main content area */}
                        <div className="lg:col-span-2">
                            {activeTab === 'feed' && <PostFeed groupId={group.id} canPost={group.is_member} />}
                            {activeTab === 'assets' && (
                                <GroupAssets groupId={group.id} userRole={group.user_role} />
                            )}
                            {activeTab === 'recordings' && (
                                <GroupRecordings groupId={group.id} userRole={group.user_role} />
                            )}
                        </div>

                        {/* Sidebar */}
                        <div className="space-y-6">
                            <GroupMembers
                                groupId={group.id}
                                userRole={group.user_role}
                                compact={true}
                                limit={5}
                                onMemberChange={onMemberChange}
                            />
                        </div>
                    </div>
                </div>
            ) : (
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
            )}
        </div>
    );
}
