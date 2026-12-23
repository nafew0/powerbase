import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { choices } from '@/api/business';
import { myGroupIds, previewRequest, sendRequest, type Preview } from '@/api/requests';
import { reloadRequests } from '@/features/requests/useRequests';
import { rewardHaptic, tap } from '@/game/haptics';
import { playSound } from '@/game/sound';
import { useSession } from '@/session/SessionProvider';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { HONEST } from '@/theme/tokens';
import { Arc } from '@/ui/Arc';
import { Avatar } from '@/ui/Avatar';
import { Button } from '@/ui/Button';
import { Chip } from '@/ui/Chip';
import { Field } from '@/ui/Field';
import { Building, Car, Clapperboard, Database, Ellipsis, Globe, Hammer, HeartPulse, Megaphone, Ruler, ShieldCheck, Sparkles, TrendingUp, Users, Video, type LucideIcon } from '@/ui/icons';
import { Page } from '@/ui/Page';
import { Sheet } from '@/ui/Sheet';
import { goBack } from '@/ui/TopBar';
import { Txt } from '@/ui/Txt';

/** Trades are rows an admin can add; a new one gets the general icon. */
const ICONS: Record<string, LucideIcon> = {
    Videographer: Video, Builder: Ruler, Contractor: Hammer, 'Content Creator': Clapperboard, 'Health Insurance Agent': HeartPulse, 'Life Insurance Agent': ShieldCheck, 'P&C Insurance Agent': Car,
    'Real Estate Agency / Brokerage': Building, Marketing: Megaphone, 'Digital Marketing': Megaphone, CRM: Database, Sales: TrendingUp, Website: Globe, Other: Ellipsis,
};

function Trade({ name, on, onPress }: { name: string; on: boolean; onPress: () => void }) {
    const { colors } = useTheme();
    const Icon = ICONS[name] ?? Sparkles;
    return (
        <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => { tap(); onPress(); }} style={({ pressed }) => [styles.trade, { opacity: pressed ? 0.7 : 1, borderColor: on ? HONEST.gold : colors.border, backgroundColor: on ? `${HONEST.gold}2e` : colors.surface }]}>
            <Icon size={26} strokeWidth={1.5} color={on ? colors.accentText : colors.muted} />
            <Txt v="small" numberOfLines={3} maxFontSizeMultiplier={1.1} color={on ? 'accentText' : 'muted'} style={{ fontFamily: FONT.medium, fontSize: 13, lineHeight: 16, textAlign: 'center' }}>{name}</Txt>
        </Pressable>
    );
}

/** Who gets it first, always shown before sending. */
function First({ preview, failed, trade, area }: { preview?: Preview; failed: boolean; trade: string; area: string }) {
    const { colors, mode } = useTheme();
    const holder = preview?.holder;
    const name = holder?.display_name.split(' ')[0];
    const [title, text] = failed ? ['We could not check who sees this', 'Check your connection. Nothing is sent until you know who gets it.']
        : !preview ? ['Checking who sees this first…', '']
            : holder ? [`${name} sees this first`, `${name} holds the ${trade} badge and has 24 hours alone. Then everyone with this trade in ${area} can answer.`]
                : preview.providers ? [`Everyone who matches sees this right away`, `${trade} in ${area}: ${preview.providers} ${preview.providers === 1 ? 'member' : 'members'} today.`]
                    : [`No one offers this in ${area} yet`, 'You can still send it. New members who match will see it, and the team can recommend someone.'];
    return (
        <View accessibilityLiveRegion="polite" style={[styles.first, { backgroundColor: mode === 'night' ? `${HONEST.nebulaDeep}8c` : colors.surface }]}>
            {holder ? <Avatar name={holder.display_name} url={holder.avatar_url} size={52} ring="gold" /> : <Users size={36} strokeWidth={1.3} color={colors.accentText} />}
            <View style={{ flex: 1, gap: 4 }}><Txt v="strong">{title}</Txt>{Boolean(text) && <Txt v="small" color="muted">{text}</Txt>}</View>
        </View>
    );
}

export default function NewRequest() {
    // The directory can fill in the trade and the area.
    const asked = useLocalSearchParams<{ league?: string; trade?: string; area?: string }>();
    const { userId } = useSession();
    const { colors } = useTheme();
    const [league, setLeague] = useState(asked.league ?? '');
    const [trade, setTrade] = useState(asked.trade ?? '');
    const [area, setArea] = useState(asked.area ?? '');
    const [details, setDetails] = useState('');
    const [busy, setBusy] = useState(false);
    const [sent, setSent] = useState<{ id: string; first: string | null } | null>(null);
    const options = useQuery({ queryKey: ['choices'], queryFn: choices, staleTime: 60 * 60_000 });
    const groups = useQuery({ queryKey: ['my-groups', userId], queryFn: () => myGroupIds(userId!), enabled: Boolean(userId) });

    const { leagues, chosen, trades, areas } = useMemo(() => {
        const leagues = options.data?.leagues.filter(item => groups.data?.includes(item.id)) ?? [];
        const chosen = leagues.find(item => item.id === league) ?? leagues[0];
        const scope = chosen?.slug === 'esmg' ? 'esmg' : 'regional';
        // "Other" goes last: it reaches only members who chose it themselves.
        const trades = options.data?.trades.filter(item => item.scope === 'all' || item.scope === scope).sort((a, b) => Number(a.scope === 'all') - Number(b.scope === 'all')) ?? [];
        return { leagues, chosen, trades, areas: options.data?.markets.filter(item => item.group_id === chosen?.id) ?? [] };
    }, [groups.data, league, options.data]);
    const pickedTrade = trades.find(item => item.id === trade);
    const pickedArea = areas.find(item => item.id === area);
    const target = chosen && pickedTrade && pickedArea ? { league: chosen.id, trade: pickedTrade.id, area: pickedArea.id } : null;
    const preview = useQuery({ queryKey: ['request-preview', target], queryFn: () => previewRequest(target!), enabled: Boolean(target), staleTime: 0 });
    const seen = target ? preview.data : undefined;

    const send = async () => {
        if (!target || !seen) return;
        setBusy(true);
        try {
            const id = await sendRequest(target, details, seen.holder?.user_id ?? null);
            rewardHaptic(2);
            playSound('streak');
            void reloadRequests();
            setSent({ id, first: seen.holder?.display_name.split(' ')[0] ?? null });
        } catch (error) {
            void preview.refetch(); // the holder may have changed
            Alert.alert('Your request was not sent', (error as Error).message);
        } finally { setBusy(false); }
    };
    const see = () => { const id = sent!.id; setSent(null); router.replace(`/request/${id}`); };

    const waiting = options.isPending || groups.isPending;
    return (
        <Page onBack={goBack} seed={82} footer={chosen && <>
            {/* The keyboard can cover the card below, so this line is always in sight. */}
            {seen && <Txt v="small" color="accentText" style={{ textAlign: 'center' }}>{seen.holder ? `${seen.holder.display_name} sees this first, for 24 hours` : seen.providers ? 'Everyone who matches sees this right away' : `No one offers this in ${pickedArea?.name} yet`}</Txt>}
            <Button title="Send request" busy={busy} disabled={!seen || details.trim().length < 10} onPress={() => void send()} />
        </>}>
            <Txt v="title" accessibilityRole="header">What do you need done?</Txt>
            {waiting ? <ActivityIndicator color={colors.accent} /> : options.isError || groups.isError ? (
                <View style={{ gap: 16 }}><Txt color="muted">The form could not be loaded. Check your connection.</Txt><Button title="Try again" kind="secondary" onPress={() => { void options.refetch(); void groups.refetch(); }} /></View>
            ) : !chosen ? (
                <View style={{ gap: 16 }}><Txt color="muted">Join a league first. A request goes to the members of one league.</Txt><Button title="See the leagues" kind="secondary" onPress={() => router.replace('/leagues')} /></View>
            ) : <>
                <Field label="Your request" value={details} onChangeText={setDetails} multiline maxLength={1000} placeholder="A 60-second film of my café’s opening morning" hint="Leave out phone numbers, emails and links. People see your name and photo only." />
                {leagues.length > 1 && <View style={{ gap: 10 }}><Txt v="strong" accessibilityRole="header">League</Txt><View style={styles.chips}>{leagues.map(item => <Chip key={item.id} label={item.name} selected={item.id === chosen.id} onPress={() => { setLeague(item.id); setArea(''); }} />)}</View></View>}
                <View style={{ gap: 10 }}>
                    <Txt v="strong" accessibilityRole="header">Trade</Txt>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -24 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 24 }}>{trades.map(item => <Trade key={item.id} name={item.name} on={item.id === trade} onPress={() => setTrade(item.id)} />)}</ScrollView>
                    {pickedTrade?.scope === 'all' && <Txt v="small" color="muted">“Other” reaches only members who chose “Other” themselves. Pick the closest trade if you can.</Txt>}
                </View>
                <View style={{ gap: 10 }}><Txt v="strong" accessibilityRole="header">Area</Txt><View style={styles.chips}>{areas.map(item => <Chip key={item.id} label={item.name} selected={item.id === area} onPress={() => setArea(item.id)} />)}</View></View>
                {target && <First preview={seen} failed={preview.isError} trade={pickedTrade!.name} area={pickedArea!.name} />}
            </>}
            <Sheet open={Boolean(sent)} onClose={see}>
                <View style={{ alignItems: 'center', gap: 12, paddingTop: 8 }}>
                    <Arc size={130} stroke={6} start={-180} sweep={360} progress={0.999} label="Sent"><Txt style={{ fontFamily: FONT.display, fontSize: 34, lineHeight: 42 }}>{sent?.first ? '24h' : 'Sent'}</Txt></Arc>
                    <Txt v="title" accessibilityRole="header" style={{ textAlign: 'center' }}>Your request is out</Txt>
                    <Txt color="muted" style={{ textAlign: 'center', marginBottom: 8 }}>{sent?.first ? `We tell you the moment ${sent.first} answers.` : 'We tell you as people answer.'}</Txt>
                    <View style={{ alignSelf: 'stretch' }}><Button title="See my request" onPress={see} /></View>
                </View>
            </Sheet>
        </Page>
    );
}

const styles = StyleSheet.create({
    trade: { width: 122, height: 112, padding: 8, alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 20, borderWidth: 1.5 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    first: { flexDirection: 'row', gap: 14, padding: 20, borderRadius: 24, borderWidth: 1, borderColor: `${HONEST.nebulaGlow}73` },
});
