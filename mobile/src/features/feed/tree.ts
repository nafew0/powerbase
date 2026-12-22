export interface CommentRow { id: string; parent_comment_id: string | null; created_at: string }
export interface Threaded<T> { comment: T; reply: boolean }

/** Oldest first, with every reply under its first comment, one level deep. */
export function thread<T extends CommentRow>(rows: T[]): Threaded<T>[] {
    const byId = new Map(rows.map(row => [row.id, row]));
    const rootOf = (row: T): string => {
        const seen = new Set<string>();
        let at = row;
        while (at.parent_comment_id && byId.has(at.parent_comment_id) && !seen.has(at.id)) { seen.add(at.id); at = byId.get(at.parent_comment_id)!; }
        return at.id;
    };
    const sorted = [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at));
    const replies = new Map<string, T[]>();
    const roots: T[] = [];
    for (const row of sorted) {
        const root = rootOf(row);
        if (root === row.id) roots.push(row);
        else replies.set(root, [...(replies.get(root) ?? []), row]);
    }
    return roots.flatMap(root => [{ comment: root, reply: false }, ...(replies.get(root.id) ?? []).map(comment => ({ comment, reply: true }))]);
}
