import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ExternalLink, Globe, Lock, Mail, MapPin, MessageCircle, Pencil, Phone } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/services/supabase';
import { Button, Card, Chip, Modal, ProgressBar, Skeleton } from '@/ui';
import NoteEditor from '../contacts/NoteEditor';
import {
    getBusinessProfile, getUnlockProgress, progressText, progressValue, SOCIAL_LABEL, SOCIAL_SITES, useLookups,
    type BusinessProfile, type ContactMethods, type Intent, type UnlockProgress,
} from './business';
import BusinessPhoto from './BusinessPhoto';
import ContactEditor from './ContactEditor';
import FullProfileEditor from './FullProfileEditor';
import ListingEditor from './ListingEditor';
import { invitedText, MarkIcons } from './marks';

const INTENT_TEXT: Record<Intent, string> = { offer: 'Offers services', find: 'Looking for services', both: 'Offers and looks for services' };

/** Loads one member's business profile for the profile page. */
export function useBusinessProfile(userId?: string) {
    const [business, setBusiness] = useState<BusinessProfile | null>();
    const [failed, setFailed] = useState(false);
    const reload = useCallback(async () => {
        if (!userId) return;
        setFailed(false);
        try { setBusiness(await getBusinessProfile(userId)); } catch { setFailed(true); }
    }, [userId]);
    useEffect(() => { setBusiness(undefined); void reload(); }, [reload]);
    return { business: business?.user_id === userId ? business : business === null ? null : undefined, failed, reload, setBusiness };
}

function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
    return (
        <section>
            <div className="mb-3 flex min-h-9 items-center justify-between gap-3">
                <h2 className="text-lg text-pb-text">{title}</h2>{action}
            </div>
            {children}
        </section>
    );
}
const EditButton = ({ label, onClick }: { label: string; onClick: () => void }) => (
    <Button variant="ghost" size="sm" className="min-h-11" onClick={onClick}><Pencil className="h-3.5 w-3.5" />{label}</Button>
);

export function ContactButtons({ contacts }: { contacts: ContactMethods }) {
    const links = [
        contacts.phone && { href: `tel:${contacts.phone.replace(/[^\d+]/g, '')}`, icon: Phone, label: 'Call', text: contacts.phone },
        contacts.email && { href: `mailto:${contacts.email}`, icon: Mail, label: 'Email', text: contacts.email },
        contacts.whatsapp && { href: `https://wa.me/${contacts.whatsapp.slice(1)}`, icon: MessageCircle, label: 'WhatsApp', text: contacts.whatsapp },
        contacts.messenger && { href: contacts.messenger, icon: MessageCircle, label: 'Messenger', text: contacts.messenger.replace(/^https:\/\/(www\.)?/, '') },
    ].filter(link => !!link);
    return (
        <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-1">
            {links.map(({ href, icon: Icon, label, text }) => (
                <li key={label} className="min-w-0">
                    <a href={href} {...(href.startsWith('https') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                        className="flex min-h-11 items-center gap-3 rounded-xl border border-pb-border px-3 py-2 text-sm text-pb-text hover:border-primary-400">
                        <Icon className="h-4 w-4 shrink-0 text-pb-accent-text" />
                        <span className="min-w-0"><span className="block text-xs text-pb-muted">{label}</span><span className="block truncate">{text}</span></span>
                    </a>
                </li>
            ))}
        </ul>
    );
}

/** What a locked profile shows: shapes only, never data (docs/DESIGN.md §8). */
function LockedSections({ name, own, progress }: { name: string; own: boolean; progress: UnlockProgress | null }) {
    return (
        <div className="relative overflow-hidden rounded-2xl border border-pb-border">
            <div aria-hidden="true" className="pointer-events-none select-none space-y-4 p-5 blur-[5px]">
                <div className="space-y-2">{['w-full', 'w-11/12', 'w-2/3'].map(w => <div key={w} className={`h-3 rounded bg-pb-muted/40 ${w}`} />)}</div>
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-5 xl:grid-cols-3">{[0, 1, 2, 3, 4].map(i => <div key={i} className={`aspect-square rounded-xl bg-pb-muted/30 ${i > 2 ? 'hidden sm:block xl:hidden' : ''}`} />)}</div>
                <div className="flex gap-2">{[0, 1, 2].map(i => <div key={i} className="h-8 w-24 rounded-xl bg-pb-muted/30" />)}</div>
            </div>
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-pb-surface/50 p-5 text-center">
                <Lock className="h-6 w-6 text-pb-accent-text" />
                {own ? (
                    <>
                        <p className="text-sm text-pb-text">
                            Unlocks at 7 days and 75 points{progress && <>: <strong className="num">{progressText(progress)}</strong></>}
                        </p>
                        {progress && <ProgressBar className="w-full max-w-xs" value={progressValue(progress)} label="Full profile progress" />}
                        <p className="max-w-sm text-xs text-pb-muted">Then you can add a bio, photos, more areas and social links.</p>
                    </>
                ) : (
                    <>
                        <p className="text-sm text-pb-text">{name}’s full profile unlocks at 7 days and 75 points.</p>
                        <p className="text-xs text-pb-muted">You can already send a message.</p>
                    </>
                )}
            </div>
        </div>
    );
}

function PrivateNote({ userId, name }: { userId: string; name: string }) {
    const [note, setNote] = useState<string | null>();
    useEffect(() => {
        let active = true;
        void supabase.from('saved_contacts').select('note').eq('contact_id', userId).maybeSingle()
            .then(({ data, error }) => { if (active && !error) setNote(data?.note ?? null); });
        return () => { active = false; };
    }, [userId]);
    return note === undefined ? null : <Card><NoteEditor userId={userId} name={name} note={note} onSaved={setNote} /></Card>;
}

export default function BusinessSections({ name, own, business, failed, reload }: {
    name: string; own: boolean; business: BusinessProfile | null | undefined; failed: boolean; reload: () => Promise<void>;
}) {
    const { isPlatformAdmin } = useAuth();
    const { lookups } = useLookups();
    const [progress, setProgress] = useState<UnlockProgress | null>(null);
    // "/profile?edit=listing" opens the form (the welcome checklist links to it)
    const [editing, setEditing] = useState<'listing' | 'full' | 'contacts' | undefined>(
        () => (own && new URLSearchParams(window.location.search).get('edit') === 'listing' ? 'listing' : undefined));
    const [photo, setPhoto] = useState<number>();
    const close = useCallback(() => setEditing(undefined), []);
    const closePhoto = useCallback(() => setPhoto(undefined), []);
    const saved = useCallback(() => { setEditing(undefined); void reload(); }, [reload]);
    const locked = business?.full_profile === false;
    useEffect(() => {
        if (own && locked) void getUnlockProgress().then(setProgress, () => setProgress(null));
    }, [own, locked]);

    if (failed) return <Card className="flex flex-wrap items-center justify-between gap-3 text-sm text-pb-muted">This business profile could not be loaded.<Button variant="secondary" size="sm" onClick={() => void reload()}>Try again</Button></Card>;
    if (business === undefined) return <Skeleton className="h-48 w-full" rounded="rounded-2xl" />;
    if (!business) return null;

    const { full, contacts } = business;
    const complete = business.intent && business.headline && business.area;
    const links = full ? SOCIAL_SITES.flatMap(site => full.social_links[site] ? [{ site, href: full.social_links[site]! }] : []) : [];
    const hasContacts = Boolean(contacts && Object.values(contacts).some(Boolean));

    return (
        <div className="space-y-6">
            <Card className="space-y-6">
                <Section title={own ? 'Your listing' : 'Business'} action={own && lookups && <EditButton label={complete ? 'Edit listing' : 'Fill in'} onClick={() => setEditing('listing')} />}>
                    {business.headline && <p className="break-words font-display text-xl text-pb-text">{business.headline}</p>}
                    {own && !complete && <p className="mt-1 text-sm text-pb-muted">Add {business.intent === 'find' ? 'your area and what you are looking for' : 'your trade, your area and what you offer'}, so members can find you.</p>}
                    {!own && !business.intent && <p className="text-sm text-pb-muted">{name} has not filled in a listing yet.</p>}
                    <div className="mt-4 flex flex-wrap gap-2">
                        {business.trade && <Chip>{business.trade}</Chip>}
                        {business.area && <Chip icon={<MapPin className="h-3.5 w-3.5" />}>{business.area}</Chip>}
                        {business.intent && <Chip>{INTENT_TEXT[business.intent]}</Chip>}
                        {business.leagues.map(league => <Chip key={league.slug} league={league.name}>{league.name}</Chip>)}
                    </div>
                    {(business.badges.length > 0 || business.verified || business.invited) && (
                        <ul className="mt-4 space-y-2 text-sm text-pb-muted">
                            {business.badges.map(b => <li key={b.league + b.trade} className="flex items-center gap-2"><MarkIcons member={{ badges: [b], verified: false, invited: false, invited_by: null }} />{b.trade} badge holder, {b.league}</li>)}
                            {business.verified && <li className="flex items-center gap-2"><MarkIcons member={{ badges: [], verified: true, invited: false, invited_by: null }} />Verified by an admin</li>}
                            {business.invited && <li className="flex items-center gap-2"><MarkIcons member={{ badges: [], verified: false, invited: true, invited_by: business.invited_by }} />{invitedText(business)}</li>}
                        </ul>
                    )}
                </Section>

                {(hasContacts || own) && (
                    <Section title="Contact" action={own && <EditButton label={hasContacts ? 'Edit contact' : 'Add'} onClick={() => setEditing('contacts')} />}>
                        {hasContacts && contacts ? <ContactButtons contacts={contacts} /> : <p className="text-sm text-pb-muted">Add the ways you like to be reached.</p>}
                        {own && hasContacts && business.intent !== 'offer' && business.intent !== 'both' && (
                            <p className="mt-2 text-xs text-pb-muted">Only you can see these while you look for services.</p>
                        )}
                    </Section>
                )}
                {locked && <LockedSections name={name} own={own} progress={progress} />}
                {full && (own || full.bio || full.photos.length > 0 || full.areas.length > 0 || links.length > 0 || full.website) && (
                    <Section title="About" action={own && lookups && <EditButton label="Edit profile" onClick={() => setEditing('full')} />}>
                        <div className="space-y-5">
                            {full.bio ? <p className="whitespace-pre-line break-words text-sm text-pb-text">{full.bio}</p>
                                : own && <p className="text-sm text-pb-muted">Tell members about your work, and add up to 5 photos and 5 more areas.</p>}
                            {full.photos.length > 0 && (
                                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-2" aria-label="Photos">
                                    {full.photos.map((marker, index) => (
                                        <li key={marker}>
                                            <button type="button" onClick={() => setPhoto(index)} aria-label={`Open photo ${index + 1} of ${full.photos.length}`}
                                                className="block aspect-square w-full overflow-hidden rounded-xl border border-pb-border">
                                                <BusinessPhoto marker={marker} alt="" className="h-full w-full object-cover" />
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                            {full.areas.length > 0 && (
                                <div>
                                    <p className="eyebrow mb-2">Also works in</p>
                                    <div className="flex flex-wrap gap-2">{full.areas.map(a => <Chip key={a.id}>{a.name}</Chip>)}</div>
                                </div>
                            )}
                            {(links.length > 0 || full.website) && (
                                <div className="flex flex-wrap gap-2">
                                    {full.website && <a className="btn-secondary min-h-11" href={full.website} target="_blank" rel="noopener noreferrer"><Globe className="h-4 w-4" />Website</a>}
                                    {links.map(({ site, href }) => <a key={site} className="btn-secondary min-h-11" href={href} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-4 w-4" />{SOCIAL_LABEL[site]}</a>)}
                                </div>
                            )}
                        </div>
                    </Section>
                )}
            </Card>
            {!own && business.saved && <PrivateNote userId={business.user_id} name={name} />}

            {editing === 'listing' && lookups && <ListingEditor profile={business} lookups={lookups} isAdmin={isPlatformAdmin} onClose={close} onSaved={saved} />}
            {editing === 'full' && lookups && full && <FullProfileEditor profile={business} full={full} lookups={lookups} isAdmin={isPlatformAdmin} onClose={close} onSaved={saved} />}
            {editing === 'contacts' && <ContactEditor profile={business} onClose={close} onSaved={saved} />}
            <Modal open={photo !== undefined} onClose={closePhoto} size="lg" title={`Photo ${(photo ?? 0) + 1} of ${full?.photos.length ?? 0}`}>
                {photo !== undefined && full?.photos[photo] && <BusinessPhoto marker={full.photos[photo]} alt={`Work by ${name}`} className="mx-auto max-h-[70dvh] min-h-40 w-full object-contain" />}
            </Modal>
        </div>
    );
}
