import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Confetti } from '@/game/Confetti';
import { rewardHaptic } from '@/game/haptics';
import { useTheme } from '@/theme/ThemeProvider';
import { Arc } from '@/ui/Arc';
import { Badge, type BadgeKind } from '@/ui/Badge';
import { Button } from '@/ui/Button';
import { Flame } from '@/ui/Flame';
import { Planet } from '@/ui/Planet';
import { PointsPill } from '@/ui/PointsPill';
import { Sky } from '@/ui/Sky';
import { Txt } from '@/ui/Txt';

const BADGES: BadgeKind[] = ['gold', 'silver', 'bronze', 'streak', 'star', 'verified', 'invited', 'holder'];

function Part({ title, children }: { title: string; children: ReactNode }) {
    return <View style={{ marginTop: 28, gap: 14 }}><Txt v="section" accessibilityRole="header">{title}</Txt><View style={styles.row}>{children}</View></View>;
}

/** Every custom component on one page, with sample values. Development only. */
export default function DesignKit() {
    const { colors, mode, setMode } = useTheme();
    const { top, bottom } = useSafeAreaInsets();
    const [burst, setBurst] = useState(0);
    if (!__DEV__) return <Redirect href="/" />;
    return (
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
            <Sky strength={0.7} seed={181} />
            <ScrollView contentContainerStyle={{ padding: 20, paddingTop: top + 16, paddingBottom: bottom + 40 }}>
                <Txt v="title" accessibilityRole="header">Design kit</Txt>
                <View style={[styles.row, { marginTop: 16 }]}>
                    <Button title={mode === 'night' ? 'Show Day' : 'Show Night'} kind="secondary" onPress={() => setMode(mode === 'night' ? 'day' : 'night')} />
                    <Button title="Close" kind="ghost" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
                </View>
                <Part title="Members">
                    <Planet name="Arif Khan" size={64} ring="gold" />
                    <Planet name="Imani Lee" size={64} ring="silver" />
                    <Planet name="Rosa Delgado" size={64} ring="bronze" />
                    <Planet name="Maya Reyes" size={64} />
                </Part>
                <Part title="Progress">
                    <Arc progress={0.778} size={120} label="18 hours 40 minutes left"><Txt v="strong">18h</Txt><Txt v="small" color="muted">40m</Txt></Arc>
                    <Arc progress={0.947} size={92} label="71 of 75 points"><Txt v="strong">71</Txt></Arc>
                    <Arc progress={0.5} size={72} stroke={4} label="2 of 4 lessons" />
                </Part>
                <Part title="Badges">{BADGES.map(kind => <Badge key={kind} kind={kind} size={60} />)}</Part>
                <Part title="Points and streak"><PointsPill points={71} streak={6} /><Flame size={44} /><Flame size={44} lit={false} /></Part>
                <Part title="Rewards">
                    <Button title="Confetti" onPress={() => { setBurst(n => n + 1); rewardHaptic(4); }} />
                </Part>
            </ScrollView>
            <Confetti burst={burst} count={90} />
        </View>
    );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 16 } });
