import { lazy, Suspense, useEffect, useId, useMemo, useState } from 'react';
import { FileText, Link as LinkIcon, Upload } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { createRecording, updateRecording } from '@/services/group';
import { deleteFile, uploadImage, uploadLessonVideo } from '@/services/s3';
import type { Recording } from '@/types';
import { Button, Modal, ProgressBar, Skeleton } from '@/ui';
import LessonVideo from './learn/LessonVideo';
import { parseVideoUrl } from './learn/videoSource';

const RichTextEditor = lazy(() => import('@/components/feed/RichTextEditor'));

type Source = 'upload' | 'link' | 'none';

interface AddRecordingModalProps {
    isOpen: boolean;
    groupId: string;
    /** Set for a classroom lesson, which can also be text only and has notes with pictures. */
    moduleId?: string | null;
    onClose: () => void;
    onSuccess: () => void;
    editingRecording?: Recording | null;
    nextOrder?: number;
}

export default function AddRecordingModal({
    isOpen,
    groupId,
    moduleId,
    onClose,
    onSuccess,
    editingRecording = null,
    nextOrder = 0,
}: AddRecordingModalProps) {
    const { user } = useAuth();
    const formId = useId();
    const isLesson = Boolean(moduleId);
    const word = isLesson ? 'lesson' : 'recording';
    const [source, setSource] = useState<Source>('upload');
    const [link, setLink] = useState('');
    const [file, setFile] = useState<File | null>(null);
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [content, setContent] = useState('');
    const [progress, setProgress] = useState<number>();
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!isOpen) return;
        const platform = editingRecording?.video_platform;
        setSource(platform === 'upload' ? 'upload' : platform ? 'link' : editingRecording ? 'none' : 'upload');
        setLink(platform && platform !== 'upload' ? editingRecording?.video_url ?? '' : '');
        setFile(null);
        setTitle(editingRecording?.title ?? '');
        setDescription(editingRecording?.description ?? '');
        setContent(editingRecording?.content ?? '');
        setProgress(undefined);
        setError('');
    }, [isOpen, editingRecording]);

    const preview = useMemo(() => file ? URL.createObjectURL(file) : '', [file]);
    useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

    const parsed = parseVideoUrl(link);
    const storedUpload = editingRecording?.video_platform === 'upload' ? editingRecording : null;
    const hasVideo = source === 'upload' ? Boolean(file || storedUpload) : source === 'link' ? Boolean(parsed) : true;
    const ready = title.trim().length > 0 && hasVideo;

    async function save() {
        if (!user || !ready) return;
        setSaving(true);
        setError('');
        let uploadedKey = '';
        try {
            let video: Pick<Recording, 'video_url' | 'video_platform' | 'video_id' | 'thumbnail_url'> =
                { video_url: null, video_platform: null, video_id: null, thumbnail_url: null };
            if (source === 'link' && parsed) {
                video = { video_url: link.trim(), video_platform: parsed.platform, video_id: parsed.videoId, thumbnail_url: parsed.thumbnailUrl };
            } else if (source === 'upload' && file) {
                setProgress(0);
                const result = await uploadLessonVideo(file, groupId, setProgress);
                uploadedKey = result.key;
                video = { video_url: result.url, video_platform: 'upload', video_id: result.fileName, thumbnail_url: null };
            } else if (source === 'upload' && storedUpload) {
                video = {
                    video_url: storedUpload.video_url, video_platform: 'upload',
                    video_id: storedUpload.video_id, thumbnail_url: storedUpload.thumbnail_url,
                };
            }
            const fields = {
                ...video,
                title: title.trim(),
                description: description.trim() || null,
                content: isLesson && content.replace(/<(?!img)[^>]*>/g, '').trim() ? content : null,
            };
            if (editingRecording) {
                await updateRecording(editingRecording.id, fields);
                // The replaced file has no other owner. A failed cleanup only leaves an unused file.
                if (storedUpload?.video_url && storedUpload.video_url !== video.video_url) {
                    void deleteFile(storedUpload.video_url.replace(/^private:/, '')).catch(() => undefined);
                }
            } else {
                await createRecording({
                    ...fields, group_id: groupId, published_by: user.id,
                    ...(moduleId ? { module_id: moduleId, display_order: nextOrder } : {}),
                });
            }
            onSuccess();
        } catch (err) {
            if (uploadedKey) void deleteFile(uploadedKey).catch(() => undefined);
            setError(err instanceof Error ? err.message : `The ${word} could not be saved. Please try again.`);
        } finally {
            setSaving(false);
            setProgress(undefined);
        }
    }

    const sources = [
        { value: 'upload' as const, label: 'Upload video', icon: Upload },
        { value: 'link' as const, label: 'YouTube or Vimeo', icon: LinkIcon },
        ...(isLesson ? [{ value: 'none' as const, label: 'Text only', icon: FileText }] : []),
    ];

    return (
        <Modal
            open={isOpen}
            onClose={() => { if (!saving) onClose(); }}
            title={`${editingRecording ? 'Edit' : 'Add'} ${word}`}
            size="lg"
            footer={<>
                <Button variant="ghost" disabled={saving} onClick={onClose}>Cancel</Button>
                <Button type="submit" form={formId} disabled={saving || !ready}>
                    {saving ? (progress !== undefined && progress < 1 ? 'Uploading…' : 'Saving…') : editingRecording ? 'Save changes' : `Add ${word}`}
                </Button>
            </>}
        >
            <form id={formId} className="space-y-5" onSubmit={event => { event.preventDefault(); void save(); }}>
                {error && <p role="alert" className="text-sm text-danger">{error}</p>}

                <label className="block text-sm text-pb-muted">
                    Title
                    <input className="input mt-1" value={title} onChange={event => setTitle(event.target.value)}
                        required maxLength={200} disabled={saving} placeholder={isLesson ? 'e.g. Ask before you pitch' : 'e.g. Monday call'} />
                </label>

                <fieldset disabled={saving}>
                    <legend className="mb-2 text-sm text-pb-muted">Video</legend>
                    <div className="grid gap-2 sm:grid-cols-3">
                        {sources.map(({ value, label, icon: Icon }) => (
                            <button key={value} type="button" aria-pressed={source === value} onClick={() => setSource(value)}
                                className={`flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 text-sm transition-colors ${
                                    source === value ? 'border-pb-accent bg-pb-accent/15 text-pb-accent-text' : 'border-pb-border text-pb-muted hover:text-pb-text'
                                }`}>
                                <Icon className="h-4 w-4" />{label}
                            </button>
                        ))}
                    </div>

                    {source === 'upload' && (
                        <div className="mt-3 space-y-3">
                            {preview ? <video src={preview} controls className="aspect-video w-full rounded-xl bg-black" aria-label="Preview" />
                                : storedUpload && <LessonVideo platform="upload" videoId={storedUpload.video_id} videoUrl={storedUpload.video_url} title={storedUpload.title} />}
                            <label className="flex cursor-pointer flex-col items-center gap-1 rounded-xl border border-dashed border-pb-border p-5 text-center text-sm text-pb-muted transition-colors focus-within:border-pb-accent hover:border-pb-accent">
                                <Upload className="h-6 w-6" />
                                <span className="break-all text-pb-text">{file ? file.name : storedUpload ? 'Replace the video' : 'Choose a video'}</span>
                                <span className="text-xs">MP4, WebM or MOV, up to 100 MB. For longer videos, use a YouTube or Vimeo link.</span>
                                <input type="file" className="sr-only" accept="video/mp4,video/webm,video/quicktime" aria-label="Video file"
                                    onChange={event => { setFile(event.target.files?.[0] ?? null); setError(''); }} />
                            </label>
                            {progress !== undefined && <ProgressBar value={progress} label="Upload progress" />}
                        </div>
                    )}
                    {source === 'link' && (
                        <div className="mt-3 space-y-3">
                            <input className="input" type="url" aria-label="Video link" value={link} onChange={event => setLink(event.target.value)}
                                placeholder="https://youtube.com/watch?v=… or https://vimeo.com/…" />
                            {link && !parsed && <p className="text-xs text-danger">Paste a YouTube or Vimeo video link.</p>}
                            {parsed && <LessonVideo platform={parsed.platform} videoId={parsed.videoId} videoUrl={link} title="Preview" />}
                        </div>
                    )}
                </fieldset>

                <label className="block text-sm text-pb-muted">
                    Short description (optional)
                    <input className="input mt-1" value={description} onChange={event => setDescription(event.target.value)} maxLength={1000} disabled={saving} />
                </label>

                {isLesson && (
                    <div>
                        <p className="mb-1 text-sm text-pb-muted">Lesson notes and pictures (optional)</p>
                        <Suspense fallback={<Skeleton className="h-[250px] w-full" />}>
                            <RichTextEditor key={`${editingRecording?.id ?? 'new'}-${isOpen}`} value={content} onChange={setContent}
                                placeholder="Write the lesson. Add pictures with the picture button, or paste them in."
                                onImageUpload={async image => (await uploadImage(image)).url} />
                        </Suspense>
                    </div>
                )}
            </form>
        </Modal>
    );
}
