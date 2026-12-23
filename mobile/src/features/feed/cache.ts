import { tellRefusal } from '@/ui/refused';
import type { InfiniteData } from '@tanstack/react-query';
import { react, type Post, type ReactionType } from '@/api/feed';
import { queryClient } from '@/api/query';
import { withReaction } from './reactions';

export type FeedData = InfiniteData<Post[], Pick<Post, 'id' | 'created_at'> | undefined>;

/** Changes one post everywhere it is on screen. */
export function patchPost(id: string, change: (post: Post) => Post): void {
    queryClient.setQueriesData<FeedData>({ queryKey: ['feed'] }, data => data && { ...data, pages: data.pages.map(page => page.map(post => (post.id === id ? change(post) : post))) });
    queryClient.setQueryData<Post | null>(['post', id], post => (post ? change(post) : post));
}

export function removePost(id: string): void {
    queryClient.setQueriesData<FeedData>({ queryKey: ['feed'] }, data => data && { ...data, pages: data.pages.map(page => page.filter(post => post.id !== id)) });
    queryClient.setQueryData(['post', id], null);
}

/** Shows the reaction at once, and takes it back if the server refuses. */
export async function toggleReaction(post: Post, userId: string, type: ReactionType): Promise<void> {
    const before = { my_reaction: post.my_reaction, reactions: post.reactions };
    patchPost(post.id, old => withReaction(old, type));
    try { await react(userId, 'post', post.id, type); } catch (error) { patchPost(post.id, old => ({ ...old, ...before })); tellRefusal(error); }
}
