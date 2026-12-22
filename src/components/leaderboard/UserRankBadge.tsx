interface UserRankBadgeProps {
    rank: number;
    size?: 'sm' | 'md' | 'lg';
}

export default function UserRankBadge({ rank, size = 'md' }: UserRankBadgeProps) {
    const sizeClasses = {
        sm: 'w-6 h-6 text-xs',
        md: 'w-8 h-8 text-sm',
        lg: 'w-12 h-12 text-base',
    };

    // The ring follows the weekly badges: gold for first, silver for two to five.
    const ring = rank === 1 ? 'border-honest-gold' : rank <= 5 ? 'border-honest-silver' : 'border-pb-border';
    return (
        <span className={`inline-flex shrink-0 items-center justify-center rounded-full border-2 bg-pb-raised font-semibold text-pb-text num ${ring} ${sizeClasses[size]}`} title={`Place ${rank}`}>
            #{rank}
        </span>
    );
}
