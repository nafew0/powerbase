import { useState, useEffect, useCallback } from 'react';
import { ArrowDown, ArrowLeft, ArrowUp, CheckCircle2, Circle, Edit2, FileText, Image as ImageIcon, Loader2, Play, Plus, Trash2, Video } from 'lucide-react';
import type { ModuleWithProgress, RecordingWithCompletion, GroupAssetWithDetails, GroupRole } from '@/types';
import { getModuleRecordings, getModuleAssets, reorderLessons } from '@/services/module';
import { deleteGroupAsset, deleteRecording } from '@/services/group';
import { deleteFile, getSignedDownloadUrl } from '@/services/s3';
import { useAuth } from '@/contexts/AuthContext';
import { Button, EmptyState, ProgressBar, Skeleton, Tabs, askFirst } from '@/ui';
import { lessonThumbnail } from './videoSource';

interface ModuleDetailProps {
    module: ModuleWithProgress;
    userRole: GroupRole | null;
    /** Changes after a lesson or file is added or edited, to load the lists again. */
    revision: number;
    onLessonClick: (recordingId: string) => void;
    onBack: () => void;
    onAddRecording: () => void;
    onEditRecording: (recording: RecordingWithCompletion) => void;
    onAddAsset: () => void;
    onEditModule: () => void;
    onDeleteModule: () => void;
    onMoveModule: (step: -1 | 1) => void;
    canMove: { up: boolean; down: boolean };
    onLessonsChange: () => void;
}

type TabValue = 'lessons' | 'files';

const iconButton = 'btn-ghost min-h-11 min-w-11 p-2 disabled:opacity-30';

function formatFileSize(bytes: number | null) {
    if (!bytes) return '';
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function ModuleDetail({
    module, userRole, revision, onLessonClick, onBack, onAddRecording, onEditRecording, onAddAsset,
    onEditModule, onDeleteModule, onMoveModule, canMove, onLessonsChange,
}: ModuleDetailProps) {
    const { user } = useAuth();
    const [activeTab, setActiveTab] = useState<TabValue>('lessons');
    const [recordings, setRecordings] = useState<RecordingWithCompletion[]>([]);
    const [assets, setAssets] = useState<GroupAssetWithDetails[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const canManage = userRole === 'admin' || userRole === 'moderator';

    const loadContent = useCallback(async () => {
        try {
            const [recs, assetData] = await Promise.all([getModuleRecordings(module.id, user?.id), getModuleAssets(module.id)]);
            setRecordings(recs);
            setAssets(assetData);
            setError('');
        } catch {
            setError('This module could not be loaded. Refresh to try again.');
        } finally {
            setIsLoading(false);
        }
    }, [module.id, user?.id]);

    useEffect(() => { void loadContent(); }, [loadContent, revision]);

    async function change(action: () => Promise<void>, failure: string) {
        setBusy(true);
        setError('');
        try {
            await action();
            onLessonsChange();
        } catch {
            setError(failure);
        } finally {
            await loadContent();
            setBusy(false);
        }
    }

    function moveLesson(index: number, step: -1 | 1) {
        const next = [...recordings];
        [next[index], next[index + step]] = [next[index + step], next[index]];
        setRecordings(next);
        void change(() => reorderLessons(next.map(row => row.id)), 'The order could not be saved.');
    }

    async function removeLesson(recording: RecordingWithCompletion) {
        if (!await askFirst({ title: `Delete “${recording.title}”?`, text: 'Its comments and everyone’s progress on it go too.', action: 'Delete', danger: true })) return;
        void change(async () => {
            await deleteRecording(recording.id);
            if (recording.video_platform === 'upload' && recording.video_url) {
                await deleteFile(recording.video_url.replace(/^private:/, '')).catch(() => undefined);
            }
        }, 'The lesson could not be deleted.');
    }

    async function removeFile(asset: GroupAssetWithDetails) {
        if (!await askFirst({ title: `Remove “${asset.filename}”?`, text: 'It leaves this module.', action: 'Remove', danger: true })) return;
        void change(() => deleteGroupAsset(asset.id), 'The file could not be removed.');
    }

    async function openFile(asset: GroupAssetWithDetails) {
        // Opened before waiting, so the browser does not treat it as a pop-up.
        const tab = window.open('', '_blank');
        try {
            const url = await getSignedDownloadUrl(asset.file_url);
            if (tab) tab.location.href = url;
        } catch {
            tab?.close();
            setError('This file is unavailable, or you no longer have access.');
        }
    }

    return (
        <div className="mx-auto max-w-3xl space-y-6">
            <div className="flex flex-wrap items-start gap-3">
                <button type="button" onClick={onBack} className={iconButton} aria-label="Back to modules"><ArrowLeft className="h-5 w-5" /></button>
                <div className="min-w-0 flex-1 basis-48">
                    <h2 className="break-words text-xl font-semibold text-pb-text">{module.title}</h2>
                    {module.description && <p className="mt-1 text-sm text-pb-muted">{module.description}</p>}
                    <div className="mt-3 flex max-w-sm items-center gap-3">
                        <ProgressBar className="flex-1" value={module.progress_percentage / 100} label={`${module.title} progress`} celebrateAtFull />
                        <span className="num text-xs text-pb-muted">{module.completed_count}/{module.recording_count}</span>
                    </div>
                </div>
                {canManage && (
                    <div className="flex">
                        <button type="button" className={iconButton} disabled={!canMove.up} onClick={() => onMoveModule(-1)} title="Move module earlier" aria-label="Move module earlier"><ArrowUp className="h-4 w-4" /></button>
                        <button type="button" className={iconButton} disabled={!canMove.down} onClick={() => onMoveModule(1)} title="Move module later" aria-label="Move module later"><ArrowDown className="h-4 w-4" /></button>
                        <button type="button" className={iconButton} onClick={onEditModule} title="Edit module" aria-label="Edit module"><Edit2 className="h-4 w-4" /></button>
                        <button type="button" className={`${iconButton} hover:text-danger`} onClick={onDeleteModule} title="Delete module" aria-label="Delete module"><Trash2 className="h-4 w-4" /></button>
                    </div>
                )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
                <Tabs<TabValue> value={activeTab} onChange={setActiveTab}
                    tabs={[{ value: 'lessons', label: 'Lessons', count: recordings.length }, { value: 'files', label: 'Files', count: assets.length }]} />
                {canManage && (activeTab === 'lessons'
                    ? <Button onClick={onAddRecording}><Plus className="h-4 w-4" />Add lesson</Button>
                    : <Button onClick={onAddAsset}><Plus className="h-4 w-4" />Upload files</Button>)}
            </div>

            {error && <p role="alert" className="text-sm text-danger">{error}</p>}

            {isLoading ? <div className="space-y-2">{[0, 1, 2].map(i => <Skeleton key={i} className="h-20 w-full" rounded="rounded-2xl" />)}</div>
                : activeTab === 'lessons' ? (recordings.length === 0
                    ? <EmptyState title={canManage ? 'Add the first lesson: a video, a link or just text.' : 'No lessons here yet.'} icon={<Video className="h-10 w-10 text-pb-accent-text" />} />
                    : <ol className="card divide-y divide-pb-border overflow-hidden">
                        {recordings.map((recording, index) => {
                            const thumbnail = lessonThumbnail(recording.video_platform, recording.video_id);
                            return (
                                <li key={recording.id} className="flex flex-wrap items-center">
                                    <button type="button" onClick={() => onLessonClick(recording.id)}
                                        className="flex min-w-0 flex-1 basis-64 items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-pb-raised/60">
                                        {recording.is_completed
                                            ? <CheckCircle2 className="h-5 w-5 flex-shrink-0 text-success" aria-label="Completed" />
                                            : <Circle className="h-5 w-5 flex-shrink-0 text-pb-muted/50" aria-label="Not completed" />}
                                        <span className="relative flex h-14 w-24 flex-shrink-0 items-center justify-center overflow-hidden rounded-lg bg-honest-void-2">
                                            {thumbnail && <img src={thumbnail} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-80"
                                                onError={event => { event.currentTarget.style.display = 'none'; }} />}
                                            {recording.video_platform
                                                ? <Play className="relative h-5 w-5 text-honest-starlight" fill="currentColor" />
                                                : <FileText className="relative h-5 w-5 text-honest-gold" />}
                                        </span>
                                        <span className="min-w-0">
                                            <span className="line-clamp-2 text-sm font-medium text-pb-text">{recording.title}</span>
                                            {recording.description && <span className="line-clamp-1 text-xs text-pb-muted">{recording.description}</span>}
                                        </span>
                                    </button>
                                    {canManage && (
                                        <span className="ml-auto flex pr-2">
                                            <button type="button" className={iconButton} disabled={busy || index === 0} onClick={() => moveLesson(index, -1)} aria-label={`Move ${recording.title} up`}><ArrowUp className="h-4 w-4" /></button>
                                            <button type="button" className={iconButton} disabled={busy || index === recordings.length - 1} onClick={() => moveLesson(index, 1)} aria-label={`Move ${recording.title} down`}><ArrowDown className="h-4 w-4" /></button>
                                            <button type="button" className={iconButton} disabled={busy} onClick={() => onEditRecording(recording)} aria-label={`Edit ${recording.title}`}><Edit2 className="h-4 w-4" /></button>
                                            <button type="button" className={`${iconButton} hover:text-danger`} disabled={busy} onClick={() => removeLesson(recording)} aria-label={`Delete ${recording.title}`}><Trash2 className="h-4 w-4" /></button>
                                        </span>
                                    )}
                                </li>
                            );
                        })}
                    </ol>)
                : (assets.length === 0
                    ? <EmptyState title={canManage ? 'Add worksheets, slides, pictures or a video for members to open.' : 'No files here yet.'} icon={<FileText className="h-10 w-10 text-pb-accent-text" />} />
                    : <ul className="card divide-y divide-pb-border overflow-hidden">
                        {assets.map(asset => {
                            const Icon = asset.mime_type?.startsWith('video/') ? Video : asset.mime_type?.startsWith('image/') ? ImageIcon : FileText;
                            return (
                                <li key={asset.id} className="flex items-center">
                                    <button type="button" onClick={() => void openFile(asset)} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left hover:bg-pb-raised/60">
                                        <Icon className="h-5 w-5 flex-shrink-0 text-pb-muted" />
                                        <span className="min-w-0">
                                            <span className="block truncate text-sm font-medium text-pb-text">{asset.filename}</span>
                                            <span className="text-xs text-pb-muted">{formatFileSize(asset.file_size)}</span>
                                        </span>
                                    </button>
                                    {canManage && <button type="button" className={`${iconButton} mr-2 hover:text-danger`} disabled={busy} onClick={() => removeFile(asset)} aria-label={`Remove ${asset.filename}`}><Trash2 className="h-4 w-4" /></button>}
                                </li>
                            );
                        })}
                    </ul>)}
            {busy && <Loader2 className="h-4 w-4 animate-spin text-pb-muted" aria-label="Saving" />}
        </div>
    );
}
