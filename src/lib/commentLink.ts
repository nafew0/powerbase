/** A post or lesson, opened at one comment. CommentSection reads it. */
export const commentLink = (page: string, commentId: string) => `${page}${page.includes('?') ? '&' : '?'}comment=${commentId}`;
