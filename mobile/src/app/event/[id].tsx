import { useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { createEventInCalendarAsync } from 'expo-calendar/legacy';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { answerEvent, getEvent, type Event, type Rsvp } from '@/api/events';
import { queryClient } from '@/api/query';
import { eventState, eventTimes, safeMeeting } from '@/features/calendar/time';
import { Confetti } from '@/game/Confetti';
import { rewardHaptic, tap } from '@/game/haptics';
import { useSession } from '@/session/SessionProvider';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { Avatar } from '@/ui/Avatar';
import { Button } from '@/ui/Button';
import { ErrorText } from '@/ui/ErrorText';
import { CalendarPlus, Clock, MapPin, Users, Video, type LucideIcon } from '@/ui/icons';
import { Sky } from '@/ui/Sky';
import { TopBar } from '@/ui/TopBar';
import { Txt } from '@/ui/Txt';

const CHOICES: { status: Rsvp; label: string }[] = [{ status: 'going', label: 'Going' }, { status: 'maybe', label: 'Maybe' }, { status: 'not_going', label: "Can't go" }];

function Fact({ icon: Icon, children }: { icon: LucideIcon; children: string }) {
    const { colors } = useTheme();
    return <View style={styles.fact}><Icon size={22} strokeWidth={1.6} color={colors.accentText} /><Txt v="lead" style={{ flex: 1 }}>{children}</Txt></View>;
}

export default function EventScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { me, userId } = useSession();
    const { colors } = useTheme();
    const [burst, setBurst] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const key = ['event', id];
    const { data: event, isPending, isError, refetch } = useQuery({ queryKey: key, queryFn: () => getEvent(id) });
    const mine = event?.attendees.find(item => item.user_id === userId)?.status ?? null;
    const going = event?.attendees.filter(item => item.status === 'going') ?? [];
    const state = event && eventState(event);
    const link = safeMeeting(event?.meeting_url);

    async function answer(status: Rsvp) {
        if (!event || !userId || status === mine) return;
        const before = event;
        const rest = event.attendees.filter(item => item.user_id !== userId);
        setError(null);
        queryClient.setQueryData<Event>(key, { ...event, attendees: [{ user_id: userId, status, person: { id: userId, name: me?.display_name ?? '', avatar_url: me?.avatar_url ?? null } }, ...rest] });
        if (status === 'going') { rewardHaptic(1); setBurst(n => n + 1); } else tap();
        try {
            await answerEvent(id, userId, status);
            void queryClient.invalidateQueries({ queryKey: ['events'] });
        } catch { queryClient.setQueryData(key, before); setError('Your answer was not saved. Check your connection and try again.'); }
    }
    async function addToPhone() {
        if (!event) return;
        // The phone's own form opens, so the app never reads the calendar.
        await createEventInCalendarAsync({ title: event.title, startDate: new Date(event.start_time), endDate: new Date(event.end_time), location: event.location ?? link ?? undefined, notes: [event.description, link && `Join: ${link}`].filter(Boolean).join('\n\n') || undefined })
            .catch(e => { if (__DEV__) console.warn('Calendar', e); Alert.alert('The event was not added', 'Your phone did not open its calendar. Check that PowerBase may use it in Settings.'); });
    }

    return (
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
            <Sky strength={1} seed={221} />
            <TopBar />
            {!event || !state ? (
                <View style={{ padding: 32, gap: 16 }}>{isPending ? <ActivityIndicator color={colors.accent} /> : <><Txt color="muted" style={{ textAlign: 'center' }}>{isError ? 'The event could not be loaded. Check your connection.' : 'This event was removed, or it is for a group you are not in.'}</Txt>{isError && <Button title="Try again" kind="secondary" onPress={() => void refetch()} />}</>}</View>
            ) : (
                <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 60, paddingBottom: 40, gap: 24 }}>
                    <View style={{ gap: 12 }}>
                        <Txt v="display" accessibilityRole="header" style={{ fontSize: 42, lineHeight: 52 }}>{event.title}</Txt>
                        {event.description && <Txt v="lead">{event.description}</Txt>}
                    </View>
                    <View style={{ gap: 14 }}>
                        <Fact icon={Clock}>{`${eventTimes(event).day}, ${eventTimes(event).hours}`}</Fact>
                        {(event.location || event.is_virtual) && <Fact icon={event.is_virtual ? Video : MapPin}>{event.location || 'Online'}</Fact>}
                        <Fact icon={Users}>{event.group ? `For ${event.group.name}` : 'For everyone'}</Fact>
                    </View>
                    {link && state !== 'past' && <Button title={state === 'live' ? 'Join now' : 'Open the meeting link'} kind={state === 'live' ? 'primary' : 'secondary'} onPress={() => void Linking.openURL(link).catch(() => Alert.alert('The link could not be opened'))} />}
                    {state === 'past' ? <Txt color="muted">This event is over.</Txt> : (
                        <View style={{ gap: 12 }}>
                            <Txt v="section" accessibilityRole="header">Are you going?</Txt>
                            <View style={{ flexDirection: 'row', gap: 8 }}>
                                {CHOICES.map(choice => {
                                    const on = mine === choice.status;
                                    return (
                                        <Pressable key={choice.status} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => void answer(choice.status)} style={({ pressed }) => [styles.choice, { backgroundColor: on ? colors.accent : colors.surface, borderColor: on ? colors.accent : colors.border, transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
                                            <Txt style={{ fontFamily: FONT.bold, color: on ? colors.onAccent : colors.text }}>{choice.label}</Txt>
                                        </Pressable>
                                    );
                                })}
                            </View>
                            <ErrorText>{error}</ErrorText>
                        </View>
                    )}
                    <View style={{ gap: 12 }}>
                        <Txt color="muted">{going.length ? `${going.length} ${state === 'past' ? 'went' : 'going'}` : state === 'past' ? 'No one answered.' : 'No one yet. Be the first.'}</Txt>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                            {going.slice(0, 24).map(item => item.person && <Pressable key={item.user_id} accessibilityRole="button" accessibilityLabel={item.person.name} onPress={() => router.push(`/member/${item.user_id}`)}><Avatar name={item.person.name} url={item.person.avatar_url} size={44} /></Pressable>)}
                        </View>
                    </View>
                    {state !== 'past' && <Button title="Add to my calendar" kind="secondary" icon={<CalendarPlus size={20} color={colors.accentText} />} onPress={() => void addToPhone()} />}
                </ScrollView>
            )}
            <Confetti burst={burst} count={24} />
        </View>
    );
}

const styles = StyleSheet.create({
    fact: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
    choice: { flex: 1, minHeight: 58, borderRadius: 16, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
