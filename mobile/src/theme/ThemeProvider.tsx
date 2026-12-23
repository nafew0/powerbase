import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { setChoice, useChoice } from '@/game/settings';
import { ROLES, type Roles } from './tokens';

export type ThemeMode = 'night' | 'day';

interface Theme {
    mode: ThemeMode;
    colors: Roles;
    setMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<Theme | null>(null);

/** Night is the default. The phone remembers the choice. */
export function ThemeProvider({ children }: { children: ReactNode }) {
    const mode: ThemeMode = useChoice('day') ? 'day' : 'night';
    const value = useMemo(() => ({ mode, colors: ROLES[mode], setMode: (next: ThemeMode) => setChoice('day', next === 'day') }), [mode]);
    return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** Night whatever the member chose: the celebrations play under a night sky. */
export function NightTheme({ children }: { children: ReactNode }) {
    const theme = useTheme();
    const value = useMemo(() => ({ ...theme, mode: 'night' as const, colors: ROLES.night }), [theme]);
    return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
    const theme = useContext(ThemeContext);
    if (!theme) throw new Error('useTheme must be used inside ThemeProvider');
    return theme;
}
