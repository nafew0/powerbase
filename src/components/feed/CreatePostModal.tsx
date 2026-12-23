import { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { useDropzone } from 'react-dropzone';
import { Image as ImageIcon, X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useRewardContext } from '@/game';
import { useAssetUrl } from '@/hooks/useAssetUrl';
import { errorText } from '@/lib/errors';
import { createPost, updatePost, getCategories, uploadFile, createAsset, linkAssetsToPost, getPostAssets, deleteAssetRecord, deleteFile } from '@/services';
import type { Asset } from '@/services/asset';
import { getGroups, type GroupWithDetails } from '@/services/group';
import type { PostWithDetails } from '@/services/post';
import type { Category } from '@/types';
import { askFirst, Avatar, Button, Chip, Modal, Skeleton } from '@/ui';

const RichTextEditor = lazy(() => import('./RichTextEditor'));

interface CreatePostModalProps {
    isOpen: boolean;
    groupId?: string | null;
    onClose: () => void;
    onSuccess: () => void;
    editingPost?: PostWithDetails | null;
}

const hasText = (html: string) => !!html.replace(/<[^>]*>|&nbsp;/g, '').trim() || html.includes('<img');

/** The same text written by the browser and by the database can differ in small ways, such as `&nbsp;`. */
const plain = (html: string) => new DOMParser().parseFromString(html, 'text/html').body.innerHTML.replace(/&nbsp;|\s+/g, ' ').trim();

/** Takes a photo out of storage. The post is already right when this runs, so a failure is only logged. */
async function forget(asset: Asset) {
    try {
        if (asset.storage_key) await deleteFile(asset.storage_key);
        await deleteAssetRecord(asset.id);
    } catch (error) { console.error('A photo was not deleted:', error); }
}

/** Writes a post, or changes one. */
export default function CreatePostModal({ isOpen, groupId: fixedLeague, onClose, onSuccess, editingPost = null }: CreatePostModalProps) {
    const { user, profile, isPlatformAdmin } = useAuth();
    const userId = user?.id;
    const { rememberOrigin } = useRewardContext();
    const [options, setOptions] = useState<GroupWithDetails[]>();
    const [choice, choose] = useState('');
    const groupId = editingPost?.group_id || fixedLeague || choice;

    const [content, setContent] = useState('');
    const [title, setTitle] = useState('');
    const [categoryId, setCategoryId] = useState<string | null>(null);
    const [categories, setCategories] = useState<Category[]>([]);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [editorKey, setEditorKey] = useState(0);
    const [assets, setAssets] = useState<Asset[]>([]);
    const [uploading, setUploading] = useState(0);
    // The photos the post had. What changes about them is saved with the text.
    const before = useRef<Asset[]>([]);

    useEffect(() => {
        if (!isOpen || fixedLeague || editingPost || !userId) return;
        let active = true;
        choose('');
        setOptions(undefined);
        getGroups({ userId, kind: 'league', includePrivate: true, limit: 100 }).then(({ groups }) => {
            if (!active) return;
            const joined = groups.filter(g => g.is_member || isPlatformAdmin);
            setOptions(joined);
            if (joined.length === 1) choose(joined[0].id);
        }).catch(() => { if (active) setError('Could not load your leagues. Please try again.'); });
        return () => { active = false; };
    }, [userId, isPlatformAdmin, isOpen, editingPost, fixedLeague]);

    useEffect(() => {
        if (!isOpen) return;
        let active = true;
        void getCategories(groupId || undefined).then(rows => { if (active) setCategories(rows); });
        return () => { active = false; };
    }, [isOpen, groupId]);

    // A fresh form each time it opens
    useEffect(() => {
        if (!isOpen) return;
        setEditorKey(prev => prev + 1);
        setTitle(editingPost?.title || '');
        setContent(editingPost?.content || '');
        setCategoryId(editingPost?.category_id ?? null);
        setError(null);
        const photos = editingPost?.assets ?? [];
        before.current = photos;
        setAssets(photos);
        if (!editingPost || editingPost.assets) return;
        let active = true;
        void getPostAssets(editingPost.id).then(found => { if (active) { before.current = found; setAssets(found); } });
        return () => { active = false; };
    }, [isOpen, editingPost]);

    const addFiles = useCallback(async (files: File[]) => {
        if (!userId || !files.length) return;
        setError(null);
        setUploading(count => count + files.length);
        for (const file of files) {
            try {
                if (file.size > 10 * 1024 * 1024) throw new Error(`${file.name} is larger than 10 MB. Choose a smaller photo.`);
                const uploaded = await uploadFile(file, groupId ? `groups/${groupId}/posts` : 'images');
                const asset = await createAsset({
                    filename: uploaded.fileName,
                    file_url: uploaded.url,
                    storage_key: uploaded.key,
                    file_size: uploaded.fileSize,
                    mime_type: uploaded.mimeType,
                    asset_type: 'image',
                    uploaded_by: userId,
                });
                setAssets(prev => [...prev, asset]);
            } catch (err) {
                setError(err instanceof Error ? err.message : `${file.name} was not added. Please try again.`);
            }
            setUploading(count => count - 1);
        }
    }, [userId, groupId]);

    const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
        onDrop: (accepted, rejected) => { if (rejected.length) setError('Only photos can be added: PNG, JPG, GIF or WebP.'); void addFiles(accepted); },
        accept: { 'image/*': ['.png', '.jpg', '.jpeg', '.gif', '.webp'] },
        multiple: true,
        noClick: true,
        noKeyboard: true,
    });

    const wasThere = (asset: Asset) => before.current.some(old => old.id === asset.id);
    const removeAsset = (asset: Asset) => {
        setAssets(prev => prev.filter(a => a.id !== asset.id));
        // Photos of the post itself go when the change is saved.
        if (!wasThere(asset)) void forget(asset);
    };

    const isUploading = uploading > 0;
    const added = assets.filter(asset => !wasThere(asset));
    const removed = before.current.filter(old => !assets.some(asset => asset.id === old.id));
    const photosChanged = added.length > 0 || removed.length > 0;
    const textChanged = editingPost
        ? plain(content) !== plain(editingPost.content) || (title.trim() || null) !== (editingPost.title || null) || categoryId !== editingPost.category_id
        : hasText(content) || !!title.trim();
    const canSave = !!groupId && !isSubmitting && !isUploading && (hasText(content) || assets.length > 0);

    const close = async () => {
        if (isSubmitting) return;
        if ((textChanged || photosChanged) && !await askFirst({ title: editingPost ? 'Close without saving?' : 'Discard this post?', text: 'What you wrote is lost.', action: 'Discard', danger: true })) return;
        added.forEach(asset => void forget(asset));
        onClose();
    };

    const save = async () => {
        if (!user || !canSave) return;
        // Nothing changed, so it is not an edit.
        if (editingPost && !textChanged && !photosChanged) return onClose();
        setIsSubmitting(true);
        setError(null);
        try {
            const fields = { content: content.trim(), title: title.trim() || null, category_id: categoryId };
            if (editingPost) {
                await linkAssetsToPost(editingPost.id, added.map(asset => asset.id));
                await Promise.all(removed.map(forget));
                await updatePost(editingPost.id, fields);
            } else {
                const post = await createPost({ ...fields, author_id: user.id, group_id: groupId });
                if (assets.length) {
                    await linkAssetsToPost(post.id, assets.map(asset => asset.id));
                    // Open lists hear of the photos.
                    await updatePost(post.id, {});
                }
            }
            onSuccess();
            onClose();
        } catch (err) {
            setError(errorText(err, 'Your post was not saved. Please try again.'));
        } finally {
            setIsSubmitting(false);
        }
    };

    const noLeague = !fixedLeague && !editingPost && options?.length === 0;
    return (
        <Modal open={isOpen} onClose={() => void close()} size="lg" title={editingPost ? 'Edit post' : 'New post'} footer={!noLeague && <>
            <Button variant="ghost" className="mr-auto min-h-11 px-3" onClick={open} disabled={isSubmitting}><ImageIcon className="h-5 w-5" aria-hidden="true" />Add photos</Button>
            <Button className="min-h-11 px-6" disabled={!canSave} onClick={event => { if (!editingPost) rememberOrigin(event.currentTarget); void save(); }}>
                {isSubmitting ? 'Saving…' : editingPost ? 'Save' : 'Post'}
            </Button>
        </>}>
            {noLeague ? (
                <div className="space-y-4 text-sm text-pb-text"><p>Posts go to a league. Join one first.</p><Link to="/leagues" onClick={onClose} className="btn-primary min-h-11">See the leagues</Link></div>
            ) : (
                <div {...getRootProps()} className={`space-y-4 rounded-xl ${isDragActive ? 'ring-2 ring-pb-accent ring-offset-8 ring-offset-pb-surface' : ''}`}>
                    {error && <p role="alert" className="rounded-xl border border-danger bg-danger/10 px-3 py-2 text-sm text-pb-text">{error}</p>}
                    <div className="flex items-center gap-3">
                        <Avatar name={profile?.display_name ?? '?'} src={profile?.avatar_url} size={40} />
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-pb-text">{profile?.display_name}</p>
                            {editingPost?.league && <p className="text-xs text-pb-muted">In {editingPost.league.name}</p>}
                        </div>
                        {!fixedLeague && !editingPost && (
                            <label className="flex shrink-0 items-center gap-2 text-sm text-pb-muted">
                                <span className="hidden sm:inline">League</span>
                                <select aria-label="League" className="input min-h-11 w-auto max-w-[11rem]" value={choice} disabled={isUploading || isSubmitting}
                                    onChange={event => { choose(event.target.value); setCategoryId(null); }}>
                                    <option value="" disabled>{options ? 'Choose a league' : 'Loading leagues…'}</option>
                                    {options?.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                                </select>
                            </label>
                        )}
                    </div>
                    <input type="text" value={title} onChange={event => setTitle(event.target.value)} maxLength={200} aria-label="Title" placeholder="Add a title (optional)" className="input min-h-11 text-base font-medium" />
                    <Suspense fallback={<Skeleton className="h-[16.5rem] w-full" rounded="rounded-xl" />}>
                        <RichTextEditor key={editorKey} value={content} onChange={setContent} placeholder="What would you like to share with the community?" initialValue={editingPost?.content || ''} />
                    </Suspense>
                    {(assets.length > 0 || isUploading) && (
                        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4" aria-label="Photos">
                            {assets.map((asset, index) => <Photo key={asset.id} asset={asset} number={index + 1} onRemove={() => removeAsset(asset)} />)}
                            {Array.from({ length: uploading }, (_, n) => <li key={`up${n}`}><Skeleton className="aspect-square w-full" rounded="rounded-xl" /><span className="sr-only">Uploading a photo</span></li>)}
                        </ul>
                    )}
                    {isDragActive && <p className="text-center text-sm font-medium text-pb-accent-text">Drop your photos here</p>}
                    {categories.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Category">
                            {categories.map(category => (
                                <Chip key={category.id} className="min-h-11" selected={categoryId === category.id} onClick={() => setCategoryId(categoryId === category.id ? null : category.id)}
                                    icon={<span className="h-2 w-2 rounded-full bg-pb-accent" style={{ backgroundColor: category.color ?? undefined }} aria-hidden="true" />}>{category.name}</Chip>
                            ))}
                        </div>
                    )}
                    <input {...getInputProps({ 'aria-label': 'Photos' })} />
                </div>
            )}
        </Modal>
    );
}

function Photo({ asset, number, onRemove }: { asset: Asset; number: number; onRemove: () => void }) {
    const { url } = useAssetUrl(asset.file_url, { keep: true });
    return (
        <li className="relative aspect-square overflow-hidden rounded-xl border border-pb-border bg-pb-raised">
            {url && <img src={url} alt={`Photo ${number}`} className="h-full w-full object-cover" />}
            <button type="button" onClick={onRemove} aria-label={`Remove photo ${number}`} className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-honest-void-deep/80 text-honest-starlight"><X className="h-4 w-4" /></span>
            </button>
        </li>
    );
}
