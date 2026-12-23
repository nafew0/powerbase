import { useState } from 'react';
import { useInView } from 'react-intersection-observer';
import { FileText, ImageOff, Play } from 'lucide-react';
import Lightbox from '@/components/common/Lightbox';
import { useAssetUrl } from '@/hooks/useAssetUrl';
import type { Asset } from '@/services/asset';

const SHOWN = 5;

/** The photos of a post. They load when the post comes near the screen. */
export default function MediaGallery({ assets }: { assets: Asset[] }) {
    const [open, setOpen] = useState<number | null>(null);
    const { ref, inView } = useInView({ rootMargin: '600px', triggerOnce: true, skip: !assets.length });
    if (!assets.length) return null;
    const shown = assets.slice(0, SHOWN);
    const one = shown.length === 1;

    return (
        <div ref={ref} className={`grid gap-1 overflow-hidden rounded-xl border border-pb-border ${one ? '' : 'grid-cols-6'}`}>
            {shown.map((asset, index) => (
                <button key={asset.id} type="button" onClick={() => setOpen(index)}
                    aria-label={`Open ${asset.asset_type === 'video' ? 'video' : 'photo'} ${index + 1} of ${assets.length}${index === SHOWN - 1 && assets.length > SHOWN ? `, +${assets.length - SHOWN} more` : ''}`}
                    className={`group relative block overflow-hidden bg-pb-raised focus-visible:ring-inset focus-visible:ring-offset-0 ${tile(shown.length, index)}`}>
                    <Preview asset={asset} ready={inView} whole={one} />
                    {index === SHOWN - 1 && assets.length > SHOWN && (
                        <span className="absolute inset-0 flex items-center justify-center bg-honest-void-deep/70 text-xl font-semibold text-honest-starlight num" aria-hidden="true">+{assets.length - SHOWN}</span>
                    )}
                </button>
            ))}
            {open !== null && (
                <Lightbox index={open} count={assets.length} onIndex={setOpen} onClose={() => setOpen(null)}>
                    <Whole key={assets[open].id} asset={assets[open]} label={`Photo ${open + 1} of ${assets.length}`} />
                </Lightbox>
            )}
        </div>
    );
}

/** One photo keeps its shape. Two and four are squares, three and five have larger ones on top. */
function tile(count: number, index: number) {
    if (count === 1) return 'max-h-[32rem] min-h-40';
    if (count === 3 && index === 0) return 'col-span-6 aspect-[2/1]';
    return count === 5 && index > 1 ? 'col-span-2 aspect-square' : 'col-span-3 aspect-square';
}

function Preview({ asset, ready, whole }: { asset: Asset; ready: boolean; whole: boolean }) {
    const { url, error } = useAssetUrl(asset.file_url, { keep: true, ready });
    if (error) return <span className="flex h-full min-h-40 w-full flex-col items-center justify-center gap-2 text-xs text-pb-muted"><ImageOff className="h-6 w-6" aria-hidden="true" />This did not load</span>;
    if (!url) return <span className="skeleton block h-full min-h-40 w-full rounded-none" />;
    if (asset.asset_type === 'image') return <img src={url} alt="" loading="lazy" decoding="async" className={`w-full object-cover transition-opacity duration-200 group-hover:opacity-90 ${whole ? 'max-h-[32rem]' : 'h-full'}`} />;
    if (asset.asset_type === 'video') return <>
        <video src={url} className="h-full w-full object-cover opacity-70" muted preload="metadata" />
        <span className="absolute inset-0 flex items-center justify-center"><span className="flex h-14 w-14 items-center justify-center rounded-full bg-honest-void-deep/70 text-honest-starlight"><Play className="ml-1 h-6 w-6" fill="currentColor" aria-hidden="true" /></span></span>
    </>;
    return <span className="flex h-full min-h-40 w-full flex-col items-center justify-center gap-2 px-3 text-xs text-pb-muted"><FileText className="h-6 w-6" aria-hidden="true" /><span className="max-w-full truncate">{asset.filename}</span></span>;
}

function Whole({ asset, label }: { asset: Asset; label: string }) {
    const { url, error } = useAssetUrl(asset.file_url, { keep: true });
    if (error) return <p className="text-sm text-honest-silver">This did not load.</p>;
    if (!url) return <span className="skeleton h-64 w-64 rounded-xl" role="status" aria-label="Loading" />;
    return asset.asset_type === 'video'
        ? <video src={url} controls autoPlay className="max-h-[85dvh] max-w-full rounded-xl" />
        : <img src={url} alt={label} className="max-h-[85dvh] max-w-full rounded-xl object-contain" />;
}
