import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { isFormerMember } from './api';

/** Links to a member's profile. A former member has none, so there it is plain text. */
export default function MemberLink({ person, className, children }: { person: { username: string }; className?: string; children: ReactNode }) {
    return isFormerMember(person) ? <span className={className}>{children}</span> : <Link to={`/profile/${person.username}`} className={className}>{children}</Link>;
}
