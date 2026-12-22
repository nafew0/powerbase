import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { listEvents, type Event } from '@/api/events';
import { MonthGrid } from '@/features/calendar/MonthGrid';
import { eventDays, eventState, eventTimes } from '@/features/calendar/time';
import { useSession } from '@/session/SessionProvider';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { Avatar } from '@/ui/Avatar';
import { Button } from '@/ui/Button';
import { Sky } from '@/ui/Sky';
import { Tabs } from '@/ui/Tabs';
import { TopBar } from '@/ui/TopBar';
import { Txt } from '@/ui/Txt';
import { usePull } from '@/ui/usePull';

const VIEWS = ['Coming up', 'Month'] as const;
const ANSWER = { going: 'Going', maybe: 'Maybe', not_going: "Can't go" };

function EventRow({ event, me }: { event: Event; me: string | null }) {
    const { colors } = useTheme();
    const start = new Date(event.start_time);
    const going = event.attendees.filter(item => item.status === 'going');
    const mine = event.attendees.find(item => item.user_id === me)?.status;
    const state = eventState(event);
    const place = [event.is_virtual ? 'Online' : event.location, event.group?.name ?? 'Everyone'].filter(Boolean).join(', ');
    const { day, hours } = eventTimes(event);
    return (
        <Pressable accessibilityRole="button" accessibilityLabel={`${event.title}. ${day}, ${hours}. ${place}. ${going.length} going${mine ? `. You answered ${ANSWER[mine]}` : ''}`} onPress={() => router.push(`/event/${event.id}`)} style={({ pressed }) => [styles.row, { borderColor: colors.border, opacity: pressed ? 0.6 : 1 }]}>
            <View style={styles.date}>
                <Txt v="small" color="accentText" style={{ fontFamily: FONT.bold }}>{start.toLocaleDateString('en-US', { month: 'short' })}</Txt>
                <Txt maxFontSizeMultiplier={1.2} style={{ fontFamily: FONT.display, fontSize: 46, lineHeight: 56 }}>{start.getDate()}</Txt>
                <Txt v="small" color="muted" style={{ fontSize: 13 }}>{start.toLocaleDateString('en-US', { weekday: 'short' })}</Txt>
            </View>
            <View style={{ flex: 1, gap: 3 }}>
                <Txt style={{ fontFamily: FONT.display, fontSize: 22, lineHeight: 28 }}>{event.title}</Txt>
                <Txt v="small" color={state === 'live' ? 'good' : 'text'}>{state === 'live' ? `On now, until ${new Date(event.end_time).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}` : hours}</Txt>
                <Txt v="small" color="muted">{place}</Txt>
                <View style={styles.people}>
                    {going.slice(0, 3).map((item, i) => <View key={item.user_id} style={{ marginLeft: i ? -8 : 0 }}><Avatar name={item.person?.name ?? ''} url={item.person?.avatar_url} size={28} /></View>)}
                    <Txt v="small" color="muted">{going.length ? `${going.length} going` : 'Be the first to say yes'}</Txt>
                </View>
            </View>
            {mine && mine !== 'not_going' && <Txt v="small" color={mine === 'going' ? 'good' : 'muted'}>{ANSWER[mine]}</Txt>}
        </Pressable>
    );
}

export default function Calendar() {
    const { group, name } = useLocalSearchParams<{ group?: string; name?: string }>();
    const { userId } = useSession();
    const { colors } = useTheme();
    const [view, setView] = useState<(typeof VIEWS)[number]>('Coming up');
    const [month, setMonth] = useState(() => { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), 1); });
    const [chosen, setChosen] = useState<string | null>(null);
    const monthly = view === 'Month';
    const { data, isPending, isError, refetch } = useQuery({
        queryKey: ['events', group ?? 'all', monthly ? month.toISOString() : 'next'],
        queryFn: () => listEvents(monthly ? { from: month, to: new Date(month.getFullYear(), month.getMonth() + 1, 0, 23, 59, 59), group } : { group }),
    });
    const pull = usePull(refetch);
    const shown = useMemo(() => (monthly && chosen ? data?.filter(event => eventDays(event).includes(chosen)) : data) ?? [], [chosen, data, monthly]);
    return (
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
            <Sky strength={0.6} seed={211} />
            <TopBar title={name} />
            <Txt v="title" accessibilityRole="header" style={{ paddingHorizontal: 20, paddingBottom: 4 }}>Calendar</Txt>
            <Tabs items={VIEWS} value={view} onChange={next => { setView(next); setChosen(null); }} />
            <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 14, paddingBottom: 50 }} refreshControl={<RefreshControl {...pull} tintColor={colors.accent} />}>
                {monthly && <MonthGrid month={month} events={data ?? []} chosen={chosen} onChoose={setChosen} onMonth={next => { setMonth(next); setChosen(null); }} />}
                {isPending ? <ActivityIndicator color={colors.accent} style={{ margin: 32 }} /> : isError ? (
                    <View style={{ gap: 16, paddingVertical: 16 }}><Txt color="muted">The events could not be loaded. Check your connection.</Txt><Button title="Try again" kind="secondary" onPress={() => void refetch()} /></View>
                ) : !shown.length ? <Txt color="muted" style={{ paddingVertical: 20 }}>{monthly ? 'Nothing this month.' : 'Nothing planned yet. New events show up here.'}</Txt> : shown.map(event => <EventRow key={event.id} event={event} me={userId} />)}
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    row: { flexDirection: 'row', gap: 18, paddingVertical: 18, borderBottomWidth: StyleSheet.hairlineWidth },
    date: { width: 62, alignItems: 'center' },
    people: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
});
