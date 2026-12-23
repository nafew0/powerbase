import { useState } from 'react';
import { ActivityIndicator, Alert, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { communityRules, markRulesRead } from '@/api/game';
import { HtmlText } from '@/features/feed/HtmlText';
import { RULES } from '@/features/join/rules';
import { lookNow } from '@/game/useRewards';
import { useSession } from '@/session/SessionProvider';
import { FONT } from '@/theme/fonts';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import { Spark } from '@/ui/Spark';
import { goBack } from '@/ui/TopBar';
import { Txt } from '@/ui/Txt';

/** The team's own rules. Before signing in, and without a connection, the short list. */
export default function Rules() {
    const { userId } = useSession();
    const [done, setDone] = useState(false);
    const [busy, setBusy] = useState(false);
    const { data, isLoading } = useQuery({ queryKey: ['rules', userId], queryFn: communityRules, enabled: Boolean(userId), retry: 1 });
    const finish = async () => {
        setBusy(true);
        try { await markRulesRead(); setDone(true); lookNow(); goBack(); } catch { Alert.alert('That was not saved', 'Check your connection and try again.'); } finally { setBusy(false); }
    };
    return (
        <Page onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} seed={221} footer={data && !data.readAt && !done && <Button title="I have read the rules" busy={busy} onPress={() => void finish()} />}>
            <Txt v="title" accessibilityRole="header">{data?.title ?? 'Community rules'}</Txt>
            {isLoading ? <ActivityIndicator /> : data ? <HtmlText html={data.body} large /> : RULES.map(rule => (
                <View key={rule.title} accessible style={{ flexDirection: 'row', gap: 14 }}>
                    <View style={{ paddingTop: 2 }}><Spark size={20} /></View>
                    <Txt v="lead" style={{ flex: 1 }}><Txt v="lead" style={{ fontFamily: FONT.bold }}>{rule.title}</Txt> {rule.text}</Txt>
                </View>
            ))}
        </Page>
    );
}
