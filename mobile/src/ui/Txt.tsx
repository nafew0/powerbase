import { Text, type TextProps, type TextStyle } from 'react-native';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import type { Roles } from '@/theme/tokens';

const VARIANTS = {
    hero: { fontFamily: FONT.display, fontSize: 104, lineHeight: 132, letterSpacing: -5 },
    display: { fontFamily: FONT.display, fontSize: 46, lineHeight: 60, letterSpacing: -0.7 },
    title: { fontFamily: FONT.display, fontSize: 34, lineHeight: 43, letterSpacing: -0.5 },
    section: { fontFamily: FONT.display, fontSize: 24, lineHeight: 31, letterSpacing: -0.35 },
    lead: { fontFamily: FONT.body, fontSize: 17, lineHeight: 26 },
    body: { fontFamily: FONT.body, fontSize: 15, lineHeight: 22 },
    strong: { fontFamily: FONT.bold, fontSize: 16, lineHeight: 22 },
    small: { fontFamily: FONT.body, fontSize: 14, lineHeight: 20 },
    tab: { fontFamily: FONT.medium, fontSize: 11, lineHeight: 14 },
} satisfies Record<string, TextStyle>;

/** Text that may grow with the phone's text size, but not enough to break these. */
const MAX_SCALE: Partial<Record<keyof typeof VARIANTS, number>> = { hero: 1, display: 1.2, title: 1.3, tab: 1.15 };

interface TxtProps extends TextProps {
    v?: keyof typeof VARIANTS;
    color?: keyof Roles;
}

export function Txt({ v = 'body', color = 'text', style, ...props }: TxtProps) {
    const { colors } = useTheme();
    return <Text maxFontSizeMultiplier={MAX_SCALE[v] ?? 1.6} {...props} style={[VARIANTS[v], { color: colors[color] }, style]} />;
}
