import type { HTMLAttributes } from 'react';

/**
 * A piece of night sky for the game screens (docs/DESIGN.md §7.6): the points hero and
 * the podium. It stays Night on the Day theme too, so big gold numbers keep their
 * contrast. Everything inside uses the Night values of the `pb-*` tokens.
 */
export function NightPanel({ className = '', children, ...props }: HTMLAttributes<HTMLElement>) {
    return (
        <section className={`dark pb-sky relative overflow-hidden rounded-3xl border border-honest-void-3 text-pb-text ${className}`} {...props}>
            <span className="pb-stars pointer-events-none absolute inset-0" aria-hidden="true" />
            <div className="relative">{children}</div>
        </section>
    );
}

export default NightPanel;
