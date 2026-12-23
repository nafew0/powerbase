import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

// http(s) and www addresses, and @names. Everything else stays text.
const TOKEN = /(https?:\/\/[^\s<>"']+|www\.[^\s<>"']+|@\w+)/gi;
// A full stop or bracket after an address belongs to the sentence.
const AFTER = /[.,;:!?)\]}…]+$/;

/** Plain text with links that open in a new tab. With `mentions`, @name leads to the profile. */
export function linkify(text: string, { mentions = false } = {}): ReactNode[] {
    return text.split(TOKEN).map((part, index) => {
        if (index % 2 === 0) return part;
        if (part[0] === '@') return mentions ? <Link key={index} to={`/profile/${part.slice(1)}`} className="mention-link">{part}</Link> : part;
        const rest = part.match(AFTER)?.[0] ?? '';
        const address = part.slice(0, part.length - rest.length);
        return (
            <span key={index}>
                <a href={/^www/i.test(address) ? `https://${address}` : address} target="_blank" rel="noopener noreferrer nofollow" className="text-pb-accent-text underline underline-offset-2">{address}</a>{rest}
            </span>
        );
    });
}
