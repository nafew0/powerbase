import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import { Avatar, Card } from '@/ui';
import type { Listing } from '../profile-business/business';
import { MarkIcons, MessageButton, SaveStar } from '../profile-business/marks';

/** One member in the directory or the saved contacts. No buttons on your own card. */
export default function ListingCard({ member, own = false, saved, onSavedChange, children }: {
    member: Listing; own?: boolean; saved: boolean; onSavedChange: (saved: boolean) => void; children?: ReactNode;
}) {
    return (
        <Card className="flex h-full min-w-0 flex-col gap-4">
            <div className="flex min-w-0 gap-3">
                <Avatar name={member.display_name} src={member.avatar_url} size={52} />
                <div className="min-w-0 flex-1">
                    <div className="flex items-start gap-2">
                        <h2 className="min-w-0 break-words font-sans text-base font-semibold text-pb-text">
                            <Link to={`/profile/${member.username}`} className="hover:text-pb-accent-text">{member.display_name}</Link>
                        </h2>
                        <MarkIcons member={member} size={22} />
                    </div>
                    {member.trade && <p className="text-sm text-pb-accent-text">{member.trade}</p>}
                    {member.area && <p className="mt-0.5 flex items-center gap-1 text-xs text-pb-muted"><MapPin className="h-3.5 w-3.5 shrink-0" />{member.area}</p>}
                </div>
            </div>
            {member.headline && <p className="line-clamp-3 break-words text-sm text-pb-text">{member.headline}</p>}
            {member.badges.length > 0 && (
                <p className="text-xs text-pb-muted">{member.badges.map(b => `${b.trade} badge holder, ${b.league}`).join(' · ')}</p>
            )}
            {children}
            <div className="mt-auto flex flex-wrap items-center gap-2">
                {own ? <Link to={`/profile/${member.username}`} className="btn-secondary min-h-11 flex-1">Your listing</Link> : (
                    <>
                        <MessageButton userId={member.user_id} name={member.display_name} variant="secondary" className="flex-1" />
                        <SaveStar userId={member.user_id} name={member.display_name} saved={saved} onChange={onSavedChange} />
                    </>
                )}
            </div>
        </Card>
    );
}
