import { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { isFollowing, setFollowing } from '@/api/feed';
import { businessProfile, unlockProgress, type BusinessProfile } from '@/api/business';
import { memberPage, type MemberPage } from '@/api/members';
import { queryClient } from '@/api/query';
import { toggleStar } from '@/features/contacts/useStar';
import { Feed } from '@/features/feed/Feed';
import { waysToReach } from '@/features/profile/contact';
import { LockedProfile } from '@/features/profile/LockedProfile';
import { invitedText } from '@/features/profile/Marks';
import { SOCIAL_LABEL, SOCIAL_SITES } from '@/features/profile/links';
import { SafetySheet } from '@/features/safety/SafetySheet';
import { Confetti } from '@/game/Confetti';
import { tap } from '@/game/haptics';
import { useSession } from '@/session/SessionProvider';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { HONEST, LEAGUES } from '@/theme/tokens';
import { Avatar } from '@/ui/Avatar';
import { Badge } from '@/ui/Badge';
import { Button } from '@/ui/Button';
import { ChevronRight, Ellipsis, Globe, Star, type LucideIcon } from '@/ui/icons';
import { IconButton } from '@/ui/IconButton';
import { Photo } from '@/ui/Photo';
import { tellRefusal } from '@/ui/refused';
import { PhotoViewer } from '@/ui/PhotoViewer';
import { Sky } from '@/ui/Sky';
import { goBack, TopBar } from '@/ui/TopBar';
import { Txt } from '@/ui/Txt';

const openLink = (href: string) => void Linking.openURL(href).catch(() => undefined);

function Round({ icon: Icon, label, on, onPress }: { icon: LucideIcon; label: string; on?: boolean; onPress: () => void }) {
    const { colors } = useTheme();
    return (
        <Pressable accessibilityRole="button" accessibilityState={on === undefined ? undefined : { selected: on }} accessibilityLabel={label} onPress={() => { tap(); onPress(); }} style={({ pressed }) => [styles.round, { opacity: pressed ? 0.6 : 1 }]}>
            <View style={[styles.disc, { backgroundColor: on ? colors.accent : colors.raised }]}><Icon size={22} strokeWidth={1.7} color={on ? colors.onAccent : colors.text} fill={on ? colors.onAccent : 'none'} /></View>
            <Txt v="small" color="muted" style={{ fontSize: 13 }}>{label}</Txt>
        </Pressable>
    );
}

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => <View style={{ gap: 12, paddingHorizontal: 20 }}><Txt v="section" accessibilityRole="header">{title}</Txt>{children}</View>;
const Tag = ({ children, lit, color }: { children: string; lit?: boolean; color?: string }) => {
    const { colors } = useTheme();
    return <View style={[styles.tag, { borderColor: lit ? colors.accent : colors.border, backgroundColor: lit ? colors.accent : 'transparent' }]}>{color && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />}<Txt v="small" style={{ fontFamily: lit ? FONT.bold : FONT.body, color: lit ? colors.onAccent : colors.text }}>{children}</Txt></View>;
};

function Profile({ member, business, own }: { member: MemberPage; business: BusinessProfile | null; own: boolean }) {
    const { userId } = useSession();
    const { colors } = useTheme();
    const [open, setOpen] = useState<number | null>(null);
    const [burst, setBurst] = useState(0);
    const [saved, setSaved] = useState(false);
    const key = ['following', member.id];
    const { data: following } = useQuery({ queryKey: key, queryFn: () => isFollowing(userId!, member.id), enabled: Boolean(userId) && !own });
    const { data: progress } = useQuery({ queryKey: ['unlock'], queryFn: unlockProgress, enabled: own && business?.full_profile === false });
    const follow = () => {
        if (!userId) return;
        queryClient.setQueryData(key, !following);
        setFollowing(userId, member.id, !following).catch(error => { queryClient.setQueryData(key, following); tellRefusal(error); });
    };
    const first = member.name.split(' ')[0];
    const contacts = business?.contacts;
    const full = business?.full;
    const photos = (full?.photos ?? []).map((url, i) => ({ id: String(i), url }));
    const links = full ? SOCIAL_SITES.flatMap(site => (full.social_links[site] ? [{ label: SOCIAL_LABEL[site], href: full.social_links[site]! }] : [])) : [];
    if (full?.website) links.unshift({ label: 'Website', href: full.website });
    const where = [business?.trade, business?.area].filter(Boolean).join(', ');
    return (
        <View style={{ gap: 30, paddingBottom: 14 }}>
            <View style={{ alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingTop: 8 }}>
                <View><Avatar name={member.name} url={member.avatar_url} size={124} />{Boolean(business?.badges.length) && <View style={{ position: 'absolute', right: -6, bottom: -4 }}><Badge kind="holder" size={46} /></View>}</View>
                <Txt v="display" accessibilityRole="header" style={{ textAlign: 'center', fontSize: 42, lineHeight: 52 }}>{member.name}</Txt>
                {Boolean(where) && <Txt v="lead" color="accentText" style={{ textAlign: 'center' }}>{where}</Txt>}
                {business?.headline && <Txt v="section" style={{ textAlign: 'center' }}>{business.headline}</Txt>}
                {business && (business.badges.length > 0 || business.verified || business.invited) && (
                    <View style={styles.marks}>
                        {business.badges.map(badge => <View key={badge.league + badge.trade} style={styles.mark}><Badge kind="holder" size={22} /><Txt v="small" color="muted">{badge.trade}, {badge.league}</Txt></View>)}
                        {business.verified && <View style={styles.mark}><Badge kind="verified" size={22} /><Txt v="small" color="muted">Verified</Txt></View>}
                        {business.invited && <View style={styles.mark}><Badge kind="invited" size={22} /><Txt v="small" color="muted">{invitedText(business.invited_by)}</Txt></View>}
                    </View>
                )}
            </View>

            {!own && (
                <View style={{ gap: 20 }}>
                    <View style={styles.ways}>
                        {waysToReach(contacts).map(way => <Round key={way.label} icon={way.icon} label={way.label} onPress={() => openLink(way.href)} />)}
                        {business && <Round icon={Star} label={business.saved ? 'Saved' : 'Save'} on={business.saved} onPress={() => toggleStar({ user_id: member.id, name: member.name, saved: business.saved }, () => { setSaved(true); setBurst(n => n + 1); })} />}
                    </View>
                    {saved && business?.saved && (
                        <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/contacts', params: { open: member.id } })} style={[styles.toast, { backgroundColor: colors.surface }]}>
                            <Badge kind="star" size={40} />
                            <View style={{ flex: 1 }}><Txt v="strong">{first} is in your constellation</Txt><Txt v="small" color="muted">Add a private note</Txt></View>
                            <ChevronRight size={20} color={colors.faint} />
                        </Pressable>
                    )}
                    <View style={{ paddingHorizontal: 20, gap: 12 }}>
                        <Button title={`Message ${first}`} onPress={() => router.push(`/messages/${member.id}`)} />
                        {following !== undefined && <Button title={following ? 'Following' : 'Follow'} kind="secondary" onPress={follow} />}
                    </View>
                </View>
            )}
            {own && <View style={{ paddingHorizontal: 20 }}><Button title="Edit my profile" kind="secondary" onPress={() => router.push('/edit-profile')} /></View>}

            {photos.length > 0 && (
                <View style={{ gap: 12 }}>
                    <Txt v="section" accessibilityRole="header" style={{ paddingHorizontal: 20 }}>Recent work</Txt>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingHorizontal: 20 }}>
                        {photos.map((photo, i) => <Pressable key={photo.id} accessibilityRole="imagebutton" accessibilityLabel={`Work photo ${i + 1} of ${photos.length}`} onPress={() => setOpen(i)}><Photo url={photo.url} style={{ width: i % 2 ? 190 : 250, height: 310, borderRadius: 20 }} /></Pressable>)}
                    </ScrollView>
                    <PhotoViewer images={photos} open={open} onClose={() => setOpen(null)} label={i => `Work photo ${i + 1} by ${member.name}`} />
                </View>
            )}
            {full?.bio && <Section title="About"><Txt v="lead">{full.bio}</Txt></Section>}
            {business && (business.area || business.leagues.length > 0) && (
                <Section title={business.intent === 'find' ? 'Based in' : 'Works in'}>
                    <View style={styles.tags}>
                        {business.area && <Tag lit>{business.area}</Tag>}
                        {full?.areas.map(area => <Tag key={area.id}>{area.name}</Tag>)}
                        {business.leagues.map(league => <Tag key={league.slug} color={LEAGUES[league.name as keyof typeof LEAGUES]}>{league.name}</Tag>)}
                    </View>
                </Section>
            )}
            {links.length > 0 && <Section title="Links"><View style={styles.tags}>{links.map(link => <Pressable key={link.label} accessibilityRole="link" onPress={() => openLink(link.href)} style={[styles.link, { borderColor: `${HONEST.gold}73` }]}><Globe size={16} color={colors.accentText} /><Txt v="small" color="accentText">{link.label}</Txt></Pressable>)}</View></Section>}
            {business?.full_profile === false && <View style={{ paddingHorizontal: 20 }}><LockedProfile name={first} own={own} progress={progress ?? null} /></View>}
            <Txt v="section" accessibilityRole="header" style={{ paddingHorizontal: 20, marginBottom: -22 }}>Posts</Txt>
            <Confetti burst={burst} count={34} y={330} />
        </View>
    );
}

export default function MemberScreen() {
    const { id: asked } = useLocalSearchParams<{ id: string }>();
    const { userId } = useSession();
    const { colors, mode } = useTheme();
    const [menu, setMenu] = useState(false);
    const { data: member, isPending, isError, refetch } = useQuery({ queryKey: ['member', asked], queryFn: () => memberPage(asked) });
    const id = member?.id ?? '';
    const { data: business } = useQuery({ queryKey: ['business', id], queryFn: () => businessProfile(id), enabled: Boolean(id) });
    return (
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
            <LinearGradient colors={[HONEST.nebulaDeep, `${HONEST.nebulaDeep}00`]} style={[StyleSheet.absoluteFill, { height: 460, opacity: mode === 'night' ? 0.9 : 0.12 }]} />
            <Sky strength={0.45} seed={44} />
            <TopBar right={member && member.id !== userId && <IconButton icon={Ellipsis} size={22} label={`More about ${member.name}`} color={colors.faint} onPress={() => setMenu(true)} />} />
            <SafetySheet subject={member ? { kind: 'member', id: member.id, author: member } : null} open={menu} onClose={() => setMenu(false)} onBlocked={goBack} />
            {!member ? (
                <View style={{ padding: 32, gap: 16 }}>{isPending ? <ActivityIndicator color={colors.accent} /> : <><Txt color="muted" style={{ textAlign: 'center' }}>{isError ? 'This profile could not be loaded. Check your connection.' : 'This member is no longer here.'}</Txt>{isError && <Button title="Try again" kind="secondary" onPress={() => void refetch()} />}</>}</View>
            ) : <Feed author={id} empty={`${member.name} has not posted yet.`} header={<Profile member={member} business={business ?? null} own={id === userId} />} />}
        </View>
    );
}

const styles = StyleSheet.create({
    round: { alignItems: 'center', gap: 8, minWidth: 64 },
    disc: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
    ways: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12, paddingHorizontal: 12 },
    marks: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 16, marginTop: 4 },
    mark: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    tag: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, borderWidth: 1 },
    link: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 16, borderRadius: 22, borderWidth: 1 },
    toast: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 20, padding: 14, borderRadius: 20, borderWidth: 1, borderColor: `${HONEST.gold}73` },
});
