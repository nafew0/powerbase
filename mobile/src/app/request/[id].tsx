import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { expressInterest, withdrawInterest, type BuyerRequest, type ProviderRequest, type RequestBase, type RequestMember } from '@/api/requests';
import { waysToReach } from '@/features/profile/contact';
import { Marks } from '@/features/profile/Marks';
import { HolderRing } from '@/features/requests/HolderRing';
import { reloadRequests, useRequest } from '@/features/requests/useRequests';
import { CloseSheet, FollowUp } from '@/features/requests/WithWhom';
import { buyerLine, dayTime, providerLine, timeline } from '@/features/requests/words';
import { rewardHaptic, tap } from '@/game/haptics';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { HONEST } from '@/theme/tokens';
import { Avatar } from '@/ui/Avatar';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { Check, ChevronRight } from '@/ui/icons';
import { Sky } from '@/ui/Sky';
import { Spark } from '@/ui/Spark';
import { TopBar } from '@/ui/TopBar';
import { Txt } from '@/ui/Txt';
import { useKeyboardHeight } from '@/ui/useKeyboardHeight';
import { usePull } from '@/ui/usePull';

const NOTE = 300;

/** The need in the member's own words: large when it is short. */
function Head({ request, children }: { request: RequestBase; children?: ReactNode }) {
    const short = request.details.length <= 90;
    return (
        <View style={{ gap: 10 }}>
            {children}
            <Txt v={short ? 'title' : 'lead'} accessibilityRole="header">{request.details}</Txt>
            <Txt color="muted">{request.trade}, {request.area}. Sent {dayTime(request.created_at)}</Txt>
        </View>
    );
}

/** One provider: who they are, what they wrote, and every way to reach them. */
function Person({ person, note, mark }: { person: RequestMember; note?: string; mark?: string | null }) {
    const { colors, mode } = useTheme();
    const first = person.display_name.split(' ')[0];
    const ways = waysToReach(person.contacts);
    return (
        <View style={[styles.person, { backgroundColor: colors.surface }]}>
            {mode === 'night' && <LinearGradient colors={[HONEST.nebulaDeep, HONEST.void2]} locations={[0, 0.7]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />}
            {mark && <Txt v="small" color="accentText" style={{ fontFamily: FONT.bold }}>{mark}</Txt>}
            <Pressable accessibilityRole="button" accessibilityLabel={`${person.display_name}'s profile`} onPress={() => { tap(); router.push(`/member/${person.user_id}`); }} style={styles.who}>
                <Avatar name={person.display_name} url={person.avatar_url} size={56} />
                <View style={{ flex: 1, gap: 2 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Txt v="strong" numberOfLines={1} style={{ fontSize: 17, flexShrink: 1 }}>{person.display_name}</Txt><Marks of={person} /></View>
                    <Txt v="small" color="muted">{[person.trade, person.area].filter(Boolean).join(', ')}</Txt>
                </View>
                <ChevronRight size={20} color={colors.faint} />
            </Pressable>
            {note && <Txt v="section" style={{ fontSize: 20, lineHeight: 28 }}>“{note}”</Txt>}
            <Button title={`Message ${first}`} onPress={() => router.push(`/messages/${person.user_id}`)} />
            {ways.length > 0 && (
                <View style={{ flexDirection: 'row', gap: 6 }}>
                    {ways.map(({ label, icon: Icon, href }) => (
                        <Pressable key={label} accessibilityRole="button" accessibilityLabel={`${label} ${first}`} onPress={() => { tap(); void Linking.openURL(href).catch(() => undefined); }} style={({ pressed }) => [styles.way, { opacity: pressed ? 0.6 : 1 }]}>
                            <Icon size={21} strokeWidth={1.7} color={colors.accentText} /><Txt v="small" color="muted" numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ fontSize: 12, lineHeight: 16 }}>{label}</Txt>
                        </Pressable>
                    ))}
                </View>
            )}
        </View>
    );
}

function Timeline({ request }: { request: BuyerRequest }) {
    const { colors } = useTheme();
    return (
        <View style={{ gap: 14 }}>
            <Txt v="section" accessibilityRole="header">What happens next</Txt>
            {timeline(request).map(({ text, state }) => (
                <View key={text} accessible accessibilityLabel={`${state === 'done' ? 'Done: ' : ''}${text}`} style={{ flexDirection: 'row', gap: 14 }}>
                    <View style={{ width: 26, height: 26, alignItems: 'center', justifyContent: 'center' }}>{state === 'done' ? <Check size={20} strokeWidth={2.4} color={colors.good} /> : state === 'now' ? <Spark size={24} /> : <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.faint }} />}</View>
                    <Txt color={state === 'later' ? 'muted' : 'text'} style={{ flex: 1, paddingTop: 1 }}>{text}</Txt>
                </View>
            ))}
        </View>
    );
}

function Buyer({ request }: { request: BuyerRequest }) {
    const [closing, setClosing] = useState(false);
    const { colors } = useTheme();
    const open = request.status === 'open';
    const { recommendation } = request;
    const by = recommendation && `Recommended by ${recommendation.recommended_by ?? 'the team'}`;
    // Someone both recommended and interested gets one card, on top.
    const both = request.interested.find(person => person.user_id === recommendation?.user_id);
    const people = both ? [both, ...request.interested.filter(person => person !== both)] : request.interested;
    const holder = request.holder?.display_name.split(' ')[0] ?? 'the badge holder';
    return (
        <>
            <Head request={request} />
            {request.follow_up && <FollowUp key={request.follow_up} request={request} />}
            {request.with_holder ? <View style={{ alignItems: 'center', marginVertical: -6 }}><HolderRing large opensAt={request.opens_at}>{`left for ${holder} before it opens to everyone`}</HolderRing></View> : <Txt v="strong" accessibilityLiveRegion="polite">{buyerLine(request)}</Txt>}
            {recommendation && !both && <View style={{ gap: 14 }}><Txt v="section" accessibilityRole="header">{by}</Txt><Person person={recommendation} /></View>}
            {(open || people.length > 0) && (
                <View style={{ gap: 14 }}>
                    <Txt v="section" accessibilityRole="header">Interested</Txt>
                    {people.length ? people.map(person => <Person key={person.user_id} person={person} note={person.note} mark={person === both ? by : null} />) : <Txt color="muted">No one yet. We tell you the moment someone answers, with their note and how to reach them.</Txt>}
                </View>
            )}
            {open && <Timeline request={request} />}
            {open && <Pressable accessibilityRole="button" onPress={() => { tap(); setClosing(true); }} style={{ minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start' }}><Txt v="strong" style={{ color: colors.error }}>Close this request</Txt></Pressable>}
            <CloseSheet request={request} open={closing} onClose={() => setClosing(false)} />
        </>
    );
}

function Provider({ request }: { request: ProviderRequest }) {
    const { colors } = useTheme();
    const mine = request.my_interest;
    const [editing, setEditing] = useState(false);
    const [note, setNote] = useState(mine?.note ?? '');
    const [busy, setBusy] = useState(false);
    const first = request.buyer.display_name.split(' ')[0];
    const run = async (work: () => Promise<void>, done?: () => void) => {
        setBusy(true);
        try { await work(); setEditing(false); done?.(); } catch (error) { Alert.alert('That did not work', (error as Error).message); }
        // Also after an error: the request may have closed in the meantime.
        await reloadRequests();
        setBusy(false);
    };
    const withdraw = () => Alert.alert('Take back your answer?', `${first} no longer sees your note or your card.`, [
        { text: 'Keep it', style: 'cancel' },
        { text: 'Take it back', style: 'destructive', onPress: () => void run(() => withdrawInterest(request.id), () => setNote('')) },
    ]);
    return (
        <>
            <Head request={request}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 }}><Avatar name={request.buyer.display_name} url={request.buyer.avatar_url} size={44} /><View><Txt v="strong">{request.buyer.display_name}</Txt><Txt v="small" color="muted">is looking for</Txt></View></View>
            </Head>
            {request.with_holder ? <View style={{ alignItems: 'center', marginVertical: -6 }}><HolderRing large opensAt={request.opens_at}>only you can see this until then</HolderRing></View> : <Txt v="strong">{providerLine(request)}</Txt>}
            {mine && !editing ? (
                <View style={[styles.person, { backgroundColor: colors.surface }]}>
                    <Txt v="small" color="muted">Your note</Txt>
                    <Txt v="section" style={{ fontSize: 20, lineHeight: 28 }}>“{mine.note}”</Txt>
                    {request.status === 'open' && <>
                        <Txt v="small" color="muted">{first} sees your card and how to reach you, and chooses who to contact.</Txt>
                        <View style={{ flexDirection: 'row', gap: 10 }}>
                            {request.can_answer && <View style={{ flex: 1.3 }}><Button title="Change note" kind="secondary" disabled={busy} onPress={() => { setNote(mine.note); setEditing(true); }} /></View>}
                            <View style={{ flex: 1 }}><Button title="Take back" kind="ghost" disabled={busy} onPress={withdraw} /></View>
                        </View>
                    </>}
                </View>
            ) : (mine || request.can_answer) && (
                <View style={{ gap: 14 }}>
                    <Field label={mine ? 'Change your note' : 'Can you help?'} hint={`${first} sees this with your card and how to reach you. ${NOTE - note.length} characters left.`} value={note} onChangeText={setNote} multiline maxLength={NOTE} placeholder="How you can help, and when you are free" />
                    <Button title={mine ? 'Save note' : 'I’m interested'} busy={busy} disabled={!note.trim()} onPress={() => void run(() => expressInterest(request.id, note), () => rewardHaptic(2))} />
                    {mine && <Button title="Cancel" kind="ghost" disabled={busy} onPress={() => setEditing(false)} />}
                </View>
            )}
        </>
    );
}

export default function RequestScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { colors } = useTheme();
    const { bottom } = useSafeAreaInsets();
    const { data: request, isPending, isError, refetch } = useRequest(id);
    const pull = usePull(refetch);
    // The note is the last thing on the page: make room for the keyboard under it,
    // and go there once that room exists.
    const page = useRef<ComponentRef<typeof ScrollView>>(null);
    const keyboard = useKeyboardHeight();
    return (
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
            <Sky strength={0.7} seed={91} />
            <TopBar title="Request" />
            <ScrollView ref={page} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" contentContainerStyle={{ gap: 26, paddingHorizontal: 20, paddingTop: 8, paddingBottom: keyboard ? keyboard + 20 : bottom + 40 }} onContentSizeChange={() => { if (keyboard) page.current?.scrollToEnd(); }} refreshControl={<RefreshControl {...pull} tintColor={colors.accent} />}>
                {request ? (request.role === 'buyer' ? <Buyer request={request} /> : <Provider key={request.id} request={request} />) : isPending ? <ActivityIndicator color={colors.accent} style={{ margin: 60 }} /> : (
                    <View style={{ gap: 16, paddingVertical: 48 }}>
                        <Txt color="muted" style={{ textAlign: 'center' }}>{isError ? 'This request could not be loaded. Check your connection.' : 'This request is not available. It may be closed, or meant for someone else.'}</Txt>
                        <Button title={isError ? 'Try again' : 'Open requests'} kind="secondary" onPress={() => (isError ? void refetch() : router.replace('/requests'))} />
                    </View>
                )}
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    person: { gap: 16, padding: 20, borderRadius: 24, borderWidth: 1, borderColor: `${HONEST.gold}66`, overflow: 'hidden' },
    way: { flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 4 },
    who: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56 },
});
