import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BuyerRequest, ProviderRequest, RequestBase } from '@/api/requests';
import { HolderRing } from '@/features/requests/HolderRing';
import { reloadRequests, useRequestLists } from '@/features/requests/useRequests';
import { FollowUp } from '@/features/requests/WithWhom';
import { buyerLine, providerLine } from '@/features/requests/words';
import { tap } from '@/game/haptics';
import { useSession } from '@/session/SessionProvider';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { HONEST } from '@/theme/tokens';
import { Avatar } from '@/ui/Avatar';
import { Button } from '@/ui/Button';
import { useTabBarSpace } from '@/ui/HorizonTabBar';
import { Plus, Users } from '@/ui/icons';
import { Sky } from '@/ui/Sky';
import { Tabs } from '@/ui/Tabs';
import { Txt } from '@/ui/Txt';
import { usePull } from '@/ui/usePull';

const VIEWS = ['Mine', 'For me'] as const;

/** Held requests glow: something is happening right now. */
function Card({ request, foot, children }: { request: RequestBase; foot: ReactNode; children?: ReactNode }) {
    const { colors, mode } = useTheme();
    const glow = request.with_holder;
    return (
        <Pressable accessibilityRole="button" onPress={() => { tap(); router.push(`/request/${request.id}`); }} style={({ pressed }) => [styles.card, { backgroundColor: colors.surface, borderColor: glow ? `${HONEST.gold}66` : colors.border, opacity: pressed ? 0.75 : request.status === 'closed' ? 0.7 : 1 }]}>
            {glow && mode === 'night' && <LinearGradient colors={[HONEST.nebulaDeep, HONEST.void2]} locations={[0, 0.7]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />}
            {children}
            <View style={{ flexDirection: 'row', gap: 14 }}>
                <View style={{ flex: 1, gap: 6 }}><Txt v="section" numberOfLines={3} style={{ fontSize: 23, lineHeight: 29 }}>{request.details}</Txt><Txt v="small" color="muted">{request.trade}, {request.area}</Txt></View>
                {glow && <HolderRing opensAt={request.opens_at} />}
            </View>
            <View style={[styles.foot, { borderColor: glow ? `${HONEST.gold}33` : colors.border }]}>{foot}</View>
        </Pressable>
    );
}

function Mine({ request }: { request: BuyerRequest }) {
    const { colors } = useTheme();
    const faces = request.interested.length ? request.interested.slice(0, 3) : request.with_holder && request.holder ? [request.holder] : [];
    return (
        <Card request={request} foot={<>
            {faces.length ? <View style={{ flexDirection: 'row' }}>{faces.map((face, i) => <View key={face.username} style={i > 0 && { marginLeft: -10 }}><Avatar name={face.display_name} url={face.avatar_url} size={36} /></View>)}</View> : <Users size={22} strokeWidth={1.6} color={colors.muted} />}
            <Txt v="small" style={{ flex: 1, fontFamily: request.interested.length && request.status === 'open' ? FONT.bold : FONT.body }}>{buyerLine(request)}</Txt>
        </>} />
    );
}

function ForMe({ request }: { request: ProviderRequest }) {
    const { colors } = useTheme();
    return (
        <Card request={request} foot={<>
            <Txt v="small" color="muted" style={{ flex: 1 }}>{providerLine(request)}</Txt>
            {request.can_answer && !request.my_interest && <View style={[styles.pill, { backgroundColor: colors.accent }]}><Txt v="small" style={{ fontFamily: FONT.bold, color: colors.onAccent }}>Answer</Txt></View>}
        </>}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 }}><Avatar name={request.buyer.display_name} url={request.buyer.avatar_url} size={32} /><Txt v="small"><Txt v="small" style={{ fontFamily: FONT.bold }}>{request.buyer.display_name}</Txt> needs</Txt></View>
        </Card>
    );
}

function Empty({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
    return <View style={{ alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingVertical: 56 }}><Txt v="section" style={{ textAlign: 'center' }}>{title}</Txt><Txt color="muted" style={{ textAlign: 'center', marginBottom: 12 }}>{text}</Txt>{children}</View>;
}

export default function Requests() {
    const { userId } = useSession();
    const { colors } = useTheme();
    const { top } = useSafeAreaInsets();
    const space = useTabBarSpace();
    const { mine, forMe } = useRequestLists(userId);
    const [view, setView] = useState<(typeof VIEWS)[number]>('Mine');
    const chosen = useRef(false);
    // Start where something waits, once. Later news must not move the member to another tab.
    useEffect(() => {
        if (chosen.current || !mine.data || !forMe.data) return;
        chosen.current = true;
        if (!mine.data.some(request => request.status === 'open') && forMe.data.some(request => request.can_answer && !request.my_interest)) setView('For me');
    }, [forMe.data, mine.data]);
    // An alert can ask for "For me".
    const { tab } = useLocalSearchParams<{ tab?: string }>();
    useEffect(() => { if (tab === 'for-me') { chosen.current = true; setView('For me'); router.setParams({ tab: undefined }); } }, [tab]);
    const pull = usePull(reloadRequests);
    const query = view === 'Mine' ? mine : forMe;
    const questions = (mine.data ?? []).filter(request => request.follow_up);
    return (
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
            <Sky strength={0.6} seed={71} />
            <View style={[styles.head, { paddingTop: top + 12 }]}>
                <Txt v="title" accessibilityRole="header" style={{ flexShrink: 1 }}>Requests</Txt>
                <Pressable accessibilityRole="button" onPress={() => { tap(); router.push('/new-request'); }} style={({ pressed }) => [styles.ask, { backgroundColor: colors.accent, opacity: pressed ? 0.8 : 1 }]}><Plus size={18} strokeWidth={2.4} color={colors.onAccent} /><Txt v="small" maxFontSizeMultiplier={1.3} style={{ fontFamily: FONT.bold, color: colors.onAccent }}>Ask for help</Txt></Pressable>
            </View>
            <Tabs items={VIEWS} value={view} onChange={item => { chosen.current = true; setView(item); }} />
            <ScrollView contentContainerStyle={{ gap: 14, paddingHorizontal: 16, paddingTop: 16, paddingBottom: space + 20 }} refreshControl={<RefreshControl {...pull} tintColor={colors.accent} />}>
                {!query.data ? (query.isError
                    ? <Empty title="Your requests could not be loaded" text="Check your connection."><Button title="Try again" kind="secondary" onPress={() => void query.refetch()} /></Empty>
                    : <ActivityIndicator color={colors.accent} style={{ margin: 60 }} />
                ) : view === 'Mine' ? <>
                    {questions.map(request => <FollowUp key={`${request.id}-${request.follow_up}`} request={request} />)}
                    {mine.data?.map(request => <Mine key={request.id} request={request} />)}
                    {!mine.data?.length && <Empty title="What do you need done?" text="Say it once, and the right people in your league see it."><Button title="Ask for help" onPress={() => router.push('/new-request')} /></Empty>}
                </> : <>
                    {forMe.data?.map(request => <ForMe key={request.id} request={request} />)}
                    {forMe.data?.length ? <Txt v="small" color="muted" style={{ textAlign: 'center', padding: 12 }}>Phone numbers and emails stay hidden. The person who asks contacts you.</Txt>
                        : <Empty title="Nothing for you right now" text="Requests that match your trade and area show up here. You get an alert too."><Button title="Check my listing" kind="secondary" onPress={() => router.push('/edit-profile')} /></Empty>}
                </>}
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 20, paddingBottom: 6 },
    ask: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 46, paddingLeft: 14, paddingRight: 18, borderRadius: 23 },
    card: { padding: 20, borderRadius: 24, borderWidth: 1, overflow: 'hidden' },
    foot: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16, paddingTop: 14, borderTopWidth: 1 },
    pill: { minHeight: 34, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 17 },
});
