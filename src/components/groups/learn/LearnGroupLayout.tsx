import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Lock, Loader2 } from 'lucide-react';
import PostFeed from '@/components/feed/PostFeed';
import { useRewardContext } from '@/game';
import { groupKind, kindWords } from '@/lib/groupKind';
import { askFirst, Button, PAGE_FRAME, RAIL_GRID, Tabs, tell } from '@/ui';
import { useAuth } from '@/contexts/AuthContext';
import type { GroupWithDetails } from '@/services/group';
import type { TabValue } from '@/components/groups/GroupTabs';
import type { ModuleWithProgress, RecordingWithCompletion, Module } from '@/types';
import {
    getModulesWithProgress,
    getModuleRecordings,
    getRecordingById,
    getAdjacentRecordings,
    deleteModule,
    reorderModules,
} from '@/services/module';
import CompactGroupHeader from './CompactGroupHeader';
import LearnSidebar from './LearnSidebar';
import ModuleGrid from './ModuleGrid';
import ModuleDetail from './ModuleDetail';
import LessonPlayer from './LessonPlayer';
import ManageModuleModal from './ManageModuleModal';
import { AddRecordingModal, UploadAssetsModal } from '@/components/groups';
import CommentSection from '@/components/feed/CommentSection';
import GroupMembers from '@/components/groups/GroupMembers';
import AddMember from './AddMember';

type Section = 'lessons' | 'discussion' | 'members';

interface LearnGroupLayoutProps {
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

export default function LearnGroupLayout({
    group,
    canViewContent,
    onJoin,
    onLeave,
    isJoining,
    isLeaving,
    onMemberChange,
}: LearnGroupLayoutProps) {
    const { user, isPlatformAdmin } = useAuth();
    const { celebrate } = useRewardContext();
    const words = kindWords(groupKind(group));
    // PowerBase admins manage every classroom, whether or not they joined it.
    const role = isPlatformAdmin ? 'admin' : group.user_role;
    const canManage = role === 'admin' || role === 'moderator';
    const [searchParams, setSearchParams] = useSearchParams();

    // State
    const [modules, setModules] = useState<ModuleWithProgress[]>([]);
    const [moduleRecordings, setModuleRecordings] = useState<Record<string, RecordingWithCompletion[]>>({});
    const [isLoading, setIsLoading] = useState(true);

    // Current view state from URL params
    const activeModuleId = searchParams.get('module') || undefined;
    const activeRecordingId = searchParams.get('lesson') || undefined;
    const requested = searchParams.get('tab');
    const section: Section = requested === 'discussion' || requested === 'members' ? requested : 'lessons';

    // Active module/recording data
    const [activeModule, setActiveModule] = useState<ModuleWithProgress | null>(null);
    const [activeRecording, setActiveRecording] = useState<RecordingWithCompletion | null>(null);
    const [adjacentRecordings, setAdjacentRecordings] = useState<{
        prev: { id: string; title: string } | null;
        next: { id: string; title: string } | null;
    }>({ prev: null, next: null });

    // Modals
    const [showModuleModal, setShowModuleModal] = useState(false);
    const [editingModule, setEditingModule] = useState<Module | null>(null);
    const [showRecordingModal, setShowRecordingModal] = useState(false);
    const [showAssetModal, setShowAssetModal] = useState(false);
    const [editingRecording, setEditingRecording] = useState<RecordingWithCompletion | null>(null);
    const [revision, setRevision] = useState(0);
    const [memberRevision, setMemberRevision] = useState(0);

    // Determine view
    const view = activeRecordingId ? 'lesson' : activeModuleId ? 'module' : 'grid';

    // Fetch modules
    const loadModules = useCallback(async () => {
        if (!user) return;
        try {
            setIsLoading(true);
            const data = await getModulesWithProgress(group.id, user.id);
            setModules(data);

            // Load recordings for all modules (for sidebar)
            const recordingsMap: Record<string, RecordingWithCompletion[]> = {};
            await Promise.all(
                data.map(async (mod) => {
                    const recs = await getModuleRecordings(mod.id, user.id);
                    recordingsMap[mod.id] = recs;
                })
            );
            setModuleRecordings(recordingsMap);
        } catch (error) {
            console.error('Error loading modules:', error);
        } finally {
            setIsLoading(false);
        }
    }, [group.id, user]);

    useEffect(() => {
        if (canViewContent) {
            loadModules();
        }
    }, [canViewContent, loadModules]);

    // Alerts and reports link to a lesson without its module: add the module, keep the rest of the address.
    useEffect(() => {
        if (!activeRecordingId || activeModuleId || isLoading) return;
        const home = Object.keys(moduleRecordings).find(id => moduleRecordings[id].some(lesson => lesson.id === activeRecordingId));
        setSearchParams(params => { if (home) params.set('module', home); else params.delete('lesson'); return params; }, { replace: true });
    }, [activeRecordingId, activeModuleId, isLoading, moduleRecordings, setSearchParams]);

    // Load active module detail when URL changes
    useEffect(() => {
        if (activeModuleId && modules.length > 0) {
            const mod = modules.find((m) => m.id === activeModuleId);
            setActiveModule(mod || null);
        } else {
            setActiveModule(null);
        }
    }, [activeModuleId, modules]);

    const loadActiveRecording = useCallback(async (recordingId: string, moduleId: string) => {
        try {
            const [recording, adjacent] = await Promise.all([
                getRecordingById(recordingId),
                getAdjacentRecordings(recordingId, moduleId),
            ]);

            if (recording) {
                const modRecs = moduleRecordings[moduleId] || [];
                const recWithCompletion = modRecs.find((r) => r.id === recordingId);
                setActiveRecording({
                    ...recording,
                    is_completed: recWithCompletion?.is_completed || false,
                });
            }
            setAdjacentRecordings(adjacent);
        } catch (error) {
            console.error('Error loading recording:', error);
        }
    }, [moduleRecordings]);

    // Load active recording when URL changes
    useEffect(() => {
        if (activeRecordingId && activeModuleId && user) {
            void loadActiveRecording(activeRecordingId, activeModuleId);
        } else {
            setActiveRecording(null);
            setAdjacentRecordings({ prev: null, next: null });
        }
    }, [activeRecordingId, activeModuleId, user, loadActiveRecording]);

    // Navigation handlers
    const navigateToModule = (moduleId: string) => {
        setSearchParams({ module: moduleId });
    };

    const navigateToLesson = (moduleId: string, recordingId: string) => {
        setSearchParams({ module: moduleId, lesson: recordingId });
    };

    const navigateToGrid = () => {
        setSearchParams({});
    };

    const handleLessonNavigate = (recordingId: string) => {
        if (activeModuleId) {
            navigateToLesson(activeModuleId, recordingId);
        }
    };

    // Module management
    const handleAddModule = () => {
        setEditingModule(null);
        setShowModuleModal(true);
    };

    const handleEditModule = () => {
        if (activeModule) {
            setEditingModule(activeModule);
            setShowModuleModal(true);
        }
    };

    const handleDeleteModule = async () => {
        if (!activeModule) return;
        if (!await askFirst({ title: `Delete “${activeModule.title}”?`, text: 'Its lessons and files leave the classroom.', action: 'Delete', danger: true })) return;

        try {
            await deleteModule(activeModule.id);
            navigateToGrid();
            loadModules();
        } catch (error) {
            console.error('Error deleting module:', error);
            tell('The module was not deleted.', { bad: true });
        }
    };

    const handleModuleModalSuccess = () => {
        setShowModuleModal(false);
        setEditingModule(null);
        loadModules();
    };

    const handleCompletionChange = (completed: boolean) => {
        if (completed && activeModule) {
            // A moment on screen, not points: those come from the database.
            const others = (moduleRecordings[activeModule.id] ?? []).filter(lesson => lesson.id !== activeRecordingId);
            const finished = others.every(lesson => lesson.is_completed);
            const wasDone = moduleRecordings[activeModule.id]?.find(lesson => lesson.id === activeRecordingId)?.is_completed;
            if (finished && !wasDone) celebrate({ tier: 3, title: 'Module complete', detail: activeModule.title });
        }
        void loadModules();
    };

    const handleMoveModule = async (step: -1 | 1) => {
        const from = modules.findIndex(module => module.id === activeModuleId);
        const next = [...modules];
        [next[from], next[from + step]] = [next[from + step], next[from]];
        setModules(next);
        try {
            await reorderModules(group.id, next.map(module => module.id));
        } catch {
            tell('The new order was not saved.', { bad: true });
        }
        void loadModules();
    };

    const closeRecordingModal = () => {
        setShowRecordingModal(false);
        setEditingRecording(null);
    };

    if (!canViewContent) {
        return (
            <div className={`${PAGE_FRAME} py-8`}>
                <div className="card p-12 text-center">
                    <div className="w-16 h-16 mx-auto mb-4 bg-pb-raised rounded-full flex items-center justify-center">
                        <Lock className="w-8 h-8 text-pb-muted" />
                    </div>
                    <h3 className="text-lg font-medium text-pb-text mb-2">
                        This is a private {words.one}
                    </h3>
                    <p className="text-pb-muted max-w-md mx-auto">
                        An admin adds members to this {words.one}.
                    </p>
                </div>
            </div>
        );
    }

    if (isLoading && modules.length === 0) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <Loader2 className="w-8 h-8 text-pb-accent-text animate-spin" />
            </div>
        );
    }

    const moduleIndex = modules.findIndex(module => module.id === activeModuleId);
    const lessons = activeModuleId ? moduleRecordings[activeModuleId] ?? [] : [];

    return (
        <div className="flex min-h-[calc(100vh-4rem)]">
            {/* Module and lesson list */}
            {section === 'lessons' && view !== 'grid' && (
                <LearnSidebar
                    modules={modules}
                    moduleRecordings={moduleRecordings}
                    activeModuleId={activeModuleId}
                    activeRecordingId={activeRecordingId}
                    onSelectModule={navigateToModule}
                    onSelectLesson={navigateToLesson}
                    onBackToModules={navigateToGrid}
                    showBackButton
                />
            )}

            <div className="min-w-0 flex-1">
                <CompactGroupHeader
                    group={group}
                    canEditSettings={isPlatformAdmin}
                    onJoin={onJoin}
                    onLeave={onLeave}
                    isJoining={isJoining}
                    isLeaving={isLeaving}
                />

                <div className={`${PAGE_FRAME} py-6`}>
                    <Tabs<Section>
                        className="mb-6 max-w-full overflow-x-auto"
                        value={section}
                        onChange={next => setSearchParams(next === 'lessons' ? {} : { tab: next })}
                        tabs={[{ value: 'lessons', label: 'Modules' }, { value: 'discussion', label: 'Discussion' }, { value: 'members', label: 'Members' }]}
                    />

                    {section === 'discussion' && (
                        <div className={RAIL_GRID}>
                            <div className="min-w-0">
                                <PostFeed
                                    groupId={group.id}
                                    canPost={group.is_member || isPlatformAdmin}
                                    joinPrompt={!group.is_private && (
                                        <Button block disabled={isJoining} onClick={onJoin}>Join this {words.one} to post</Button>
                                    )}
                                />
                            </div>
                            <aside aria-label="Members">
                                <GroupMembers groupId={group.id} userRole={role} compact limit={5} />
                            </aside>
                        </div>
                    )}

                    {section === 'members' && (
                        <div className="space-y-4">
                            {canManage && <AddMember groupId={group.id} onAdded={() => { setMemberRevision(n => n + 1); onMemberChange(); }} />}
                            <GroupMembers key={memberRevision} groupId={group.id} userRole={role} compact={false} limit={50} />
                        </div>
                    )}

                    {section === 'lessons' && view === 'grid' && (
                        <ModuleGrid
                            modules={modules}
                            isLoading={isLoading && modules.length === 0}
                            userRole={role}
                            onModuleClick={navigateToModule}
                            onAddModule={handleAddModule}
                        />
                    )}

                    {section === 'lessons' && view === 'module' && activeModule && (
                        <ModuleDetail
                            key={activeModule.id}
                            module={activeModule}
                            userRole={role}
                            revision={revision}
                            onLessonClick={(recId) => navigateToLesson(activeModule.id, recId)}
                            onBack={navigateToGrid}
                            onAddRecording={() => setShowRecordingModal(true)}
                            onEditRecording={lesson => { setEditingRecording(lesson); setShowRecordingModal(true); }}
                            onAddAsset={() => setShowAssetModal(true)}
                            onEditModule={handleEditModule}
                            onDeleteModule={handleDeleteModule}
                            onMoveModule={step => void handleMoveModule(step)}
                            canMove={{ up: moduleIndex > 0, down: moduleIndex < modules.length - 1 }}
                            onLessonsChange={() => void loadModules()}
                        />
                    )}

                    {section === 'lessons' && view === 'lesson' && activeRecording && activeModuleId && user && (
                        <LessonPlayer
                            key={activeRecording.id}
                            recording={activeRecording}
                            moduleId={activeModuleId}
                            userId={user.id}
                            prevRecording={adjacentRecordings.prev}
                            nextRecording={adjacentRecordings.next}
                            onNavigate={handleLessonNavigate}
                            onCompletionChange={handleCompletionChange}
                            onEdit={canManage ? () => { setEditingRecording(activeRecording); setShowRecordingModal(true); } : undefined}
                            commentSection={
                                <CommentSection recordingId={activeRecording.id} title="Comments" />
                            }
                        />
                    )}
                </div>
            </div>

            {/* Modals */}
            <ManageModuleModal
                isOpen={showModuleModal}
                groupId={group.id}
                onClose={() => {
                    setShowModuleModal(false);
                    setEditingModule(null);
                }}
                onSuccess={handleModuleModalSuccess}
                editingModule={editingModule}
                nextOrder={Math.max(-1, ...modules.map(module => module.display_order)) + 1}
            />

            <AddRecordingModal
                isOpen={showRecordingModal}
                groupId={group.id}
                moduleId={activeModuleId}
                editingRecording={editingRecording}
                nextOrder={Math.max(-1, ...lessons.map(lesson => lesson.display_order)) + 1}
                onClose={closeRecordingModal}
                onSuccess={() => {
                    closeRecordingModal();
                    setRevision(n => n + 1);
                    void loadModules();
                }}
            />

            <UploadAssetsModal
                isOpen={showAssetModal}
                groupId={group.id}
                moduleId={activeModuleId}
                onClose={() => setShowAssetModal(false)}
                onSuccess={() => {
                    setShowAssetModal(false);
                    setRevision(n => n + 1);
                }}
            />
        </div>
    );
}
