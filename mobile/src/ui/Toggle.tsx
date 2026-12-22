import { Platform, Switch, View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';

/** iOS reports more height for a switch than it draws, which breaks centring. */
const SIZE = Platform.OS === 'ios' ? { width: 63, height: 28 } : undefined;

export function Toggle({ label, on, disabled, onChange }: { label: string; on: boolean; disabled?: boolean; onChange: (on: boolean) => void }) {
    const { colors } = useTheme();
    return (
        <View style={SIZE}>
            <Switch accessibilityLabel={label} disabled={disabled} value={on} onValueChange={onChange} trackColor={{ true: colors.accent, false: colors.raised }} ios_backgroundColor={colors.raised} />
        </View>
    );
}
