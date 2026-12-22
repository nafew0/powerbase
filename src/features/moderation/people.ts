/** Posts and comments of deleted accounts belong to this account. It has no profile page. */
export const FORMER_MEMBER = 'former_member';
export const isFormerMember = (person?: { username?: string | null } | null) => person?.username === FORMER_MEMBER;
export const isStaffRole = (role?: string | null) => role === 'admin' || role === 'superadmin' || role === 'moderator';
