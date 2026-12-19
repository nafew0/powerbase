/** Loading placeholder: a void block with a slow gold sheen. */
export function Skeleton({ className = 'h-4 w-full', rounded = 'rounded-lg' }: { className?: string; rounded?: string }) {
    return <span className={`skeleton block ${rounded} ${className}`} aria-hidden="true" />;
}

export default Skeleton;
