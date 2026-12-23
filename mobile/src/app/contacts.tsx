import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useStill } from '@/game/settings';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { businessProfile, saveContact, savedContacts, type SavedContact } from '@/api/business';
import { queryClient } from '@/api/query';
import { constellation, MOST_STARS, type Place } from '@/features/contacts/sky';
import { toggleStar } from '@/features/contacts/useStar';
import { place } from '@/features/directory/ListingRow';
import { tap } from '@/game/haptics';
import { useSession } from '@/session/SessionProvider';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { HONEST, SPRING_REWARD } from '@/theme/tokens';
import { Avatar } from '@/ui/Avatar';
import { Button } from '@/ui/Button';
import { Lock, MessageCircle, Phone, Plus, Star } from '@/ui/icons';
import { IconButton } from '@/ui/IconButton';
import { Sky } from '@/ui/Sky';
import { TopBar } from '@/ui/TopBar';
import { Txt } from '@/ui/Txt';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const LONG = 2400;

function Friend({ who, at, on, onPress }: { who: SavedContact; at: Place; on: boolean; onPress: () => void }) {
    const still = useStill();
    const grow = useAnimatedStyle(() => ({ transform: [{ scale: still ? 1 : withSpring(on ? 1.12 : 0.92, SPRING_REWARD) }] }));
    return (
        <Animated.View style={[{ position: 'absolute', left: at.x - 55, top: at.y - 33, width: 110 }, grow]}>
            <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${who.display_name}${place(who) ? `, ${place(who)}` : ''}`} onPress={onPress} style={{ alignItems: 'center', gap: 4 }}>
                <Avatar name={who.display_name} url={who.avatar_url} size={62} />
                <Txt numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ fontFamily: FONT.bold, fontSize: 14, lineHeight: 18 }}>{who.display_name.split(' ')[0]}</Txt>
                {who.trade && <Txt numberOfLines={1} maxFontSizeMultiplier={1.2} color="muted" style={{ fontSize: 12, lineHeight: 15 }}>{who.trade}</Txt>}
            </Pressable>
        </Animated.View>
    );
}

/** The chosen contact: message, call, and a note only you can read. It saves itself. */
function Note({ who }: { who: SavedContact }) {
    const { colors, mode } = useTheme();
    const { bottom } = useSafeAreaInsets();
    const [note, setNote] = useState(who.note ?? '');
    const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');
    const typed = useRef(who.note ?? '');
    const stored = useRef(who.note ?? '');
    const { data: business } = useQuery({ queryKey: ['business', who.user_id], queryFn: () => businessProfile(who.user_id) });
    const phone = business?.contacts?.phone;

    const save = useRef(async () => {
        const text = typed.current;
        if (text.trim() === stored.current.trim()) return;
        setState('saving');
        try {
            await saveContact(who.user_id, text);
            stored.current = text;
            queryClient.setQueryData<SavedContact[]>(['contacts'], old => old?.map(item => (item.user_id === who.user_id ? { ...item, note: text.trim() || null } : item)));
            setState('saved');
        } catch { setState('failed'); }
    });
    useEffect(() => { const timer = setTimeout(() => void save.current(), 900); return () => clearTimeout(timer); }, [note]);
    // Moving to someone else, or away, must not lose the last words.
    useEffect(() => { const last = save.current; return () => void last(); }, []);

    return (
        <View style={[styles.sheet, { backgroundColor: colors.surface, paddingBottom: Math.max(bottom, 14) + 8 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Pressable accessibilityRole="button" accessibilityLabel={`Open ${who.display_name}'s profile`} onPress={() => router.push(`/member/${who.user_id}`)} style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}><Txt v="section" numberOfLines={1}>{who.display_name}</Txt></Pressable>
                {phone && <IconButton icon={Phone} label="Call" size={20} color={colors.accentText} onPress={() => void Linking.openURL(`tel:${phone.replace(/[^\d+]/g, '')}`).catch(() => undefined)} />}
                <IconButton icon={MessageCircle} label="Message" size={20} color={colors.accentText} onPress={() => router.push(`/messages/${who.user_id}`)} />
                <IconButton icon={Star} label="Remove from saved" size={20} color={HONEST.gold} onPress={() => toggleStar({ user_id: who.user_id, name: who.display_name, saved: true })} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Lock size={14} color={colors.muted} />
                <Txt v="small" color="muted" style={{ flex: 1 }}>Private note</Txt>
                <Txt v="small" color={state === 'failed' ? 'error' : 'muted'} accessibilityLiveRegion="polite">{{ idle: '', saving: 'Saving', saved: 'Saved', failed: 'Not saved yet' }[state]}</Txt>
            </View>
            <TextInput accessibilityLabel={`Private note about ${who.display_name}`} placeholder="Where you met, what they are good at, when to call" placeholderTextColor={colors.faint} keyboardAppearance={mode === 'night' ? 'dark' : 'light'} selectionColor={colors.accent}
                defaultValue={who.note ?? ''} onChangeText={text => { typed.current = text; setNote(text); setState('idle'); }} onBlur={() => void save.current()} multiline maxLength={2000} maxFontSizeMultiplier={1.4} style={[styles.note, { color: colors.text, backgroundColor: colors.bg, borderColor: colors.border }]} />
        </View>
    );
}

export default function Contacts() {
    const { open } = useLocalSearchParams<{ open?: string }>();
    const { me } = useSession();
    const { colors } = useTheme();
    const { width } = useWindowDimensions();
    const still = useStill();
    const [picked, setPicked] = useState<string | null>(open ?? null);
    const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
    const { data, isPending, isError, refetch } = useQuery({ queryKey: ['contacts'], queryFn: savedContacts });
    // Someone just saved, or chosen in the list, always has a place in the sky.
    const all = data ?? [];
    const stars = all.slice(0, MOST_STARS);
    const chosen = all.find(item => item.user_id === picked) ?? all[0];
    const map = constellation(stars.length, Math.min(width, 460));
    const drawn = useSharedValue(still ? 1 : 0);
    useEffect(() => { if (stars.length) drawn.value = still ? 1 : withTiming(1, { duration: 2200, easing: Easing.out(Easing.cubic) }); }, [drawn, stars.length, still]);
    const line = useAnimatedProps(() => ({ strokeDashoffset: LONG * (1 - drawn.value) }));
    const pick = (id: string) => { tap(); setPicked(id); };
    return (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.bg }}>
            <Sky strength={1} seed={63} />
            <TopBar right={<IconButton icon={Plus} label="Find people" color={colors.accentText} onPress={() => router.navigate('/directory')} />} />
            <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 24 }}>
                <View style={{ paddingHorizontal: 20, gap: 4 }}>
                    <Txt v="title" accessibilityRole="header">Your constellation</Txt>
                    {all.length > 0 && <Txt color="muted">{all.length === 1 ? 'One person you trust.' : `${all.length} people you trust.`} Only you can see this.</Txt>}
                </View>
                {isPending ? <ActivityIndicator color={colors.accent} style={{ margin: 40 }} /> : !all.length ? (
                    <View style={{ padding: 20, gap: 16 }}>
                        <Txt v="lead" color="muted">{isError ? 'Your contacts could not be loaded. Check your connection.' : 'Save the people you trust with the star on their profile. They become your own sky, with a private note on each.'}</Txt>
                        <Button title={isError ? 'Try again' : 'Open the directory'} kind="secondary" onPress={isError ? () => void refetch() : () => router.navigate('/directory')} />
                    </View>
                ) : <>
                    <View style={{ width: Math.min(width, 460), height: Math.min(width, 460) * (all.length < 3 ? 0.68 : 1.03), alignSelf: 'center' }}>
                        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}><AnimatedPath d={map.line} fill="none" stroke={HONEST.gold} strokeOpacity={0.55} strokeWidth={1.2} strokeDasharray={[LONG, 9999]} animatedProps={line} /></Svg>
                        <View style={{ position: 'absolute', left: map.middle.x - 26, top: map.middle.y - 26 }}><Avatar name={me?.display_name ?? ''} url={me?.avatar_url} size={52} /></View>
                        {stars.map((who, i) => <Friend key={who.user_id} who={who} at={map.stars[i]} on={who === chosen} onPress={() => pick(who.user_id)} />)}
                    </View>
                    {all.length > MOST_STARS && (
                        <View style={{ paddingHorizontal: 20 }}>
                            <Txt v="section" accessibilityRole="header">And {all.length - MOST_STARS} more</Txt>
                            {all.slice(MOST_STARS).map(who => (
                                <Pressable key={who.user_id} accessibilityRole="button" accessibilityState={{ selected: who === chosen }} onPress={() => pick(who.user_id)} style={[styles.more, { borderColor: colors.border }]}>
                                    <Avatar name={who.display_name} url={who.avatar_url} size={44} />
                                    <View style={{ flex: 1 }}><Txt v="strong">{who.display_name}</Txt>{Boolean(place(who)) && <Txt v="small" color="muted">{place(who)}</Txt>}</View>
                                </Pressable>
                            ))}
                        </View>
                    )}
                </>}
            </ScrollView>
            {chosen && <Note key={chosen.user_id} who={chosen} />}
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    sheet: { paddingHorizontal: 20, paddingTop: 14, gap: 8, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderTopWidth: 1, borderColor: `${HONEST.gold}59` },
    note: { minHeight: 84, maxHeight: 150, borderRadius: 16, borderWidth: 1, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, fontFamily: FONT.body, fontSize: 16, lineHeight: 23, textAlignVertical: 'top' },
    more: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 68, borderBottomWidth: StyleSheet.hairlineWidth },
});
