import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { siteLinks } from '@/api/safety';
import { tap } from '@/game/haptics';
import { setChoice, useChoice } from '@/game/settings';
import { useSession } from '@/session/SessionProvider';
import { useTheme, type ThemeMode } from '@/theme/ThemeProvider';
import { HONEST, ROLES } from '@/theme/tokens';
import { Ban, BellRing, FileText, LifeBuoy, LogOut, Pencil, ScrollText, ShieldCheck, Sparkles, Trash } from '@/ui/icons';
import { MenuRow } from '@/ui/MenuRow';
import { Sky } from '@/ui/Sky';
import { Toggle } from '@/ui/Toggle';
import { TopBar } from '@/ui/TopBar';
import { Txt } from '@/ui/Txt';

function Look({ mode }: { mode: ThemeMode }) {
    const theme = useTheme();
    const on = theme.mode === mode;
    const look = ROLES[mode];
    return (
        <Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => { tap(); theme.setMode(mode); }} style={[styles.look, { backgroundColor: look.bg, borderColor: on ? HONEST.gold : theme.colors.border }]}>
            <View style={[styles.orb, { backgroundColor: mode === 'night' ? HONEST.gold : HONEST.goldFrontier }]} />
            <Txt v="strong" style={{ color: look.text }}>{mode === 'night' ? 'Night' : 'Day'}</Txt>
        </Pressable>
    );
}

function Switch({ name, label, text }: { name: 'sound' | 'vibration' | 'calm'; label: string; text: string }) {
    const { colors } = useTheme();
    const on = useChoice(name);
    return <View style={[styles.row, { borderColor: colors.border }]}><View style={{ flex: 1 }}><Txt v="strong">{label}</Txt><Txt v="small" color="muted">{text}</Txt></View><Toggle label={label} on={on} onChange={value => { setChoice(name, value); tap(); }} /></View>;
}

export default function Settings() {
    const { signOut } = useSession();
    const { colors } = useTheme();
    const { bottom } = useSafeAreaInsets();
    const { data: links } = useQuery({ queryKey: ['site-links'], queryFn: siteLinks });
    const open = (url: string) => void Linking.openURL(url).catch(() => undefined);
    return (
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
            <Sky strength={0.5} seed={231} />
            <TopBar title="Settings" />
            <ScrollView contentContainerStyle={{ gap: 34, paddingHorizontal: 20, paddingTop: 10, paddingBottom: bottom + 40 }}>
                <View>
                    <Txt v="section" accessibilityRole="header">Look and feel</Txt>
                    <View style={{ flexDirection: 'row', gap: 12, marginVertical: 14 }}><Look mode="night" /><Look mode="day" /></View>
                    <Switch name="sound" label="Reward sounds" text="Silent mode always wins" />
                    <Switch name="vibration" label="Vibration" text="A small tap with buttons and rewards" />
                    <Switch name="calm" label="Less motion" text="No flying coins, confetti or moving sky" />
                </View>
                <View>
                    <Txt v="section" accessibilityRole="header">Your account</Txt>
                    <MenuRow icon={BellRing} label="Phone notifications" onPress={() => router.push('/alert-settings')} />
                    <MenuRow icon={Pencil} label="My profile" onPress={() => router.push('/edit-profile')} />
                    <MenuRow icon={Ban} label="Blocked members" onPress={() => router.push('/blocked')} />
                </View>
                <View>
                    <Txt v="section" accessibilityRole="header">Help</Txt>
                    <MenuRow icon={ScrollText} label="Community rules" onPress={() => router.push('/rules')} />
                    <MenuRow icon={Sparkles} label="How PowerBase works" onPress={() => router.push('/library?open=how-it-works')} />
                    {links?.email && <MenuRow icon={LifeBuoy} label="Contact support" onPress={() => open(`mailto:${links.email}`)} />}
                    {links?.terms && <MenuRow icon={FileText} label="Terms" onPress={() => open(links.terms!)} />}
                    {links?.privacy && <MenuRow icon={ShieldCheck} label="Privacy policy" onPress={() => open(links.privacy!)} />}
                </View>
                <View>
                    <MenuRow icon={LogOut} label="Sign out" onPress={() => void signOut()} />
                    <MenuRow icon={Trash} danger label="Delete my account" onPress={() => router.push('/delete-account')} />
                    {__DEV__ && <MenuRow icon={Sparkles} label="Design kit" onPress={() => router.push('/design-kit')} />}
                </View>
                <Txt v="small" color="faint" style={{ textAlign: 'center' }}>PowerBase {Constants.expoConfig?.version}</Txt>
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    look: { flex: 1, height: 112, justifyContent: 'flex-end', padding: 16, borderRadius: 20, borderWidth: 2 },
    orb: { position: 'absolute', right: 16, top: 16, width: 36, height: 36, borderRadius: 18 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 72, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
});
