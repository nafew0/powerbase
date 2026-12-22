import { useState, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, Star } from 'lucide-react';
import { PB_FEATURES } from '@/config/features';
import { Badge, askFirst } from '@/ui';
import { removeContact, saveContact, type Listing } from './business';

type Marked = Pick<Listing, 'badges' | 'verified' | 'invited' | 'invited_by'>;
export const invitedText = (member: Pick<Listing, 'invited_by'>) => member.invited_by ? `Invited by ${member.invited_by}` : 'Invited member';

/** Badge holder, verified and invited, in the directory's order (docs/DESIGN.md §2.3). */
export function MarkIcons({ member, size = 20 }: { member: Marked; size?: number }) {
    if (!member.badges.length && !member.verified && !member.invited) return null;
    return (
        <span className="inline-flex shrink-0 items-center gap-1">
            {member.badges.length > 0 && <Badge kind="holder" size={size} title={member.badges.map(b => `${b.trade} badge holder, ${b.league}`).join('; ')} />}
            {member.verified && <Badge kind="verified" size={size} />}
            {member.invited && <Badge kind="invited" size={size} title={invitedText(member)} />}
        </span>
    );
}

/** Saves a member, or removes them after asking, because their note goes too. */
export function SaveStar({ userId, name, saved, onChange, withLabel = false }: {
    userId: string; name: string; saved: boolean; onChange: (saved: boolean) => void; withLabel?: boolean;
}) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    async function toggle(event: MouseEvent) {
        event.preventDefault();
        if (saved && !await askFirst({ title: `Remove ${name} from your contacts?`, text: 'Your note about them is deleted too.', action: 'Remove', danger: true })) return;
        setBusy(true); setError('');
        try {
            await (saved ? removeContact(userId) : saveContact(userId));
            onChange(!saved);
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setBusy(false);
        }
    }
    return (
        <>
            <button type="button" onClick={toggle} disabled={busy} aria-pressed={saved}
                aria-label={withLabel ? undefined : saved ? `${name} is saved. Remove` : `Save ${name}`} title={saved ? 'Saved' : 'Save'}
                className={`btn-secondary min-h-11 ${withLabel ? '' : 'w-11 shrink-0 px-0'}`}>
                <Star className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} />
                {withLabel && <span>{saved ? 'Saved' : 'Save'}</span>}
            </button>
            {error && <span role="alert" className="basis-full text-xs text-danger">{error}</span>}
        </>
    );
}

export function MessageButton({ userId, name, variant = 'primary', className = '' }: { userId: string; name: string; variant?: 'primary' | 'secondary'; className?: string }) {
    if (!PB_FEATURES.messages) return null;
    return (
        <Link to={`/messages/${userId}`} aria-label={`Message ${name}`} className={`${variant === 'primary' ? 'btn-primary' : 'btn-secondary'} min-h-11 ${className}`}>
            <MessageSquare className="h-4 w-4" /><span>Message</span>
        </Link>
    );
}
