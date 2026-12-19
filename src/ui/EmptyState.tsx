import type { ReactNode } from 'react';
import { LogoMark } from './Logo';

interface EmptyStateProps {
    title: string;
    action?: ReactNode;
    icon?: ReactNode;
    className?: string;
}

/** One line of copy and one action, over a small nebula glow (docs/DESIGN.md §6). */
export function EmptyState({ title, action, icon, className = '' }: EmptyStateProps) {
    return (
        <div className={`flex flex-col items-center px-6 py-12 text-center ${className}`}>
            <div className="relative mb-5 flex h-20 w-20 items-center justify-center">
                <span className="absolute inset-0 rounded-full bg-honest-nebula-glow/25 blur-xl" />
                <span className="relative">{icon ?? <LogoMark size={56} />}</span>
            </div>
            <p className="max-w-xs text-pb-muted">{title}</p>
            {action && <div className="mt-5">{action}</div>}
        </div>
    );
}

export default EmptyState;
