import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { getVideoStreamUrl } from '@/services/s3';
import { embedUrl } from './videoSource';

interface LessonVideoProps {
    platform: string | null;
    videoId: string | null;
    videoUrl: string | null;
    title: string;
    autoPlay?: boolean;
}

/** Plays a lesson's video: a YouTube or Vimeo embed, or an uploaded file through a signed link. */
export default function LessonVideo({ platform, videoId, videoUrl, title, autoPlay = false }: LessonVideoProps) {
    const [source, setSource] = useState<string>();
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const uploaded = platform === 'upload' ? videoUrl : null;

    useEffect(() => {
        if (!uploaded) return;
        let active = true;
        setSource(undefined);
        setFailed(false);
        getVideoStreamUrl(uploaded)
            .then(url => { if (active) setSource(url); })
            .catch(() => { if (active) setFailed(true); });
        return () => { active = false; };
    }, [uploaded, attempt]);

    const embed = embedUrl(platform, videoId, autoPlay);
    return (
        <div className="relative aspect-video max-h-[70vh] w-full overflow-hidden rounded-xl bg-black">
            {embed ? (
                <iframe
                    src={embed}
                    className="absolute inset-0 h-full w-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    title={title}
                />
            ) : failed ? (
                <div className="flex h-full flex-col items-center justify-center gap-3 text-sm text-honest-silver">
                    <p>This video could not be played.</p>
                    <button type="button" className="btn-secondary" onClick={() => setAttempt(n => n + 1)}>Try again</button>
                </div>
            ) : source ? (
                <video
                    src={source}
                    className="absolute inset-0 h-full w-full"
                    controls
                    controlsList="nodownload"
                    playsInline
                    preload="metadata"
                    autoPlay={autoPlay}
                    aria-label={title}
                    onError={() => setFailed(true)}
                />
            ) : (
                <div className="flex h-full items-center justify-center">
                    <Loader2 className="h-8 w-8 animate-spin text-pb-accent-text" role="status" aria-label="Loading video" />
                </div>
            )}
        </div>
    );
}
