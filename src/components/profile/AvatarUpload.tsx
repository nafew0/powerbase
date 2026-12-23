import { useEffect, useRef, useState } from 'react';
import { Camera } from 'lucide-react';
import { uploadAvatar } from '@/services/s3';
import { Avatar, Button } from '@/ui';

interface AvatarUploadProps {
    currentUrl?: string | null;
    displayName?: string;
    userId: string;
    onUpload: (url: string) => void | Promise<void>;
    size?: 'sm' | 'md' | 'lg' | 'xl';
}

const SIZES = { sm: 48, md: 64, lg: 96, xl: 112 };

/** Your photo, with a button to change it. */
export default function AvatarUpload({ currentUrl, displayName, userId, onUpload, size = 'lg' }: AvatarUploadProps) {
    const [isUploading, setIsUploading] = useState(false);
    const [error, setError] = useState('');
    const [preview, setPreview] = useState<string | null>(null);
    const input = useRef<HTMLInputElement>(null);
    useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

    const take = async (file?: File) => {
        if (!file) return;
        if (!file.type.startsWith('image/')) return setError('Choose a photo: JPG, PNG, GIF or WebP.');
        if (file.size > 5 * 1024 * 1024) return setError('This photo is larger than 5 MB. Choose a smaller one.');
        setError('');
        setIsUploading(true);
        setPreview(URL.createObjectURL(file));
        try { await onUpload((await uploadAvatar(file, userId)).url); } catch (e) {
            setError(e instanceof Error ? e.message : 'The photo was not saved. Please try again.');
            setPreview(null);
        } finally { setIsUploading(false); }
    };

    return (
        <div className="flex items-center gap-4">
            {/* For the mouse. The button beside it says the same in words. */}
            <button type="button" onClick={() => input.current?.click()} disabled={isUploading} aria-hidden="true" tabIndex={-1} className="group relative shrink-0 rounded-full">
                <Avatar name={displayName || '?'} src={preview ?? currentUrl} size={SIZES[size]} className={isUploading ? 'opacity-60' : ''} />
                <span className="absolute inset-0 flex items-center justify-center rounded-full bg-honest-void-deep/60 text-honest-starlight opacity-0 transition-opacity group-hover:opacity-100"><Camera className="h-6 w-6" aria-hidden="true" /></span>
            </button>
            <input ref={input} type="file" accept="image/jpeg,image/png,image/gif,image/webp" className="hidden" aria-label="Your photo" onChange={event => { void take(event.target.files?.[0]); event.target.value = ''; }} />
            <div className="min-w-0 space-y-1">
                <Button variant="secondary" size="sm" className="min-h-11" disabled={isUploading} onClick={() => input.current?.click()}>{isUploading ? 'Saving…' : currentUrl ? 'Change photo' : 'Add a photo'}</Button>
                {error ? <p role="alert" className="text-sm text-danger">{error}</p> : <p className="text-xs text-pb-muted">JPG, PNG, GIF or WebP, up to 5 MB.</p>}
            </div>
        </div>
    );
}
