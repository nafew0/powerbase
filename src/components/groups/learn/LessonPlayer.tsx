import { useState } from 'react';
import { ChevronLeft, ChevronRight, CheckCircle2, Circle, Edit2, Loader2 } from 'lucide-react';
import { markLessonComplete, markLessonIncomplete } from '@/services/module';
import type { RecordingWithCompletion } from '@/types';
import { APP_CONFIG } from '@/config/app';
import { playSound } from '@/game/sound';
import LessonNotes from './LessonNotes';
import LessonVideo from './LessonVideo';

interface LessonPlayerProps {
    recording: RecordingWithCompletion;
    moduleId: string;
    userId: string;
    prevRecording: { id: string; title: string } | null;
    nextRecording: { id: string; title: string } | null;
    onNavigate: (recordingId: string) => void;
    onCompletionChange: (completed: boolean) => void;
    /** Set for people who manage the classroom. */
    onEdit?: () => void;
    commentSection?: React.ReactNode;
}

export default function LessonPlayer({
    recording,
    moduleId,
    userId,
    prevRecording,
    nextRecording,
    onNavigate,
    onCompletionChange,
    onEdit,
    commentSection,
}: LessonPlayerProps) {
    const [isCompleted, setIsCompleted] = useState(recording.is_completed);
    const [isToggling, setIsToggling] = useState(false);

    const handleToggleComplete = async () => {
        try {
            setIsToggling(true);
            if (isCompleted) {
                await markLessonIncomplete(userId, recording.id);
                setIsCompleted(false);
            } else {
                await markLessonComplete(userId, recording.id, moduleId);
                setIsCompleted(true);
                playSound('tap');
            }
            onCompletionChange(!isCompleted);
        } catch (error) {
            console.error('Error toggling completion:', error);
        } finally {
            setIsToggling(false);
        }
    };

    return (
        <div className="mx-auto max-w-3xl space-y-6">
            {recording.video_platform && (
                <LessonVideo platform={recording.video_platform} videoId={recording.video_id} videoUrl={recording.video_url} title={recording.title} />
            )}

            <div>
                <div className="flex items-start justify-between gap-3">
                    <h2 className="min-w-0 break-words text-xl font-semibold text-pb-text">{recording.title}</h2>
                    {onEdit && (
                        <button type="button" onClick={onEdit} className="btn-ghost min-h-11 min-w-11 p-2" title="Edit lesson" aria-label="Edit lesson">
                            <Edit2 className="h-4 w-4" />
                        </button>
                    )}
                </div>
                {recording.description && <p className="mt-2 text-sm text-pb-muted">{recording.description}</p>}
            </div>

            {recording.content && <LessonNotes html={recording.content} />}

            {/* Navigation & Complete */}
            <div className="flex items-center gap-3 py-4 border-t border-b border-surface-200 dark:border-surface-700">
                {/* Previous */}
                <button
                    onClick={() => prevRecording && onNavigate(prevRecording.id)}
                    disabled={!prevRecording}
                    className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg border border-surface-200 dark:border-surface-700 text-surface-600 dark:text-surface-400 hover:bg-surface-50 dark:hover:bg-surface-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors min-w-0"
                >
                    <ChevronLeft className="w-4 h-4 flex-shrink-0" />
                    <span className="truncate hidden sm:inline">
                        {prevRecording ? prevRecording.title : 'Previous'}
                    </span>
                    <span className="sm:hidden">Prev</span>
                </button>

                {/* Mark Complete */}
                <button
                    onClick={handleToggleComplete}
                    disabled={isToggling || APP_CONFIG.demo.enabled}
                    title={APP_CONFIG.demo.enabled ? 'Progress changes are disabled in the shared demo' : undefined}
                    className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors flex-shrink-0 ${
                        isCompleted
                            ? 'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 border border-green-200 dark:border-green-800 hover:bg-green-100 dark:hover:bg-green-900/30'
                            : 'bg-primary-600 text-white hover:bg-primary-700'
                    }`}
                >
                    {isToggling ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                    ) : isCompleted ? (
                        <CheckCircle2 className="w-4 h-4" />
                    ) : (
                        <Circle className="w-4 h-4" />
                    )}
                    {APP_CONFIG.demo.enabled ? 'Read-only' : isCompleted ? 'Completed' : 'Mark Complete'}
                </button>

                {/* Next */}
                <button
                    onClick={() => nextRecording && onNavigate(nextRecording.id)}
                    disabled={!nextRecording}
                    className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg border border-surface-200 dark:border-surface-700 text-surface-600 dark:text-surface-400 hover:bg-surface-50 dark:hover:bg-surface-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors ml-auto min-w-0"
                >
                    <span className="truncate hidden sm:inline">
                        {nextRecording ? nextRecording.title : 'Next'}
                    </span>
                    <span className="sm:hidden">Next</span>
                    <ChevronRight className="w-4 h-4 flex-shrink-0" />
                </button>
            </div>

            {/* Comments Section */}
            {commentSection && (
                <div>
                    <h3 className="text-lg font-semibold text-surface-900 dark:text-surface-50 mb-4">
                        Discussion
                    </h3>
                    {commentSection}
                </div>
            )}
        </div>
    );
}
