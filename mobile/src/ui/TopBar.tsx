import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';
import { ChevronLeft } from './icons';
import { IconButton } from './IconButton';
import { Txt } from './Txt';

export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

export function TopBar({ title, right }: { title?: string; right?: ReactNode }) {
    const { colors } = useTheme();
    const { top } = useSafeAreaInsets();
    return (
        <View style={[styles.bar, { paddingTop: top + 2 }]}>
            <IconButton icon={ChevronLeft} size={26} label="Back" color={colors.accentText} onPress={goBack} />
            <Txt v="strong" numberOfLines={1} style={{ flex: 1 }}>{title}</Txt>
            {right}
        </View>
    );
}

const styles = StyleSheet.create({ bar: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 48, paddingLeft: 6, paddingRight: 12, paddingBottom: 6 } });
