import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, MessageCircle, Pin } from 'lucide-react';
import { timeAgo } from '@/lib/timeAgo';
import type { PostWithDetails } from '@/services';
import { Card } from '@/ui';

const SHOWN = 3;
const words = (html: string) => new DOMParser().parseFromString(html.replace(/<\/(p|li|h\d)>|<br\s*\/?>/g, '$& '), 'text/html').body.textContent?.replace(/\s+/g, ' ').trim() ?? '';

/** Pinned and welcome posts, one line each, so the newest posts stay near the top. */
export default function PinnedPosts({ posts }: { posts: PostWithDetails[] }) {
    const [all, setAll] = useState(false);
    if (!posts.length) return null;
    return (
        <Card padded={false} className="overflow-hidden">
            <h2 className="eyebrow flex items-center gap-2 px-4 pb-1 pt-4 sm:px-5"><Pin className="h-3.5 w-3.5" aria-hidden="true" />Pinned</h2>
            <ul className="divide-y divide-pb-border">
                {posts.slice(0, all ? undefined : SHOWN).map(post => {
                    const text = words(post.content);
                    return (
                        <li key={post.id}>
                            <Link to={`/post/${post.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-pb-raised/60 focus-visible:ring-inset focus-visible:ring-offset-0 sm:px-5">
                                <span className="min-w-0 flex-1">
                                    <span className="line-clamp-1 break-words text-sm font-semibold text-pb-text">{post.title || text || 'Photos'}</span>
                                    {post.title && text && <span className="line-clamp-1 break-words text-sm text-pb-muted">{text}</span>}
                                    <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-pb-muted">
                                        {post.league && <span className="font-semibold text-pb-accent-text">{post.league.name}</span>}
                                        {post.is_welcome ? <span>Welcome post</span> : <span>{post.author.display_name}</span>}
                                        <span>{timeAgo(post.created_at)}</span>
                                        {post.comment_count > 0 && <span className="flex items-center gap-1 num"><MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />{post.comment_count}<span className="sr-only">comments</span></span>}
                                    </span>
                                </span>
                                <ChevronRight className="h-4 w-4 shrink-0 text-pb-muted" aria-hidden="true" />
                            </Link>
                        </li>
                    );
                })}
            </ul>
            {posts.length > SHOWN && (
                <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="min-h-11 w-full border-t border-pb-border text-sm font-medium text-pb-accent-text hover:bg-pb-raised/60">{all ? 'Show fewer' : `Show all ${posts.length}`}</button>
            )}
        </Card>
    );
}
