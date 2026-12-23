import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { businessProfile, choices, saveContactMethods, saveFullProfile, saveListing, setAvatar, unlockProgress, type BusinessProfile, type Choices, type Intent } from '@/api/business';
import { queryClient } from '@/api/query';
import { deleteUpload, uploadPhoto } from '@/api/upload';
import { LockedProfile } from '@/features/profile/LockedProfile';
import { SOCIAL_LABEL, SOCIAL_SITES, toHttps, toMessengerLink, toSocialLink, toWhatsApp, type SocialSite } from '@/features/profile/links';
import { rewardHaptic } from '@/game/haptics';
import { lookNow } from '@/game/useRewards';
import { useSession } from '@/session/SessionProvider';
import { useTheme } from '@/theme/ThemeProvider';
import { HONEST } from '@/theme/tokens';
import { Avatar } from '@/ui/Avatar';
import { Button } from '@/ui/Button';
import { Chip } from '@/ui/Chip';
import { ErrorText } from '@/ui/ErrorText';
import { Field } from '@/ui/Field';
import { Camera, ImagePlus, X } from '@/ui/icons';
import { Photo } from '@/ui/Photo';
import { Picker, type PickerGroup } from '@/ui/Picker';
import { Sky } from '@/ui/Sky';
import { TopBar } from '@/ui/TopBar';
import { Txt } from '@/ui/Txt';

const INTENTS: { value: Intent; label: string }[] = [{ value: 'offer', label: 'I offer services' }, { value: 'find', label: 'I look for services' }, { value: 'both', label: 'Both' }];
const MAX_PHOTOS = 5;
const MAX_AREAS = 5;
type State = { busy: boolean; done: boolean; error: string | null };
const IDLE: State = { busy: false, done: false, error: null };

/** One part of the profile with its own Save, so nothing else is lost when it fails. */
function Part({ title, note, state, onSave, children }: { title: string; note?: string; state: State; onSave: () => void; children: ReactNode }) {
    return (
        <View style={{ gap: 16 }}>
            <View style={{ gap: 4 }}><Txt v="section" accessibilityRole="header">{title}</Txt>{note && <Txt v="small" color="muted">{note}</Txt>}</View>
            {children}
            <ErrorText>{state.error}</ErrorText>
            <Button title={state.done ? 'Saved' : 'Save'} kind="secondary" busy={state.busy} onPress={onSave} />
        </View>
    );
}

/** Saving, one part at a time. Any change turns "Saved" back into "Save". */
function useSaving(id: string) {
    const [state, setState] = useState<State>(IDLE);
    const touch = () => setState(old => (old.done || old.error ? IDLE : old));
    const fail = (error: string) => setState({ ...IDLE, error });
    const save = async (job: () => Promise<void>) => {
        setState({ ...IDLE, busy: true });
        try {
            await job();
            rewardHaptic(1);
            setState({ ...IDLE, done: true });
            for (const key of [['business', id], ['directory']]) void queryClient.invalidateQueries({ queryKey: key });
            lookNow();
        } catch (error) { fail((error as Error).message); }
    };
    return { state, touch, fail, save };
}

/** Areas belong to leagues, so only those of your own leagues are offered. */
const ownLeagues = (options: Choices, profile: BusinessProfile, admin: boolean) => options.leagues.filter(league => admin || profile.leagues.some(mine => mine.slug === league.slug));
const scopeOf = (slug: string) => (slug === 'esmg' ? 'esmg' : 'regional');

function ListingPart({ profile, options, admin }: { profile: BusinessProfile; options: Choices; admin: boolean }) {
    const { state, touch, fail, save } = useSaving(profile.user_id);
    const [intent, setIntent] = useState<Intent | null>(profile.intent);
    const [trade, setTrade] = useState(profile.trade_id);
    const [market, setMarket] = useState(profile.market_id);
    const headline = useRef(profile.headline ?? '');
    const [shown, setShown] = useState(headline.current);
    const offers = intent !== 'find';
    const leagues = ownLeagues(options, profile, admin);
    const fits = (tradeId: string | null, slug: string) => { const scope = options.trades.find(item => item.id === tradeId)?.scope; return !scope || scope === 'all' || scope === scopeOf(slug); };
    const trades = options.trades.filter(item => item.scope === 'all' || leagues.some(league => scopeOf(league.slug) === item.scope));
    const areas: PickerGroup[] = leagues.filter(league => !offers || fits(trade, league.slug)).map(league => ({ title: league.name, options: options.markets.filter(item => item.group_id === league.id) }));
    const chooseTrade = (id: string) => {
        touch(); setTrade(id);
        const home = leagues.find(league => options.markets.some(item => item.id === market && item.group_id === league.id));
        if (home && !fits(id, home.slug)) setMarket(null);
    };
    const submit = () => {
        const line = headline.current.trim();
        if (!intent) return fail('Choose what you are here for.');
        if (offers && !trade) return fail('Choose your trade.');
        if (!market) return fail('Choose your main area.');
        if (!line) return fail(offers ? 'Say what you offer, in one line.' : 'Say what you are looking for, in one line.');
        void save(() => saveListing({ intent, trade: offers ? trade : null, market, headline: line }));
    };
    return (
        <Part title="Your listing" note={profile.headline && profile.area ? (offers ? 'Your listing is live in the directory.' : 'Members see this on your profile.') : 'Fill this in, so members can find you.'} state={state} onSave={submit}>
            <View style={styles.chips}>{INTENTS.map(item => <Chip key={item.value} label={item.label} selected={intent === item.value} onPress={() => { touch(); setIntent(item.value); }} />)}</View>
            <Field label={offers ? 'What you offer, in one line' : 'What you are looking for, in one line'} hint={`${shown.length} of 120. No links here.`} value={shown} onChangeText={text => { headline.current = text; setShown(text); touch(); }} maxLength={120} placeholder={offers ? 'Short films for local cafés and shops' : 'A film for my café opening'} />
            {offers && <Picker label="Trade" placeholder="Choose a trade" groups={[{ options: trades }]} value={trade ? [trade] : []} onChange={([id]) => chooseTrade(id)} />}
            <Picker label="Main area" placeholder={leagues.length ? 'Choose an area' : 'Join a league first'} groups={areas} value={market ? [market] : []} onChange={([id]) => { touch(); setMarket(id); }} />
        </Part>
    );
}

function ContactPart({ profile }: { profile: BusinessProfile }) {
    const { state, touch, fail, save } = useSaving(profile.user_id);
    const start = { phone: profile.contacts?.phone ?? '', email: profile.contacts?.email ?? '', whatsapp: profile.contacts?.whatsapp ?? '', messenger: profile.contacts?.messenger ?? '' };
    const value = useRef(start);
    const [shown, setShown] = useState(start);
    const change = (key: keyof typeof start) => (text: string) => { value.current = { ...value.current, [key]: text }; setShown(value.current); touch(); };
    const submit = () => {
        const { phone, email } = value.current;
        const whatsapp = toWhatsApp(value.current.whatsapp);
        const messenger = toMessengerLink(value.current.messenger);
        if (phone.trim() && !/^[+(]?[0-9][0-9 ().-]{5,23}$/.test(phone.trim())) return fail('Enter a phone number with digits, like (305) 555-0134.');
        if (email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return fail('Check the email address.');
        if (whatsapp === null) return fail('Start your WhatsApp number with + and the country code.');
        if (messenger === null) return fail('Enter your Messenger name, or a link that starts with m.me.');
        void save(() => saveContactMethods({ phone: phone.trim(), email: email.trim(), whatsapp, messenger }));
    };
    return (
        <Part title="How members reach you" note={profile.intent === 'find' || !profile.intent ? 'Only you can see these while you look for services. Members reach you by chat.' : 'Approved members see these on your profile. Leave empty what you do not want to share.'} state={state} onSave={submit}>
            <Field label="Phone" value={shown.phone} onChangeText={change('phone')} keyboardType="phone-pad" autoComplete="tel" maxLength={25} placeholder="(305) 555-0134" />
            <Field label="Email" value={shown.email} onChangeText={change('email')} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" maxLength={254} placeholder="you@example.com" />
            <Field label="WhatsApp, with the country code" value={shown.whatsapp} onChangeText={change('whatsapp')} keyboardType="phone-pad" maxLength={25} placeholder="+1 305 555 0134" />
            <Field label="Messenger name or link" value={shown.messenger} onChangeText={change('messenger')} autoCapitalize="none" autoCorrect={false} maxLength={200} placeholder="your.name" />
        </Part>
    );
}

function FullPart({ profile, options, admin }: { profile: BusinessProfile; options: Choices; admin: boolean }) {
    const full = profile.full!;
    const { colors } = useTheme();
    const { state, touch, fail, save } = useSaving(profile.user_id);
    const start = { bio: full.bio ?? '', website: full.website ?? '', ...Object.fromEntries(SOCIAL_SITES.map(site => [site, full.social_links[site] ?? ''])) } as Record<'bio' | 'website' | SocialSite, string>;
    const value = useRef(start);
    const [shown, setShown] = useState(start);
    const [areas, setAreas] = useState(full.areas.map(area => area.id));
    const [photos, setPhotos] = useState(full.photos);
    const [sending, setSending] = useState<string | null>(null);
    const [photoError, setPhotoError] = useState<string | null>(null);
    // Photos sent here but never saved, and saved ones taken off, are deleted.
    const kept = useRef(full.photos);
    const sent = useRef<string[]>([]);
    useEffect(() => () => { for (const marker of sent.current) if (!kept.current.includes(marker)) void deleteUpload(marker); }, []);
    const change = (key: keyof typeof start) => (text: string) => { value.current = { ...value.current, [key]: text }; setShown(value.current); touch(); };
    const groups: PickerGroup[] = ownLeagues(options, profile, admin).map(league => ({ title: league.name, options: options.markets.filter(item => item.group_id === league.id && item.id !== profile.market_id) }));

    async function add() {
        const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: MAX_PHOTOS - photos.length, orderedSelection: true, quality: 1 });
        if (picked.canceled) return;
        touch();
        setPhotoError(null);
        try {
            const list = picked.assets.slice(0, MAX_PHOTOS - photos.length);
            for (const [i, asset] of list.entries()) {
                setSending(`Sending photo ${i + 1} of ${list.length}`);
                const { key } = await uploadPhoto(asset.uri, 'business', 1800);
                sent.current.push(`private:${key}`);
                setPhotos(old => [...old, `private:${key}`]);
            }
        } catch (error) { setPhotoError((error as Error).message); } finally { setSending(null); }
    }
    const submit = () => {
        const links: Partial<Record<SocialSite, string>> = {};
        for (const site of SOCIAL_SITES) {
            const link = toSocialLink(site, value.current[site]);
            if (link === null) return fail(`Check your ${SOCIAL_LABEL[site]} name or link.`);
            if (link) links[site] = link;
        }
        const website = value.current.website.trim() ? toHttps(value.current.website) : null;
        if (value.current.website.trim() && !website) return fail('Check the website address.');
        void save(async () => {
            await saveFullProfile({ bio: value.current.bio.trim(), areas, photos, links, website: profile.can_have_website ? website?.href ?? '' : '' });
            for (const marker of [...kept.current, ...sent.current]) if (!photos.includes(marker)) void deleteUpload(marker);
            kept.current = photos;
            sent.current = [];
        });
    };
    return (
        <Part title="Your full profile" note="Open to every member." state={{ ...state, busy: state.busy || Boolean(sending) }} onSave={submit}>
            <Field label="About you and your work" value={shown.bio} onChangeText={change('bio')} multiline maxLength={2000} hint={profile.can_have_website ? undefined : 'Leave links out of this.'} />
            <View style={{ gap: 10 }}>
                <Txt v="small">Photos of your work, {photos.length} of {MAX_PHOTOS}</Txt>
                <View style={styles.photos}>
                    {photos.map((marker, i) => (
                        <View key={marker}>
                            <Photo url={marker} accessibilityLabel={`Work photo ${i + 1}`} style={styles.photo} />
                            <Pressable accessibilityRole="button" accessibilityLabel={`Remove work photo ${i + 1}`} onPress={() => { touch(); setPhotos(old => old.filter(item => item !== marker)); }} style={styles.remove}><View style={styles.dot}><X size={16} strokeWidth={2.4} color={HONEST.starlight} /></View></Pressable>
                        </View>
                    ))}
                    {photos.length < MAX_PHOTOS && <Pressable accessibilityRole="button" accessibilityLabel="Add work photos" disabled={Boolean(sending)} onPress={() => void add()} style={[styles.photo, styles.add]}>{sending ? <ActivityIndicator color={colors.accent} /> : <ImagePlus size={24} strokeWidth={1.6} color={colors.muted} />}</Pressable>}
                </View>
                {sending && <Txt v="small" color="muted" accessibilityLiveRegion="polite">{sending}</Txt>}
                <ErrorText>{photoError}</ErrorText>
            </View>
            <Picker label="Also works in" placeholder="Up to 5 more areas" groups={groups} value={areas} onChange={next => { touch(); setAreas(next); }} max={MAX_AREAS} />
            {profile.can_have_website && <Field label="Website" value={shown.website} onChangeText={change('website')} keyboardType="url" autoCapitalize="none" autoCorrect={false} maxLength={300} placeholder="yourbusiness.com" />}
            {SOCIAL_SITES.map(site => <Field key={site} label={SOCIAL_LABEL[site]} value={shown[site]} onChangeText={change(site)} autoCapitalize="none" autoCorrect={false} maxLength={300} placeholder="Name or link" />)}
        </Part>
    );
}

export default function EditProfile() {
    const { me, userId, refresh } = useSession();
    const { colors } = useTheme();
    const [sending, setSending] = useState(false);
    const profile = useQuery({ queryKey: ['business', userId], queryFn: () => businessProfile(userId!), enabled: Boolean(userId), refetchOnWindowFocus: false });
    const { data: options } = useQuery({ queryKey: ['choices'], queryFn: choices, staleTime: 60 * 60_000 });
    const { data: progress } = useQuery({ queryKey: ['unlock'], queryFn: unlockProgress, enabled: profile.data?.full_profile === false });
    const admin = ['admin', 'superadmin'].includes(me?.role ?? '');

    async function changePhoto() {
        const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 });
        if (picked.canceled || !userId) return;
        setSending(true);
        try {
            const { url } = await uploadPhoto(picked.assets[0].uri, `avatars/${userId}`, 640);
            await setAvatar(userId, url);
            await refresh();
            void queryClient.invalidateQueries({ queryKey: ['member', userId] });
        } catch (error) { Alert.alert('Your photo was not changed', (error as Error).message); } finally { setSending(false); }
    }

    return (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.bg }}>
            <Sky strength={0.5} seed={51} />
            <TopBar title="My profile" />
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingBottom: 60, gap: 36 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                    <Pressable accessibilityRole="button" accessibilityLabel="Change your photo" disabled={sending} onPress={() => void changePhoto()}>
                        <Avatar name={me?.display_name ?? ''} url={me?.avatar_url} size={84} />
                        <View style={[styles.camera, { borderColor: colors.bg, backgroundColor: colors.accent }]}>{sending ? <ActivityIndicator size="small" color={colors.onAccent} /> : <Camera size={16} strokeWidth={2} color={colors.onAccent} />}</View>
                    </Pressable>
                    <View style={{ flex: 1 }}><Txt v="title" style={{ fontSize: 30, lineHeight: 38 }}>{me?.display_name}</Txt><Pressable accessibilityRole="button" onPress={() => router.push(`/member/${userId}`)} style={{ minHeight: 44, justifyContent: 'center' }}><Txt v="small" color="accentText">See it as others do</Txt></Pressable></View>
                </View>
                {!profile.data || !options ? (
                    profile.isPending || !profile.isError ? <ActivityIndicator color={colors.accent} /> : <View style={{ gap: 16 }}><Txt color="muted">Your profile could not be loaded. Check your connection.</Txt><Button title="Try again" kind="secondary" onPress={() => void profile.refetch()} /></View>
                ) : <>
                    <ListingPart profile={profile.data} options={options} admin={admin} />
                    <ContactPart profile={profile.data} />
                    {profile.data.full ? <FullPart profile={profile.data} options={options} admin={admin} /> : <LockedProfile name="" own progress={progress ?? null} />}
                </>}
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    photos: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    photo: { width: 104, height: 104, borderRadius: 16 },
    add: { alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderStyle: 'dashed', borderColor: `${HONEST.gold}66` },
    remove: { position: 'absolute', right: 0, top: 0, width: 44, height: 44, alignItems: 'flex-end', padding: 6 },
    dot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: `${HONEST.voidDeep}cc` },
    camera: { position: 'absolute', right: -4, bottom: -2, width: 34, height: 34, borderRadius: 17, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
});
