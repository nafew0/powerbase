import { MemberAvatar } from '../../components/common/MemberAvatar';
import { useEffect, useState, useCallback } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Eye, Search, Trash2 } from 'lucide-react';
import { Tabs, askFirst, tell } from '../../ui';
import {
    getPostsForModeration,
    getCommentsForModeration,
    deletePostAsAdmin,
    deleteCommentAsAdmin,
} from '../../services';

type ContentType = 'posts' | 'comments';

interface PostItem {
    id: string;
    title: string | null;
    content: string;
    created_at: string;
    author: {
        id: string;
        username: string;
        display_name: string;
        avatar_url: string | null;
    };
    category: {
        id: string;
        name: string;
        color: string | null;
    } | null;
}

interface CommentItem {
    id: string;
    content: string;
    created_at: string;
    author: {
        id: string;
        username: string;
        display_name: string;
        avatar_url: string | null;
    };
    post: {
        id: string;
        title: string | null;
    };
}

export default function AdminContent() {
    const [contentType, setContentType] = useState<ContentType>('posts');
    const [posts, setPosts] = useState<PostItem[]>([]);
    const [comments, setComments] = useState<CommentItem[]>([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const [deleting, setDeleting] = useState<string | null>(null);
    const pageSize = 15;

    const loadContent = useCallback(async () => {
        setLoading(true);
        try {
            if (contentType === 'posts') {
                const { posts: data, total: count } = await getPostsForModeration({
                    page,
                    pageSize,
                    search,
                });
                setPosts(data as PostItem[]);
                setTotal(count);
            } else {
                const { comments: data, total: count } = await getCommentsForModeration({
                    page,
                    pageSize,
                    search,
                });
                setComments(data as CommentItem[]);
                setTotal(count);
            }
        } catch (err) {
            console.error('Failed to load content:', err);
        } finally {
            setLoading(false);
        }
    }, [contentType, page, search]);

    useEffect(() => {
        loadContent();
    }, [loadContent]);

    const handleDeletePost = async (postId: string) => {
        if (!await askFirst({ title: 'Delete this post?', text: 'Its comments go too, and its points are taken back. This cannot be undone.', action: 'Delete', danger: true })) {
            return;
        }
        setDeleting(postId);
        try {
            await deletePostAsAdmin(postId);
            loadContent();
        } catch (err) {
            console.error('Failed to delete post:', err);
            tell('The post was not deleted. Please try again.', { bad: true });
        } finally {
            setDeleting(null);
        }
    };

    const handleDeleteComment = async (commentId: string) => {
        if (!await askFirst({ title: 'Delete this comment?', text: 'Its points are taken back. This cannot be undone.', action: 'Delete', danger: true })) {
            return;
        }
        setDeleting(commentId);
        try {
            await deleteCommentAsAdmin(commentId);
            loadContent();
        } catch (err) {
            console.error('Failed to delete comment:', err);
            tell('The comment was not deleted. Please try again.', { bad: true });
        } finally {
            setDeleting(null);
        }
    };

    const truncateHtml = (html: string, maxLength: number = 200) => {
        const text = html.replace(/<[^>]*>/g, '');
        return text.length > maxLength ? text.slice(0, maxLength) + '...' : text;
    };

    const totalPages = Math.ceil(total / pageSize);

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h1 className="text-2xl text-pb-text">Posts and comments</h1>
                <p className="mt-1 text-sm text-pb-muted">Find a post or a comment and delete it. Deleting takes its points back.</p>
            </div>

            {/* Tabs and Search */}
            <div className="flex flex-col sm:flex-row gap-4">
                <div><Tabs value={contentType} onChange={next => { setContentType(next); setPage(1); }} tabs={[{ value: 'posts', label: 'Posts' }, { value: 'comments', label: 'Comments' }]} /></div>
                <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-pb-muted" aria-hidden="true" />
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => {
                            setSearch(e.target.value);
                            setPage(1);
                        }}
                        aria-label={`Search ${contentType}`}
                        placeholder={`Search ${contentType}`}
                        className="input min-h-11 pl-10"
                    />
                </div>
            </div>

            {/* Content Table */}
            <div className="card overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-pb-raised/50 border-b border-pb-border">
                            <tr>
                                <th className="px-4 sm:px-6 py-3 text-left text-xs font-semibold text-pb-muted">
                                    {contentType === 'posts' ? 'Post' : 'Comment'}
                                </th>
                                <th className="hidden px-6 py-3 text-left text-xs font-semibold text-pb-muted md:table-cell">
                                    Author
                                </th>
                                <th className="hidden px-6 py-3 text-left text-xs font-semibold text-pb-muted md:table-cell">
                                    {contentType === 'posts' ? 'Category' : 'On post'}
                                </th>
                                <th className="hidden px-6 py-3 text-left text-xs font-semibold text-pb-muted md:table-cell">
                                    Date
                                </th>
                                <th className="px-6 py-3 text-right text-xs font-semibold text-pb-muted">
                                    <span className="sr-only">Actions</span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-pb-border">
                            {loading ? (
                                <tr>
                                    <td colSpan={5} className="px-6 py-8 text-center text-pb-muted">
                                        Loading…
                                    </td>
                                </tr>
                            ) : contentType === 'posts' && posts.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-6 py-8 text-center text-pb-muted">
                                        No posts found
                                    </td>
                                </tr>
                            ) : contentType === 'comments' && comments.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-6 py-8 text-center text-pb-muted">
                                        No comments found
                                    </td>
                                </tr>
                            ) : contentType === 'posts' ? (
                                posts.map((post) => (
                                    <tr key={post.id} className="hover:bg-pb-raised/50">
                                        <td className="max-w-[11.5rem] px-4 py-3 sm:max-w-md sm:px-6">
                                            <p className="font-medium text-pb-text truncate">
                                                {post.title || 'No title'}
                                            </p>
                                            <p className="text-sm text-pb-muted mt-1 line-clamp-2">
                                                {truncateHtml(post.content)}
                                            </p>
                                            <p className="mt-1 text-xs text-pb-muted md:hidden">{post.author.display_name}, {new Date(post.created_at).toLocaleDateString()}</p>
                                        </td>
                                        <td className="hidden px-6 py-3 md:table-cell">
                                            <div className="flex items-center gap-2">
                                                <MemberAvatar src={post.author.avatar_url} name={post.author.display_name} className="w-8 h-8" />
                                                <div>
                                                    <p className="text-sm font-medium text-pb-text">{post.author.display_name}</p>
                                                    <p className="text-xs text-pb-muted">@{post.author.username}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="hidden px-6 py-3 md:table-cell">
                                            {post.category ? (
                                                <span
                                                    className="inline-flex rounded-full px-2 py-1 text-xs font-medium text-pb-text"
                                                    style={{
                                                        backgroundColor: `${post.category.color}20`,
                                                        color: 'inherit',
                                                    }}
                                                >
                                                    {post.category.name}
                                                </span>
                                            ) : (
                                                <span className="text-pb-muted text-sm">None</span>
                                            )}
                                        </td>
                                        <td className="hidden px-6 py-3 text-sm text-pb-muted md:table-cell">
                                            {new Date(post.created_at).toLocaleDateString()}
                                        </td>
                                        <td className="px-2 py-3 text-right sm:px-6">
                                            <div className="flex flex-col items-end justify-end sm:flex-row sm:items-center sm:gap-2">
                                                <a
                                                    href={`/post/${post.id}`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="btn-ghost min-h-11 min-w-11 p-2"
                                                    title="View post"
                                                    aria-label="View post"
                                                >
                                                    <Eye className="w-4 h-4 text-pb-muted" />
                                                </a>
                                                <button
                                                    onClick={() => handleDeletePost(post.id)}
                                                    disabled={deleting === post.id}
                                                    className="btn-ghost min-h-11 min-w-11 p-2 text-danger"
                                                    title="Delete post"
                                                    aria-label={`Delete the post ${post.title || ''}`}
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                comments.map((comment) => (
                                    <tr key={comment.id} className="hover:bg-pb-raised/50">
                                        <td className="max-w-[11.5rem] px-4 py-3 sm:max-w-md sm:px-6">
                                            <p className="text-sm text-pb-text line-clamp-3">
                                                {truncateHtml(comment.content)}
                                            </p>
                                            <p className="mt-1 text-xs text-pb-muted md:hidden">{comment.author.display_name}, {new Date(comment.created_at).toLocaleDateString()}</p>
                                        </td>
                                        <td className="hidden px-6 py-3 md:table-cell">
                                            <div className="flex items-center gap-2">
                                                <MemberAvatar src={comment.author.avatar_url} name={comment.author.display_name} className="w-8 h-8" />
                                                <div>
                                                    <p className="text-sm font-medium text-pb-text">{comment.author.display_name}</p>
                                                    <p className="text-xs text-pb-muted">@{comment.author.username}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="hidden px-6 py-3 md:table-cell">
                                            <a
                                                href={`/post/${comment.post.id}?comment=${comment.id}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="text-sm text-pb-accent-text hover:underline flex items-center gap-1"
                                            >
                                                {comment.post.title || 'View post'}
                                                <ExternalLink className="w-3 h-3" />
                                            </a>
                                        </td>
                                        <td className="hidden px-6 py-3 text-sm text-pb-muted md:table-cell">
                                            {new Date(comment.created_at).toLocaleDateString()}
                                        </td>
                                        <td className="px-2 py-3 text-right sm:px-6">
                                            <button
                                                onClick={() => handleDeleteComment(comment.id)}
                                                disabled={deleting === comment.id}
                                                className="btn-ghost min-h-11 min-w-11 p-2 text-danger"
                                                title="Delete comment"
                                                aria-label={`Delete the comment by ${comment.author.display_name}`}
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                    <div className="px-6 py-4 border-t border-pb-border flex items-center justify-between">
                        <p className="text-sm text-pb-muted">
                            Showing {(page - 1) * pageSize + 1} to {Math.min(page * pageSize, total)} of {total}
                        </p>
                        <div className="flex items-center gap-2">
                            <button
                                aria-label="Previous page"
                                onClick={() => setPage((p) => Math.max(1, p - 1))}
                                disabled={page === 1}
                                className="btn-secondary min-h-11 min-w-11 p-2"
                            >
                                <ChevronLeft className="w-5 h-5 text-pb-text" />
                            </button>
                            <span className="px-4 py-2 text-sm text-pb-text">
                                Page {page} of {totalPages}
                            </span>
                            <button
                                aria-label="Next page"
                                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                disabled={page === totalPages}
                                className="btn-secondary min-h-11 min-w-11 p-2"
                            >
                                <ChevronRight className="w-5 h-5 text-pb-text" />
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
