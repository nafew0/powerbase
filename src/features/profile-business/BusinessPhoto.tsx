import { ImageOff } from 'lucide-react';
import { useAssetUrl } from '@/hooks/useAssetUrl';
import { Skeleton } from '@/ui';

/** A private photo, fetched with the viewer's own login (GET /api/upload/content). */
export default function BusinessPhoto({ marker, alt, className = '' }: { marker: string; alt: string; className?: string }) {
    const { url, error } = useAssetUrl(marker);
    if (error) return <span className={`flex items-center justify-center bg-pb-raised text-pb-muted ${className}`} role="img" aria-label="This photo could not be loaded"><ImageOff className="h-6 w-6" /></span>;
    return url ? <img src={url} alt={alt} className={className} /> : <Skeleton className={className} rounded="" />;
}
