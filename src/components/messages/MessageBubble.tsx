import { useState } from 'react';
import { format } from 'date-fns';
import { FileText, ImageOff } from 'lucide-react';
import Lightbox from '@/components/common/Lightbox';
import MoreMenu from '@/features/moderation/MoreMenu';
import { useSafety } from '@/features/moderation/useSafety';
import { useAssetUrl } from '@/hooks/useAssetUrl';
import { linkify } from '@/lib/linkify';
import { getRtlClass } from '@/lib/rtl';
import { PHOTO_ONLY, type MessageWithSender } from '@/services/message';
import type { Asset } from '@/types/database';

/** Photos have a fixed size here, so a chat does not move while they load. */
function MessageAttachment({ asset, single, onOpen }: { asset: Asset; single: boolean; onOpen: (url: string) => void }) {
    const { url, error, isLoading } = useAssetUrl(asset.file_url, { keep: true });
    const size = single ? 'h-56 w-full' : 'aspect-square w-full';
    if (isLoading) return <span className={`skeleton block rounded-xl ${size}`} role="status" aria-label="Loading photo" />;
    if (error || !url) return <p className={`flex flex-col items-center justify-center gap-2 rounded-xl border border-pb-border text-xs text-pb-muted ${size}`}><ImageOff className="h-5 w-5" aria-hidden="true" />This did not load</p>;
    if (asset.asset_type === 'image') {
        return (
            <button type="button" onClick={() => onOpen(url)} className={`block overflow-hidden rounded-xl transition-opacity hover:opacity-90 ${size}`}>
                <img src={url} alt={asset.filename || 'Photo'} className="h-full w-full object-cover" />
            </button>
        );
    }
    return (
        <a href={url} download={asset.filename || undefined} className="col-span-full flex min-h-11 items-center gap-2 rounded-xl border border-pb-border px-3 text-pb-text hover:bg-pb-raised">
            <FileText className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="truncate text-xs">{asset.filename ?? 'File'}</span>
        </a>
    );
}

/** Report one message. Blocking the member is in the menu at the top of the chat. */
function MessageMenu({ message }: { message: MessageWithSender }) {
    const { items, dialogs } = useSafety({ kind: 'message', id: message.id, author: message.sender });
    return <>
        <MoreMenu small items={items.filter(item => item.label === 'Report message')} label="Message menu"
            className="-my-1 self-center transition-opacity focus-within:opacity-100 group-hover:opacity-100 [@media(hover:hover)]:opacity-0" />
        {dialogs}
    </>;
}

interface MessageBubbleProps {
    message: MessageWithSender & { pending?: boolean };
    isSent: boolean;
    /** The first and the last of messages that stand together. */
    first?: boolean;
    last?: boolean;
    /** Sending, Sent or Read, under my newest message. */
    status?: string;
}

export default function MessageBubble({ message, isSent, first = true, last = true, status }: MessageBubbleProps) {
    const [open, setOpen] = useState<string | null>(null);
    const assets = message.assets ?? [];
    const text = message.content === PHOTO_ONLY && assets.length ? '' : message.content;

    return (
        <div className={`group flex ${isSent ? 'justify-end' : 'justify-start'} ${first ? 'mt-4' : 'mt-1'}`}>
            <div className={`flex min-w-0 max-w-[82%] flex-col gap-1 sm:max-w-[70%] ${isSent ? 'items-end' : 'items-start'}`}>
                <span className="sr-only">{isSent ? 'You' : message.sender?.display_name}:</span>
                {assets.length > 0 && (
                    <div className={`grid w-64 max-w-full gap-1 ${assets.length > 1 ? 'grid-cols-2' : ''} ${message.pending ? 'opacity-70' : ''}`}>
                        {assets.map(asset => <MessageAttachment key={asset.id} asset={asset} single={assets.length === 1} onOpen={setOpen} />)}
                    </div>
                )}
                {text && (
                    <div className={`max-w-full rounded-2xl border px-3.5 py-2 text-pb-text ${isSent
                        ? `border-pb-accent/40 bg-pb-accent/15 ${last ? 'rounded-br-md' : ''}`
                        : `border-pb-border bg-pb-surface ${last ? 'rounded-bl-md' : ''}`} ${message.pending ? 'opacity-70' : ''}`}>
                        <p className={`whitespace-pre-wrap text-sm [overflow-wrap:anywhere] ${getRtlClass(text)}`}>{linkify(text)}</p>
                    </div>
                )}
                {(last || status) && (
                    <p className="px-1 text-xs text-pb-muted">
                        <time dateTime={message.created_at ?? undefined}>{format(new Date(message.created_at ?? Date.now()), 'h:mm a')}</time>
                        {status && <span aria-live="polite"> · {status}</span>}
                    </p>
                )}
            </div>
            {!isSent && message.sender && <MessageMenu message={message} />}
            {open && <Lightbox onClose={() => setOpen(null)}><img src={open} alt="Full size" className="max-h-[85dvh] max-w-full rounded-xl object-contain" /></Lightbox>}
        </div>
    );
}
