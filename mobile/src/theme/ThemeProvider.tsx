import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { ROLES, type Roles } from './tokens';

export type ThemeMode = 'night' | 'day';

interface Theme {
    mode: ThemeMode;
    colors: Roles;
    setMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<Theme | null>(null);

/** Night is the default. Remembering the choice arrives with Settings (M8). */
export function ThemeProvider({ children }: { children: ReactNode }) {
    const [mode, setMode] = useState<ThemeMode>('night');
    const value = useMemo(() => ({ mode, colors: ROLES[mode], setMode }), [mode]);
    return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
    const theme = useContext(ThemeContext);
    if (!theme) throw new Error('useTheme must be used inside ThemeProvider');
    return theme;
}
