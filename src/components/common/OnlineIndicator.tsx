interface OnlineIndicatorProps {
    isOnline: boolean;
    size?: 'sm' | 'md' | 'lg';
    showLabel?: boolean;
}

const sizeClasses = {
    sm: 'w-2 h-2',
    md: 'w-2.5 h-2.5',
    lg: 'w-3 h-3',
};

export default function OnlineIndicator({
    isOnline,
    size = 'sm',
    showLabel = false,
}: OnlineIndicatorProps) {
    return (
        <div className="flex items-center gap-1.5">
            <div
                className={`
          ${sizeClasses[size]} rounded-full
          ${isOnline ? 'bg-success' : 'bg-pb-raised'}
        `}
            />
            {showLabel && (
                <span className={`text-xs ${isOnline ? 'text-success' : 'text-pb-muted'}`}>
                    {isOnline ? 'Online' : 'Offline'}
                </span>
            )}
        </div>
    );
}
