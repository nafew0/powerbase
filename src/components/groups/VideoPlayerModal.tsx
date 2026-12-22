import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import LessonVideo from './learn/LessonVideo';

interface VideoPlayerModalProps {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    videoPlatform: string | null;
    videoId: string | null;
    videoUrl: string | null;
}

export default function VideoPlayerModal({
    isOpen,
    onClose,
    title,
    videoPlatform,
    videoId,
    videoUrl,
}: VideoPlayerModalProps) {
    // Handle escape key
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                onClose();
            }
        };

        if (isOpen) {
            document.addEventListener('keydown', handleKeyDown);
            document.body.style.overflow = 'hidden';
        }

        return () => {
            document.removeEventListener('keydown', handleKeyDown);
            document.body.style.overflow = '';
        };
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    return createPortal(
        <div
            className="fixed inset-0 bg-black/90 flex items-center justify-center z-50"
            onClick={onClose}
        >
            {/* Close button */}
            <button
                onClick={onClose}
                className="absolute top-4 right-4 p-2 bg-white/10 hover:bg-white/20 rounded-full transition-colors z-10"
                aria-label="Close video"
            >
                <X className="w-6 h-6 text-white" />
            </button>

            {/* Title */}
            <div className="absolute top-4 left-4 right-16">
                <h3 className="text-white text-lg font-medium truncate">{title}</h3>
            </div>

            {/* Video container */}
            <div
                className="w-full max-w-5xl mx-4"
                onClick={(e) => e.stopPropagation()}
            >
                <LessonVideo platform={videoPlatform} videoId={videoId} videoUrl={videoUrl} title={title} autoPlay />
            </div>
        </div>,
        document.body
    );
}
