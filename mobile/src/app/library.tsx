import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery } from '@tanstack/react-query';
import Animated, { Easing, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { guideBody, guides, markRulesRead, rulesReadAt, type GuideCard } from '@/api/game';
import { queryClient } from '@/api/query';
import { HtmlText } from '@/features/feed/HtmlText';
import { HOW } from '@/features/library/how';
import { tap } from '@/game/haptics';
import { useStill } from '@/game/settings';
import { lookNow } from '@/game/useRewards';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { EASE_OUT, HONEST } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Check } from '@/ui/icons';
import { Sky } from '@/ui/Sky';
import { TopBar } from '@/ui/TopBar';
import { Txt } from '@/ui/Txt';

type Book = Pick<GuideCard, 'slug' | 'title' | 'summary' | 'minutes'>;
const HOW_BOOK: Book = { slug: 'how-it-works', title: 'How PowerBase works', summary: 'Points, streaks, badges, requests and the rest, with the exact numbers.', minutes: 4 };
/** Covers in the order of the shelf: top, bottom, ink. */
const COVERS = [
    [HONEST.goldLight, HONEST.goldMetal2, HONEST.void], [HONEST.nebulaGlow, HONEST.nebulaDeep, HONEST.starlight],
    [HONEST.goldFrontier, HONEST.goldMetal1, HONEST.starlight], [HONEST.nebulaTeal, HONEST.void2, HONEST.starlight],
] as const;
const SPINE = 138;
const minutes = (n: number) => `${n} min`;

/** A book on the shelf. The open one stands taller. */
function Spine({ book, cover, on, onPress }: { book: Book; cover: (typeof COVERS)[number]; on: boolean; onPress: () => void }) {
    const still = useStill();
    const size = useAnimatedStyle(() => {
        const to = (value: number) => (still ? value : withTiming(value, { duration: 500, easing: Easing.bezier(...EASE_OUT) }));
        return { width: to(on ? 166 : SPINE), height: to(on ? 226 : 188) };
    });
    return (
        <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${book.title}, ${book.minutes} minutes`} onPress={() => { tap(); onPress(); }}>
            <Animated.View style={[styles.book, size]}>
                <LinearGradient colors={[cover[0], cover[1]]} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={StyleSheet.absoluteFill} />
                <View style={styles.fold} />
                <Txt maxFontSizeMultiplier={1} style={{ fontFamily: FONT.display, fontSize: 18, lineHeight: 23, color: cover[2] }}>{book.title}</Txt>
                <Txt v="small" maxFontSizeMultiplier={1.15} style={{ fontSize: 13, color: cover[2] }}>{minutes(book.minutes)}</Txt>
            </Animated.View>
        </Pressable>
    );
}

function How() {
    const { colors } = useTheme();
    return (
        <View style={{ gap: 30 }}>
            <Txt color="muted">Days start at midnight Eastern Time, weeks on Monday.</Txt>
            {HOW.map(part => (
                <View key={part.title} style={{ gap: 10 }}>
                    <Txt v="section" accessibilityRole="header">{part.title}</Txt>
                    {part.lines.map(line => {
                        if (line.points) return (
                            <View key={line.text} accessible style={[styles.points, { borderColor: colors.border }]}><View style={{ flex: 1 }}><Txt>{line.text}</Txt>{line.note && <Txt v="small" color="muted">{line.note}</Txt>}</View><Txt v="strong" color="accentText">{line.points}</Txt></View>
                        );
                        const [, lead, rest] = /^([^.:]{1,28}:)(.*)$/.exec(line.text) ?? [null, '', line.text];
                        const words = <Txt style={{ flex: 1, lineHeight: 24 }}>{lead ? <Txt style={{ fontFamily: FONT.bold, lineHeight: 24 }}>{lead}</Txt> : null}{rest}</Txt>;
                        return line.bullet ? <View key={line.text} style={{ flexDirection: 'row', gap: 12 }}><View style={[styles.dot, { backgroundColor: colors.accent }]} />{words}</View> : <View key={line.text}>{words}</View>;
                    })}
                </View>
            ))}
        </View>
    );
}

/** The last step of the welcome checklist. Its reward plays by itself. */
function RulesDone() {
    const { colors } = useTheme();
    const [busy, setBusy] = useState(false);
    const { data: readAt, isPending } = useQuery({ queryKey: ['rules-read'], queryFn: rulesReadAt });
    const finish = async () => {
        setBusy(true);
        try { await markRulesRead(); await queryClient.invalidateQueries({ queryKey: ['rules-read'] }); void queryClient.invalidateQueries({ queryKey: ['rules'] }); lookNow(); } catch { Alert.alert('That was not saved', 'Check your connection and try again.'); } finally { setBusy(false); }
    };
    if (isPending) return null;
    return readAt
        ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Check size={20} strokeWidth={2.4} color={colors.good} /><Txt color="muted">You read the rules.</Txt></View>
        : <Button title="I have read the rules" busy={busy} onPress={() => void finish()} />;
}

function Guide({ slug }: { slug: string }) {
    const { colors } = useTheme();
    const { data, isPending, isError, refetch } = useQuery({ queryKey: ['guide', slug], queryFn: () => guideBody(slug) });
    if (data) return <View style={{ gap: 26 }}><HtmlText html={data} large />{slug === 'rules' && <RulesDone />}</View>;
    if (isPending) return <ActivityIndicator color={colors.accent} style={{ margin: 30 }} />;
    return <View style={{ gap: 14 }}><Txt color="muted">{isError ? 'This guide could not be loaded. Check your connection.' : 'This guide is not here anymore.'}</Txt>{isError && <Button title="Try again" kind="secondary" onPress={() => void refetch()} />}</View>;
}

export default function Library() {
    const { open } = useLocalSearchParams<{ open?: string }>();
    const { colors } = useTheme();
    const { bottom } = useSafeAreaInsets();
    const [chosen, setChosen] = useState<string | null>(open ?? null);
    useEffect(() => { if (open) setChosen(open); }, [open]);
    const { data, isPending, isError, refetch } = useQuery({ queryKey: ['guides'], queryFn: guides });
    const books: Book[] = [...(data ?? []), HOW_BOOK];
    const book = books.find(item => item.slug === chosen) ?? (isPending ? null : books[0]);
    // Bring the open book into view, also when a link chose it.
    const shelf = useRef<ComponentRef<typeof ScrollView>>(null);
    const at = book ? books.findIndex(item => item.slug === book.slug) : 0;
    useEffect(() => { const timer = setTimeout(() => shelf.current?.scrollTo({ x: Math.max(0, at * (SPINE + 10) - 60) }), 60); return () => clearTimeout(timer); }, [at]);
    return (
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
            <Sky strength={0.6} seed={221} />
            <TopBar />
            <ScrollView contentContainerStyle={{ paddingBottom: bottom + 48 }}>
                <Txt v="title" accessibilityRole="header" style={{ paddingHorizontal: 20 }}>Library</Txt>
                {isPending ? <ActivityIndicator color={colors.accent} style={{ margin: 60 }} /> : <>
                    {isError && <View style={{ gap: 12, padding: 20 }}><Txt color="muted">The other guides could not be loaded. Check your connection.</Txt><Button title="Try again" kind="secondary" onPress={() => void refetch()} /></View>}
                    <ScrollView ref={shelf} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.shelf}>{books.map((item, i) => <Spine key={item.slug} book={item} cover={COVERS[i % COVERS.length]} on={item.slug === book?.slug} onPress={() => setChosen(item.slug)} />)}</ScrollView>
                    {book && (
                        <View key={book.slug} style={{ gap: 18, paddingHorizontal: 20, paddingTop: 26 }}>
                            <View style={{ gap: 6 }}><Txt v="title" accessibilityRole="header" style={{ fontSize: 28, lineHeight: 36 }}>{book.title}</Txt>{Boolean(book.summary) && <Txt v="lead" color="muted">{book.summary}</Txt>}</View>
                            {book.slug === HOW_BOOK.slug ? <How /> : <Guide slug={book.slug} />}
                        </View>
                    )}
                </>}
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    shelf: { alignItems: 'flex-end', gap: 10, height: 246, paddingHorizontal: 20, paddingTop: 16 },
    book: { justifyContent: 'space-between', padding: 14, paddingLeft: 20, overflow: 'hidden', borderTopLeftRadius: 6, borderBottomLeftRadius: 6, borderTopRightRadius: 14, borderBottomRightRadius: 14 },
    fold: { position: 'absolute', left: 8, top: 0, bottom: 0, width: 1, backgroundColor: `${HONEST.voidDeep}59` },
    points: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 50, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
    dot: { width: 6, height: 6, borderRadius: 3, marginTop: 9 },
});
