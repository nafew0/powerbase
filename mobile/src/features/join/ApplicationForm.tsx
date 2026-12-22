import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { joinSource, loadChoices, submitJoin } from '@/api/join';
import { uploadPhoto } from '@/api/upload';
import { rewardHaptic, tap } from '@/game/haptics';
import { useSession } from '@/session/SessionProvider';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { HONEST } from '@/theme/tokens';
import { Avatar } from '@/ui/Avatar';
import { Button } from '@/ui/Button';
import { Chip } from '@/ui/Chip';
import { ErrorText } from '@/ui/ErrorText';
import { Field } from '@/ui/Field';
import { HorizonProgress } from '@/ui/HorizonProgress';
import { Camera, Check } from '@/ui/icons';
import { Page } from '@/ui/Page';
import { PLANETS } from '@/ui/planets';
import { Txt } from '@/ui/Txt';
import { useSvgId } from '@/ui/useSvgId';
import { areasFor, EMPTY_ANSWERS, isReady, stepsFor, tradesFor, type Answers, type Choices, type Intent, type Step } from './steps';

const HEADINGS: Record<Step, string> = {
    name: 'What should we call you?', intent: 'What brings you here?', leagues: 'Choose your leagues', work: 'What do you offer?',
    value: 'How will you add value here?', heard: 'How did you hear about us?', terms: 'One last thing',
};
const INTENTS: { key: Intent; title: string; text: string }[] = [
    { key: 'find', title: 'Find services', text: 'I need people I can trust' },
    { key: 'offer', title: 'Offer services', text: 'I want my work to be found' },
    { key: 'both', title: 'Both', text: 'I hire, and I get hired' },
];
const LEAGUE_PLANET: Record<string, number> = { esmg: 1, sflbl: 0, dfwbl: 2, mibl: 3 };
const BAD_SOURCE = 'This QR code no longer works. Continue without it, or scan it again.';

function LeagueCard({ name, slug, text, selected, onPress }: { name: string; slug: string; text: string; selected: boolean; onPress: () => void }) {
    const { colors } = useTheme();
    const id = useSvgId();
    const [light, mid, dark] = PLANETS[LEAGUE_PLANET[slug] ?? 6];
    return (
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: selected }} accessibilityLabel={`${name}, ${text}`} onPress={() => { tap(); onPress(); }}
            style={[styles.league, { borderColor: selected ? HONEST.gold : colors.border, backgroundColor: selected ? `${HONEST.gold}26` : colors.surface }]}>
            <View style={[styles.planet, { transform: [{ scale: selected ? 1.15 : 0.8 }] }]}>
                <Svg width={116} height={116}>
                    <Defs><RadialGradient id={id} cx="32%" cy="28%" r="85%"><Stop offset="0" stopColor={light} /><Stop offset="0.45" stopColor={mid} /><Stop offset="1" stopColor={dark} /></RadialGradient></Defs>
                    <Circle cx={58} cy={58} r={58} fill={`url(#${id})`} />
                </Svg>
            </View>
            <Txt v="section">{name}</Txt>
            <Txt v="small" color="muted">{text}</Txt>
        </Pressable>
    );
}

export function ApplicationForm({ invited }: { invited: boolean }) {
    const { me, userId, refresh, signOut } = useSession();
    const { colors } = useTheme();
    const [choices, setChoices] = useState<Choices | null>(null);
    const [attempt, setAttempt] = useState(0);
    const [source, setSource] = useState<string | null>(null);
    const [index, setIndex] = useState(0);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [a, setAnswers] = useState<Answers>({ ...EMPTY_ANSWERS, name: me?.display_name && me.display_name !== 'New User' ? me.display_name : '', avatar: me?.avatar_url ?? null });
    const set = (next: Partial<Answers>) => { setError(null); setAnswers(old => ({ ...old, ...next })); };

    useEffect(() => {
        let alive = true;
        setError(null);
        Promise.all([loadChoices(), joinSource.read()]).then(([c, s]) => { if (alive) { setChoices(c); setSource(s); } })
            .catch(() => alive && setError('We could not load the leagues. Check your connection.'));
        return () => { alive = false; };
    }, [attempt]);

    const steps = stepsFor(a.intent, invited);
    const step = steps[Math.min(index, steps.length - 1)];
    const last = index === steps.length - 1;

    async function pickPhoto() {
        const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 });
        if (picked.canceled || !userId) return;
        setBusy(true);
        setError(null);
        try { set({ avatar: (await uploadPhoto(picked.assets[0].uri, `avatars/${userId}`, 640)).url }); }
        catch (e) {
            if (__DEV__) console.warn('Photo upload', e);
            setError('The photo could not be sent. Try another, or continue without one.');
        }
        finally { setBusy(false); }
    }

    async function next() {
        if (busy || !isReady(step, a)) return;
        setError(null);
        if (!last) return setIndex(index + 1);
        setBusy(true);
        try {
            await submitJoin(a, invited, source);
            await joinSource.clear();
            rewardHaptic(3);
            await refresh();
        } catch (e) {
            const text = (e as { message?: string }).message ?? '';
            if (text === 'Unknown QR source') { await joinSource.clear(); setSource(null); setError(BAD_SOURCE); }
            else if (text === 'Already submitted') await refresh();
            else setError('Your answers could not be sent. Check your connection and try again.');
        } finally { setBusy(false); }
    }

    if (!choices) return (
        <Page seed={12} footer={error ? <><Button title="Try again" onPress={() => setAttempt(n => n + 1)} /><Button title="Sign out" kind="ghost" onPress={() => void signOut()} /></> : undefined}>
            <Txt v="lead" color="muted">{error ?? 'Getting the leagues ready…'}</Txt>
        </Page>
    );

    const trades = tradesFor(choices, a.leagues);
    return (
        <Page
            seed={12}
            onBack={index > 0 ? () => { setError(null); setIndex(index - 1); } : undefined}
            right={`${index + 1} of ${steps.length}`}
            top={<HorizonProgress step={index} steps={steps.length - 1} />}
            footer={<>
                <Button title={!last ? 'Continue' : invited ? 'Enter PowerBase' : 'Send my application'} busy={busy} disabled={!isReady(step, a)} onPress={() => void next()} />
                {index === 0 && <Button title="Sign out" kind="ghost" onPress={() => void signOut()} />}
            </>}
        >
            <Txt v="title" accessibilityRole="header">{HEADINGS[step]}</Txt>
            {step === 'name' && <>
                <Pressable accessibilityRole="button" accessibilityLabel={a.avatar ? 'Change photo' : 'Add a photo, optional'} onPress={() => void pickPhoto()} style={styles.photo}>
                    <Avatar name={a.name || 'You'} url={a.avatar} size={104} />
                    <View style={[styles.camera, { backgroundColor: colors.accent, borderColor: colors.bg }]}><Camera size={18} color={colors.onAccent} /></View>
                </Pressable>
                <Field label="Full name" value={a.name} onChangeText={name => set({ name })} maxLength={80} autoComplete="name" textContentType="name" returnKeyType="next" onSubmitEditing={() => void next()} />
                <Txt v="small" color="muted">A photo is optional, but people answer faces.</Txt>
            </>}
            {step === 'intent' && INTENTS.map(item => {
                const on = a.intent === item.key;
                return (
                    <Pressable key={item.key} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${item.title}. ${item.text}`} onPress={() => { tap(); set({ intent: item.key }); }}
                        style={[styles.option, { borderColor: on ? HONEST.gold : colors.border, backgroundColor: on ? `${HONEST.gold}2e` : colors.surface }]}>
                        <View style={{ flex: 1, gap: 2 }}><Txt v="strong" style={{ fontSize: 18 }}>{item.title}</Txt><Txt v="small" color="muted">{item.text}</Txt></View>
                        <View style={[styles.dot, { borderColor: on ? HONEST.gold : colors.faint }]}>{on && <View style={styles.dotOn} />}</View>
                    </Pressable>
                );
            })}
            {step === 'leagues' && <>
                <Txt color="muted">Pick one or more. You can join others later.</Txt>
                <View style={styles.grid}>
                    {choices.leagues.map(league => {
                        const on = a.leagues.includes(league.id);
                        return <LeagueCard key={league.id} name={league.name} slug={league.slug} text={league.description ?? ''} selected={on}
                            onPress={() => set({ leagues: on ? a.leagues.filter(id => id !== league.id) : [...a.leagues, league.id], trade: null, market: null })} />;
                    })}
                </View>
            </>}
            {step === 'work' && <>
                <Txt color="muted">Members search by trade and area, so pick the closest match.</Txt>
                <Txt v="strong">Trade</Txt>
                {trades.length === 0 && <Txt color="error">The trade list isn't ready yet. Go back and choose "Find services" for now. You can add your trade later.</Txt>}
                <View style={styles.chips}>{trades.map(t => <Chip key={t.id} label={t.name} selected={a.trade === t.id} onPress={() => set({ trade: t.id, market: null })} />)}</View>
                {areasFor(choices, a.leagues, a.trade).map(({ league, areas }) => (
                    <View key={league.id} style={{ gap: 10 }}>
                        <Txt v="strong">Main area in {league.name}</Txt>
                        <View style={styles.chips}>{areas.map(m => <Chip key={m.id} label={m.name} selected={a.market === m.id} onPress={() => set({ market: m.id })} />)}</View>
                    </View>
                ))}
            </>}
            {step === 'value' && <>
                <Txt color="muted">One or two sentences, in your own words. Dylan and Lexi read every answer.</Txt>
                <Field label="Your answer" value={a.value} onChangeText={value => set({ value })} multiline maxLength={500} autoFocus hint={a.value.trim().length < 15 ? 'At least 15 characters' : `${a.value.trim().length} of 500`} />
            </>}
            {step === 'heard' && <>
                <View style={styles.chips}>{['Dylan', 'A member', 'QR code', 'A local event', 'Social media'].map(text => <Chip key={text} label={text} selected={a.heard === text} onPress={() => set({ heard: text })} />)}</View>
                <Field label="Or in your own words" value={a.heard} onChangeText={heard => set({ heard })} maxLength={120} placeholder="A friend, a meetup, a business card…" />
            </>}
            {step === 'terms' && (
                <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: a.agreed }} accessibilityLabel="I agree to the terms and the community rules, including no spam and no abuse" onPress={() => { tap(); set({ agreed: !a.agreed }); }}
                    style={[styles.option, { alignItems: 'flex-start', borderColor: a.agreed ? HONEST.gold : colors.border, backgroundColor: colors.surface }]}>
                    <View style={[styles.box, { borderColor: a.agreed ? HONEST.gold : colors.faint, backgroundColor: a.agreed ? HONEST.gold : 'transparent' }]}>{a.agreed && <Check size={17} strokeWidth={3} color={HONEST.void} />}</View>
                    <Txt style={{ flex: 1 }}>I agree to the terms and the community rules, including no spam and no abuse.</Txt>
                </Pressable>
            )}
            {step === 'terms' && <Pressable accessibilityRole="link" onPress={() => router.push('/rules')} style={{ minHeight: 44, justifyContent: 'center' }}><Txt color="accentText" style={{ fontFamily: FONT.bold }}>Read the community rules</Txt></Pressable>}
            <ErrorText>{error}</ErrorText>
        </Page>
    );
}

const styles = StyleSheet.create({
    photo: { alignSelf: 'center', marginVertical: 8 },
    camera: { position: 'absolute', right: -4, bottom: -2, width: 38, height: 38, borderRadius: 19, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
    option: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 20, borderRadius: 20, borderWidth: 1.5 },
    dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
    dotOn: { width: 12, height: 12, borderRadius: 6, backgroundColor: HONEST.gold },
    box: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
    league: { width: '48%', flexGrow: 1, minHeight: 172, borderRadius: 20, borderWidth: 1.5, padding: 16, justifyContent: 'flex-end', overflow: 'hidden' },
    planet: { position: 'absolute', right: -26, top: -30 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
