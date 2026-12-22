import { View } from 'react-native';
import { router } from 'expo-router';
import { RULES } from '@/features/join/rules';
import { FONT } from '@/theme/fonts';
import { Page } from '@/ui/Page';
import { Spark } from '@/ui/Spark';
import { Txt } from '@/ui/Txt';

export default function Rules() {
    return (
        <Page onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} seed={221}>
            <Txt v="title" accessibilityRole="header">Community rules</Txt>
            {RULES.map(rule => (
                <View key={rule.title} accessible style={{ flexDirection: 'row', gap: 14 }}>
                    <View style={{ paddingTop: 2 }}><Spark size={20} /></View>
                    <Txt v="lead" style={{ flex: 1 }}><Txt v="lead" style={{ fontFamily: FONT.bold }}>{rule.title}</Txt> {rule.text}</Txt>
                </View>
            ))}
        </Page>
    );
}
