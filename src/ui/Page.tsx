import type { ReactNode } from 'react';
import { useMediaQuery, WIDE } from '@/hooks/useMediaQuery';

/**
 * The one page width (docs/DESIGN.md §5). Every screen of the member app, the top
 * bar and the admin area stand in this frame, so their edges line up. It fills
 * the space beside the menu and grows with the screen. Never set a page width
 * anywhere else: a screen with little to show gets a rail, not a narrow column.
 */
export const PAGE_FRAME = 'mx-auto w-full max-w-page px-4 sm:px-6 lg:px-8';

/** Main column and right rail, 1280 px and up. Below that they stand under each other. */
export const RAIL_GRID = 'grid grid-cols-1 gap-6 xl:grid-cols-rail';

interface PageProps {
    children: ReactNode;
    /** Extra cards beside the page. Smaller screens leave them out, with their requests. */
    rail?: ReactNode;
    railLabel?: string;
    className?: string;
}

export function Page({ children, rail, railLabel, className = '' }: PageProps) {
    return (
        <div className={`${PAGE_FRAME} py-6 lg:py-8 ${rail ? '' : className}`}>
            {!rail ? children : (
                <div className={RAIL_GRID}>
                    <div className={`min-w-0 ${className}`}>{children}</div>
                    <Rail label={railLabel}>{rail}</Rail>
                </div>
            )}
        </div>
    );
}

function Rail({ label, children }: { label?: string; children: ReactNode }) {
    const isWide = useMediaQuery(WIDE);
    if (!isWide) return null;
    return (
        <aside aria-label={label} className="sticky top-24 max-h-[calc(100vh-7rem)] space-y-4 self-start overflow-y-auto scrollbar-hide">
            {children}
        </aside>
    );
}

interface PageHeadProps {
    title: ReactNode;
    text?: ReactNode;
    eyebrow?: ReactNode;
    /** Buttons and filters at the right edge. */
    children?: ReactNode;
}

/** The title row of a page, the same on every screen. */
export function PageHead({ title, text, eyebrow, children }: PageHeadProps) {
    return (
        <header className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
            <div className="min-w-0">
                {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
                <h1 className="break-words text-2xl text-pb-text">{title}</h1>
                {text && <p className="mt-1 text-sm text-pb-muted">{text}</p>}
            </div>
            {children && <div className="flex flex-wrap items-center gap-3">{children}</div>}
        </header>
    );
}
