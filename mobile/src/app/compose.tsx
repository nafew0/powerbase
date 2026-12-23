import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createPost, onePost, saved, updatePost } from '@/api/feed';
import { listLeagues } from '@/api/leagues';
import { sayError } from '@/api/errors';
import { queryClient } from '@/api/query';
import { uploadPhoto } from '@/api/upload';
import { useGameActions } from '@/game/GameProvider';
import { holdRewards } from '@/game/useRewards';
import { fromTyped, hasFormatting, toPlain } from '@/lib/html';
import { useSession } from '@/session/SessionProvider';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { HONEST } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Chip } from '@/ui/Chip';
import { ErrorText } from '@/ui/ErrorText';
import { ImagePlus, X } from '@/ui/icons';
import { IconButton } from '@/ui/IconButton';
import { Sky } from '@/ui/Sky';
import { goBack } from '@/ui/TopBar';
import { Txt } from '@/ui/Txt';

interface Draft { league: string | null; title: string; body: string }
interface Picked { uri: string; key?: string; league?: string }
const MAX_PHOTOS = 4;

export default function Compose() {
    const { edit, league: preset, name: presetName } = useLocalSearchParams<{ edit?: string; league?: string; name?: string }>();
    const { userId } = useSession();
    const { colors, mode } = useTheme();
    const insets = useSafeAreaInsets();
    const { width, height } = useWindowDimensions();
    const { remember } = useGameActions();
    // This page covers the points, so what a post earns plays once it is gone.
    useEffect(() => { const release = holdRewards(); return () => { setTimeout(release, 500); }; }, []);
    const [draft, setDraft] = useState<Draft>({ league: preset ?? null, title: '', body: '' });
    const [photos, setPhotos] = useState<Picked[]>([]);
    const [ready, setReady] = useState(false);
    const [busy, setBusy] = useState(false);
    const [progress, setProgress] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const sent = useRef(false);
    // The fields keep their own text (see useOwnText); this is the newest copy of it.
    const typed = useRef(draft);
    const change = (next: Draft) => { typed.current = next; setDraft(next); };

    const { data: leagues } = useQuery({ queryKey: ['leagues'], queryFn: () => listLeagues(userId!), enabled: Boolean(userId), staleTime: 5 * 60_000 });
    const { data: editing, isError: missing } = useQuery({ queryKey: ['edit', edit], queryFn: () => onePost(edit!), enabled: Boolean(edit), gcTime: 0 });
    const mine = leagues?.filter(item => item.joined) ?? [];
    const league = draft.league ?? mine[0]?.id ?? null;
    const formatted = Boolean(editing && hasFormatting(editing.content));
    const unchanged = Boolean(editing && draft.title.trim() === (editing.title ?? '') && draft.body === toPlain(editing.content));

    // Start from the post being edited, or from an unfinished draft.
    useEffect(() => {
        if (edit) {
            if (!editing) return;
            change({ league: editing.league.id, title: editing.title ?? '', body: toPlain(editing.content) });
            return setReady(true);
        }
        void saved.read<Draft>('draft').then(old => {
            if (old) change({ ...old, league: preset ?? old.league ?? null });
            setReady(true);
        });
    }, [edit, editing, preset]);
    useEffect(() => {
        if (edit || !ready || sent.current) return;
        const timer = setTimeout(() => (draft.title || draft.body ? saved.write('draft', draft) : saved.remove('draft')), 400);
        return () => clearTimeout(timer);
    }, [draft, edit, ready]);

    const set = (next: Partial<Draft>) => { setError(null); change({ ...typed.current, ...next }); };
    async function pick() {
        const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: MAX_PHOTOS - photos.length, orderedSelection: true, quality: 1 });
        if (!picked.canceled) setPhotos(old => [...old, ...picked.assets.map(asset => ({ uri: asset.uri }))].slice(0, MAX_PHOTOS));
    }

    async function send() {
        const { title, body } = typed.current;
        if (busy || !body.trim() || !league || unchanged) return;
        const html = fromTyped(body);
        if (html.length > 10_000) return setError('This is too long for one post. Shorten it a little.');
        setBusy(true);
        setError(null);
        try {
            if (edit) {
                await updatePost(edit, title, html);
            } else {
                const keys: string[] = [];
                for (const [i, photo] of photos.entries()) {
                    // A photo sent before a failed try is not sent twice.
                    if (photo.key && photo.league === league) { keys.push(photo.key); continue; }
                    const say = (part: number) => setProgress(`Sending photo ${i + 1} of ${photos.length}, ${Math.round(part * 100)}%`);
                    say(0);
                    const { key } = await uploadPhoto(photo.uri, `groups/${league}/posts`, 1800, say);
                    keys.push(key);
                    setPhotos(old => old.map(item => (item.uri === photo.uri ? { ...item, key, league } : item)));
                }
                setProgress(null);
                await createPost({ group: league, title, html, photos: keys });
                sent.current = true;
                await saved.remove('draft');
            }
            void queryClient.invalidateQueries({ queryKey: ['feed'] });
            if (edit) void queryClient.invalidateQueries({ queryKey: ['post', edit] });
            goBack();
            if (!edit) setTimeout(() => remember({ x: width / 2, y: height - insets.bottom - 60 }), 400);
        } catch (e) {
            if (__DEV__) console.warn('Post', e);
            setError(sayError(e, (e as Error).message?.startsWith('You can') ? (e as Error).message : 'Your post was not sent. It is saved here, so you can try again.'));
        } finally { setBusy(false); setProgress(null); }
    }

    const input = { placeholderTextColor: colors.faint, keyboardAppearance: mode === 'night' ? 'dark' as const : 'light' as const, selectionColor: colors.accent, editable: !busy };
    return (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.bg }}>
            <Sky strength={0.7} seed={14} />
            <View style={[styles.top, { paddingTop: insets.top + 2 }]}>
                <IconButton icon={X} label="Close" color={colors.muted} onPress={goBack} />
                <Txt v="strong" accessibilityRole="header">{edit ? 'Edit post' : 'New post'}</Txt>
                <View style={{ width: 44 }} />
            </View>
            {!ready ? <View style={{ padding: 32 }}>{missing || editing === null ? <Txt color="muted">This post could not be opened.</Txt> : <ActivityIndicator color={colors.accent} />}</View> : <>
                <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
                    {!edit && (presetName
                        // A classroom: its discussion has one place to post.
                        ? <Txt color="muted">Posting to {presetName}</Txt>
                        : mine.length > 1
                        ? <View style={styles.chips}>{mine.map(item => <Chip key={item.id} label={item.name} selected={item.id === league} onPress={() => set({ league: item.id })} />)}</View>
                        : <Txt color="muted">{mine[0] ? `Posting to ${mine[0].name}` : leagues ? 'Join a league first, then you can post.' : ''}</Txt>)}
                    {formatted ? <Txt color="muted">This post has headings, links or lists made on the web. Edit it there, so nothing is lost.</Txt> : <>
                        <TextInput {...input} accessibilityLabel="Title, optional" placeholder="Give it a title" defaultValue={draft.title} onChangeText={title => set({ title })} maxLength={200} multiline submitBehavior="blurAndSubmit" maxFontSizeMultiplier={1.3} style={[styles.title, { color: colors.text }]} />
                        <TextInput {...input} accessibilityLabel="Your post" placeholder="What did you learn, need or finish today?" defaultValue={draft.body} onChangeText={body => set({ body })} maxLength={9000} multiline autoFocus={!edit} scrollEnabled={false} maxFontSizeMultiplier={1.5} style={[styles.text, { color: colors.text }]} />
                    </>}
                    {!edit && (
                        <View style={styles.photos}>
                            {photos.map(photo => (
                                <View key={photo.uri}>
                                    <Image source={photo.uri} contentFit="cover" style={styles.photo} accessibilityLabel="Chosen photo" />
                                    <Pressable accessibilityRole="button" accessibilityLabel="Remove photo" disabled={busy} onPress={() => setPhotos(old => old.filter(item => item.uri !== photo.uri))} style={styles.remove}><View style={styles.removeDot}><X size={16} strokeWidth={2.4} color={HONEST.starlight} /></View></Pressable>
                                </View>
                            ))}
                            {photos.length < MAX_PHOTOS && <Pressable accessibilityRole="button" accessibilityLabel="Add photos" disabled={busy} onPress={() => void pick()} style={[styles.photo, styles.add]}><ImagePlus size={24} strokeWidth={1.6} color={colors.muted} /><Txt v="small" color="muted">Add photo</Txt></Pressable>}
                        </View>
                    )}
                </ScrollView>
                <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) + 4 }]}>
                    <ErrorText>{error}</ErrorText>
                    {progress && <Txt v="small" color="muted" accessibilityLiveRegion="polite">{progress}</Txt>}
                    {!formatted && <Button title={edit ? 'Save' : 'Post'} busy={busy} disabled={!draft.body.trim() || !league || unchanged} onPress={() => void send()} />}
                </View>
            </>}
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8 },
    body: { padding: 20, paddingTop: 10, gap: 12 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    title: { fontFamily: FONT.display, fontSize: 30, lineHeight: 38, paddingVertical: 6 },
    text: { fontFamily: FONT.body, fontSize: 17, lineHeight: 27, minHeight: 110, textAlignVertical: 'top' },
    photos: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    photo: { width: 104, height: 104, borderRadius: 16 },
    add: { alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1.5, borderStyle: 'dashed', borderColor: `${HONEST.gold}66` },
    remove: { position: 'absolute', right: 0, top: 0, width: 44, height: 44, alignItems: 'flex-end', padding: 6 },
    removeDot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: `${HONEST.voidDeep}cc` },
    footer: { paddingHorizontal: 20, paddingTop: 8, gap: 8 },
});
