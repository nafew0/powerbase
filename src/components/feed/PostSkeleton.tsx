import { Card, Skeleton } from '@/ui';

/** The place of a post that is still loading. */
export default function PostSkeleton() {
    return (
        <Card className="space-y-4">
            <div className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 shrink-0" rounded="rounded-full" />
                <div className="flex-1 space-y-2"><Skeleton className="h-4 w-32" /><Skeleton className="h-3 w-24" /></div>
            </div>
            <div className="space-y-2"><Skeleton /><Skeleton className="h-4 w-3/4" /></div>
        </Card>
    );
}
