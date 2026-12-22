import { useRef, useState } from 'react';
import { Camera } from 'lucide-react';
import { uploadAvatar } from '@/services/s3';
import { Avatar, Button } from '@/ui';

const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

/** A round photo with one button. Uploads at once and shows the result. */
export function PhotoPicker({ name, userId, url, change, busy: setFormBusy }: {
    name: string; userId?: string; url: string | null; change: (url: string | null) => void; busy: (busy: boolean) => void;
}) {
    const input = useRef<HTMLInputElement>(null);
    const [uploading, setUploading] = useState(false);
    const [problem, setProblem] = useState('');

    async function take(file?: File) {
        if (!file || !userId) return;
        setProblem('');
        if (!TYPES.includes(file.type)) return setProblem('Choose a JPG, PNG, WebP or GIF picture.');
        if (file.size > 5 * 1024 * 1024) return setProblem('This picture is over 5 MB. Choose a smaller one.');
        setUploading(true);
        setFormBusy(true);
        try { change((await uploadAvatar(file, userId)).url); }
        catch { setProblem('The photo did not upload. Try again, or go on without one.'); }
        finally { setUploading(false); setFormBusy(false); }
    }
    return (
        <div>
            <p id="photo-label">Your photo <span className="text-pb-muted">(optional)</span></p>
            <div className="mt-2 flex items-center gap-4">
                {url || name.trim()
                    ? <Avatar name={name} src={url} size={72} />
                    : <span className="flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-full border-2 border-dashed border-pb-muted/50 text-pb-muted" aria-hidden="true"><Camera className="h-6 w-6" /></span>}
                <div className="flex flex-wrap items-center gap-1">
                    <Button variant="secondary" className="min-h-11" disabled={uploading} aria-describedby="photo-label" onClick={() => input.current?.click()}>
                        {uploading ? 'Uploading…' : url ? 'Change photo' : 'Add a photo'}
                    </Button>
                    {url && !uploading && <Button variant="ghost" className="min-h-11" onClick={() => change(null)}>Remove</Button>}
                </div>
            </div>
            <p className="mt-2 text-xs text-pb-muted">A clear picture of your face helps people recognize you. Up to 5 MB.</p>
            <input ref={input} type="file" accept={TYPES.join(',')} className="hidden" tabIndex={-1} aria-hidden="true"
                onChange={e => { void take(e.target.files?.[0]); e.target.value = ''; }} />
            {problem && <p role="alert" className="mt-2 text-danger">{problem}</p>}
        </div>
    );
}

export default PhotoPicker;
