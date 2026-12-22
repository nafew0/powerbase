import { View } from 'react-native';
import { router } from 'expo-router';
import { Button } from '@/ui/Button';
import { Screen } from '@/ui/Screen';
import { Txt } from '@/ui/Txt';

export default function MeScreen() {
    return (
        <Screen title="Me" seed={131}>
            <Txt v="lead" color="muted">Points, streak and rank arrive in M6.</Txt>
            {__DEV__ && (
                <View style={{ gap: 12, marginTop: 28 }}>
                    <Button title="Design kit" onPress={() => router.push('/design-kit')} />
                    <Button title="Welcome screen" kind="secondary" onPress={() => router.push('/welcome')} />
                </View>
            )}
        </Screen>
    );
}
