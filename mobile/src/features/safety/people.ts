/** Posts and comments of deleted accounts belong to this account. It has no profile. */
export const FORMER_MEMBER = 'former_member';
const STAFF = ['admin', 'superadmin', 'moderator'];
export const isStaff = (role?: string | null) => STAFF.includes(role ?? '');

/** Staff look after the place, so a block never comes between them and a member. */
export const canBlock = (author: { username: string; role?: string | null }, myRole?: string | null) => author.username !== FORMER_MEMBER && !isStaff(author.role) && !isStaff(myRole);
