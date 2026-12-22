import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { classroomFiles, classroomOutline, listClassrooms, type LessonFile } from '@/api/learn';
import { groupMembers, setMembership } from '@/api/leagues';
import { queryClient } from '@/api/query';
import { Feed } from '@/features/feed/Feed';
import { LessonPath } from '@/features/learn/LessonPath';
import { openFile } from '@/features/learn/openFile';
import { useSession } from '@/session/SessionProvider';
import { useTheme } from '@/theme/ThemeProvider';
import { Avatar } from '@/ui/Avatar';
import { Button } from '@/ui/Button';
import { ErrorText } from '@/ui/ErrorText';
import { CalendarDays, FileText } from '@/ui/icons';
import { IconButton } from '@/ui/IconButton';
import { Sky } from '@/ui/Sky';
import { Tabs } from '@/ui/Tabs';
import { TopBar } from '@/ui/TopBar';
import { Txt } from '@/ui/Txt';
import { usePull } from '@/ui/usePull';

const SECTIONS = ['Lessons', 'Discussion', 'Members'] as const;
const size = (bytes: number | null) => (!bytes ? '' : bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1_000_000).toFixed(1)} MB`);

function FileRow({ file }: { file: LessonFile }) {
    const { colors } = useTheme();
    const [busy, setBusy] = useState(false);
    const open = async () => {
        setBusy(true);
        await openFile(file.url, file.name).catch(() => Alert.alert('The file could not be opened', 'Check your connection and try again.'));
        setBusy(false);
    };
    return (
        <Pressable accessibilityRole="button" accessibilityLabel={`Open ${file.name}`} disabled={busy} onPress={() => void open()} style={[styles.file, { borderColor: colors.border, backgroundColor: colors.surface }]}>
            {busy ? <ActivityIndicator color={colors.accent} /> : <FileText size={22} strokeWidth={1.6} color={colors.accentText} />}
            <View style={{ flex: 1 }}><Txt numberOfLines={1}>{file.name}</Txt>{file.size ? <Txt v="small" color="muted">{size(file.size)}</Txt> : null}</View>
        </Pressable>
    );
}

export default function ClassroomScreen() {
    const { slug } = useLocalSearchParams<{ slug: string }>();
    const { userId } = useSession();
    const { colors } = useTheme();
    const [section, setSection] = useState<(typeof SECTIONS)[number]>('Lessons');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const { data: rooms, isPending } = useQuery({ queryKey: ['classrooms'], queryFn: () => listClassrooms(userId!), enabled: Boolean(userId) });
    const room = rooms?.find(item => item.slug === slug);
    const lessons = useQuery({ queryKey: ['outline', room?.id], queryFn: () => classroomOutline(room!.id, userId!), enabled: Boolean(room && userId) });
    const { data: files = [] } = useQuery({ queryKey: ['files', room?.id], queryFn: () => classroomFiles(room!.id), enabled: Boolean(room) });
    const { data: members } = useQuery({ queryKey: ['members', room?.id], queryFn: () => groupMembers(room!.id, 200), enabled: Boolean(room) && section === 'Members' });
    const pull = usePull(lessons.refetch);
    const next = useMemo(() => lessons.data?.flatMap(module => module.lessons).find(lesson => !lesson.done)?.id ?? null, [lessons.data]);
    const loose = files.filter(file => !file.module_id);

    async function join() {
        if (!room || !userId) return;
        setBusy(true);
        setError(null);
        try {
            await setMembership(room.id, userId, true);
            await Promise.all([queryClient.invalidateQueries({ queryKey: ['classrooms'] }), queryClient.invalidateQueries({ queryKey: ['members', room.id] })]);
        } catch { setError('That did not work. Check your connection and try again.'); } finally { setBusy(false); }
    }

    return (
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
            <Sky strength={0.8} seed={201} />
            <TopBar title={room?.name} right={room && <IconButton icon={CalendarDays} label={`${room.name} events`} color={colors.accentText} onPress={() => router.push({ pathname: '/calendar', params: { group: room.id, name: room.name } })} />} />
            {!room ? <View style={{ padding: 32 }}>{isPending ? <ActivityIndicator color={colors.accent} /> : <Txt color="muted">This classroom does not exist, or it is private.</Txt>}</View> : <>
                <Tabs items={SECTIONS} value={section} onChange={setSection} />
                {section === 'Lessons' && (
                    <ScrollView contentContainerStyle={{ paddingTop: 16, paddingBottom: 50 }} refreshControl={<RefreshControl {...pull} tintColor={colors.accent} />}>
                        {!room.joined && (
                            <View style={{ paddingHorizontal: 20, paddingBottom: 20, gap: 12 }}>
                                {room.description && <Txt v="lead" color="muted">{room.description}</Txt>}
                                <ErrorText>{error}</ErrorText>
                                <Button title={`Join ${room.name}`} busy={busy} onPress={() => void join()} />
                            </View>
                        )}
                        {lessons.isPending ? <ActivityIndicator color={colors.accent} style={{ margin: 32 }} /> : lessons.isError ? (
                            <View style={{ gap: 16, padding: 20 }}><Txt color="muted">The lessons could not be loaded. Check your connection.</Txt><Button title="Try again" kind="secondary" onPress={() => void lessons.refetch()} /></View>
                        ) : !lessons.data.length ? <Txt color="muted" style={{ padding: 20 }}>No lessons yet. They will show up here.</Txt> : lessons.data.map(module => (
                            <View key={module.id} style={{ marginBottom: 20 }}>
                                <View style={{ paddingHorizontal: 20, gap: 4, marginBottom: 6 }}>
                                    <Txt v="section" accessibilityRole="header">{module.title}</Txt>
                                    {module.description && <Txt color="muted">{module.description}</Txt>}
                                </View>
                                <LessonPath module={module} nextId={next} />
                                <View style={styles.files}>{files.filter(file => file.module_id === module.id).map(file => <FileRow key={file.id} file={file} />)}</View>
                            </View>
                        ))}
                        {loose.length > 0 && <View style={styles.files}><Txt v="section" accessibilityRole="header">Files</Txt>{loose.map(file => <FileRow key={file.id} file={file} />)}</View>}
                    </ScrollView>
                )}
                {section === 'Discussion' && (
                    <Feed group={room.id} empty="No one has asked anything yet. Be the first." header={room.joined
                        ? <View style={{ padding: 20, paddingBottom: 8 }}><Button title="Write a post" kind="secondary" onPress={() => router.push({ pathname: '/compose', params: { league: room.id, name: room.name } })} /></View>
                        : <Txt color="muted" style={{ padding: 20 }}>Join the classroom to take part.</Txt>} />
                )}
                {section === 'Members' && (
                    <FlatList
                        data={members}
                        keyExtractor={member => member.id}
                        contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 8, paddingBottom: 50 }}
                        ListEmptyComponent={members ? <Txt color="muted" style={{ paddingVertical: 16 }}>No members yet.</Txt> : <ActivityIndicator color={colors.accent} style={{ margin: 32 }} />}
                        renderItem={({ item }) => (
                            <Pressable accessibilityRole="button" accessibilityLabel={item.name} onPress={() => router.push(`/member/${item.id}`)} style={[styles.member, { borderColor: colors.border }]}>
                                <Avatar name={item.name} url={item.avatar_url} size={48} />
                                <View style={{ flex: 1 }}><Txt v="strong">{item.name}</Txt>{(item.league_role === 'admin' || item.league_role === 'moderator') && <Txt v="small" color="accentText">Teacher</Txt>}</View>
                            </Pressable>
                        )}
                    />
                )}
            </>}
        </View>
    );
}

const styles = StyleSheet.create({
    files: { paddingHorizontal: 20, gap: 10 },
    file: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 16, borderWidth: 1 },
    member: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 72, borderBottomWidth: StyleSheet.hairlineWidth },
});
