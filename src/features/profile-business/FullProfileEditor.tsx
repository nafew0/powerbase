import { useCallback, useId, useRef, useState } from 'react';
import { ImagePlus, Loader2, X } from 'lucide-react';
import { ALLOWED_IMAGE_TYPES, deleteFile, MAX_IMAGE_SIZE, uploadFile } from '@/services/s3';
import { Button, Chip, Modal } from '@/ui';
import BusinessPhoto from './BusinessPhoto';
import { saveFullProfile, SOCIAL_LABEL, SOCIAL_SITES, toHttps, toSocialLink, type BusinessProfile, type FullProfile, type Lookups, type SocialSite } from './business';
import { ownMarkets } from './ListingEditor';

const MAX_PHOTOS = 5;
const MAX_AREAS = 5;

export default function FullProfileEditor({ profile, full, lookups, isAdmin, onClose, onSaved }: {
    profile: BusinessProfile; full: FullProfile; lookups: Lookups; isAdmin: boolean; onClose: () => void; onSaved: () => void;
}) {
    const id = useId();
    const [bio, setBio] = useState(full.bio ?? '');
    const [areas, setAreas] = useState(full.areas.map(a => a.id));
    const [photos, setPhotos] = useState(full.photos);
    const [links, setLinks] = useState(full.social_links);
    const [website, setWebsite] = useState(full.website ?? '');
    const [uploading, setUploading] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const uploaded = useRef<string[]>([]);
    const closed = useRef(false);

    // Files leave storage once no saved profile shows them: on save, the removed
    // photos; on cancel, the ones uploaded here. A failed delete leaves a file
    // that nobody else can open.
    const discard = useCallback((markers: string[]) => {
        for (const marker of markers) void deleteFile(marker.replace(/^private:/, '')).catch(() => undefined);
    }, []);
    const cancel = useCallback(() => {
        closed.current = true;
        discard(uploaded.current);
        onClose();
    }, [discard, onClose]);

    async function addPhotos(files: File[]) {
        setError('');
        const room = MAX_PHOTOS - photos.length;
        const chosen = files.slice(0, room);
        if (chosen.some(f => !ALLOWED_IMAGE_TYPES.includes(f.type))) return setError('Choose JPG, PNG, GIF or WebP pictures.');
        if (chosen.some(f => f.size > MAX_IMAGE_SIZE)) return setError('Each photo can be up to 10 MB.');
        setUploading(true);
        try {
            for (const file of chosen) {
                const { url } = await uploadFile(file, 'business');
                if (closed.current) { discard([url]); return; }
                uploaded.current.push(url);
                setPhotos(current => [...current, url]);
            }
            if (files.length > room) setError(`You can show up to ${MAX_PHOTOS} photos.`);
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setUploading(false);
        }
    }
    async function save() {
        setError('');
        const cleanLinks: Partial<Record<SocialSite, string>> = {};
        for (const site of SOCIAL_SITES) {
            const link = toSocialLink(site, links[site] ?? '');
            if (link === null) return setError(`Enter your ${SOCIAL_LABEL[site]} name, or a link to ${SOCIAL_LABEL[site]}.`);
            if (link) cleanLinks[site] = link;
        }
        const site = website.trim() ? toHttps(website) : undefined;
        if (site === null) return setError('Enter a website like https://example.com.');
        setBusy(true);
        try {
            await saveFullProfile({ bio, areas, photos, links: cleanLinks, website: profile.can_have_website ? site?.href ?? '' : '' });
            discard([...full.photos, ...uploaded.current].filter(marker => !photos.includes(marker)));
            uploaded.current = [];
            onSaved();
        } catch (e) {
            setError((e as Error).message);
            setBusy(false);
        }
    }
    return (
        <Modal open onClose={cancel} size="lg" title="Your full profile" footer={<>
            <Button variant="ghost" onClick={cancel}>Cancel</Button>
            <Button type="submit" form={`${id}-form`} disabled={busy || uploading}>{busy ? 'Saving…' : 'Save profile'}</Button>
        </>}>
            <form id={`${id}-form`} className="space-y-6" onSubmit={e => { e.preventDefault(); void save(); }}>
                <div>
                    <label className="label" htmlFor={`${id}-bio`}>About your work</label>
                    <textarea id={`${id}-bio`} className="input" rows={5} maxLength={1500} value={bio} onChange={e => setBio(e.target.value)}
                        placeholder="Who you help, how you work, and what people get." />
                    <p className="mt-1 text-right text-xs text-pb-muted num">{bio.length}/1500</p>
                </div>
                <fieldset>
                    <legend className="label">Photos of your work <span className="num">({photos.length} of {MAX_PHOTOS})</span></legend>
                    <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
                        {photos.map((marker, index) => (
                            <div key={marker} className="relative aspect-square overflow-hidden rounded-xl border border-pb-border">
                                <BusinessPhoto marker={marker} alt={`Photo ${index + 1}`} className="h-full w-full object-cover" />
                                <button type="button" aria-label={`Remove photo ${index + 1}`} onClick={() => setPhotos(current => current.filter(item => item !== marker))}
                                    className="absolute right-0 top-0 flex h-11 w-11 items-start justify-end p-1.5">
                                    <span className="rounded-full bg-honest-void/80 p-1 text-honest-starlight"><X className="h-4 w-4" /></span>
                                </button>
                            </div>
                        ))}
                        {photos.length < MAX_PHOTOS && (
                            <label className={`flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-pb-border p-2 text-center text-xs text-pb-muted focus-within:border-pb-accent hover:text-pb-text ${uploading ? 'pointer-events-none opacity-60' : ''}`}>
                                {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
                                {uploading ? 'Uploading…' : 'Add photos'}
                                <input type="file" className="sr-only" multiple accept={ALLOWED_IMAGE_TYPES.join(',')} disabled={uploading}
                                    onChange={e => { const files = Array.from(e.target.files ?? []); e.target.value = ''; if (files.length) void addPhotos(files); }} />
                            </label>
                        )}
                    </div>
                </fieldset>
                <fieldset>
                    <legend className="label">More areas <span className="num">({areas.length} of {MAX_AREAS})</span></legend>
                    <div className="space-y-3">
                        {ownMarkets(lookups, profile, isAdmin).map(({ league, markets }) => (
                            <div key={league.id}>
                                <p className="eyebrow mb-1.5">{league.name}</p>
                                <div className="flex flex-wrap gap-2">
                                    {markets.filter(m => m.id !== profile.market_id).map(m => {
                                        const on = areas.includes(m.id);
                                        return <Chip key={m.id} className={`min-h-11 ${!on && areas.length >= MAX_AREAS ? 'opacity-50' : ''}`} selected={on}
                                            onClick={() => { if (on || areas.length < MAX_AREAS) setAreas(on ? areas.filter(a => a !== m.id) : [...areas, m.id]); }}>{m.name}</Chip>;
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>
                </fieldset>
                <fieldset>
                    <legend className="label">Social links</legend>
                    <div className="grid gap-3 sm:grid-cols-2">
                        {SOCIAL_SITES.map(site => (
                            <div key={site}>
                                <label className="mb-1 block text-xs text-pb-muted" htmlFor={`${id}-${site}`}>{SOCIAL_LABEL[site]}</label>
                                <input id={`${id}-${site}`} className="input min-h-11" maxLength={200} autoCapitalize="none" placeholder="Your name or a link"
                                    value={links[site] ?? ''} onChange={e => setLinks(current => ({ ...current, [site]: e.target.value }))} />
                            </div>
                        ))}
                    </div>
                </fieldset>
                {profile.can_have_website ? (
                    <div>
                        <label className="label" htmlFor={`${id}-site`}>Website</label>
                        <input id={`${id}-site`} className="input min-h-11" inputMode="url" autoCapitalize="none" maxLength={200} placeholder="https://example.com"
                            value={website} onChange={e => setWebsite(e.target.value)} />
                    </div>
                ) : <p className="text-xs text-pb-muted">Badge holders can also add their website.</p>}
                {error && <p role="alert" className="text-sm text-danger">{error}</p>}
            </form>
        </Modal>
    );
}
