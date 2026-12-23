import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { FONT } from '@/theme/fonts';
import { Arc } from '@/ui/Arc';
import { Txt } from '@/ui/Txt';
import { holderTime } from './words';

/** The badge holder's 24 hours, running down. The large one also counts the seconds. */
export function HolderRing({ opensAt, large, children }: { opensAt: string; large?: boolean; children?: string }) {
    const [now, setNow] = useState(Date.now());
    const lastHour = Date.parse(opensAt) - now < 3_600_000;
    useEffect(() => { const timer = setInterval(() => setNow(Date.now()), large || lastHour ? 1000 : 20_000); return () => clearInterval(timer); }, [large, lastHour]);
    const { value, big, small, spoken } = holderTime(opensAt, now);
    const seconds = Math.floor(Math.max(0, Date.parse(opensAt) - now) / 1000) % 60;
    if (!large) return (
        <Arc size={92} stroke={5} progress={value} label={spoken}>
            <View style={{ alignItems: 'center' }}><Txt v="strong" maxFontSizeMultiplier={1.1} style={{ fontVariant: ['tabular-nums'], lineHeight: 21 }}>{big}</Txt><Txt v="small" color="muted" maxFontSizeMultiplier={1.1} style={{ fontSize: 12, lineHeight: 15, fontVariant: ['tabular-nums'] }}>{small}</Txt></View>
        </Arc>
    );
    return (
        <Arc size={240} stroke={7} progress={value} label={`${spoken}. ${children ?? ''}`}>
            <View style={{ alignItems: 'center', width: 160 }}>
                <Txt maxFontSizeMultiplier={1} style={{ fontFamily: FONT.display, fontSize: 56, lineHeight: 68, fontVariant: ['tabular-nums'] }}>{big}</Txt>
                <Txt maxFontSizeMultiplier={1} color="accentText" style={{ fontFamily: FONT.display, fontSize: 24, lineHeight: 30, fontVariant: ['tabular-nums'] }}>{lastHour ? small : `${small} ${seconds}s`}</Txt>
                {children && <Txt v="small" color="muted" maxFontSizeMultiplier={1.1} style={{ fontSize: 13, lineHeight: 17, marginTop: 6, textAlign: 'center' }}>{children}</Txt>}
            </View>
        </Arc>
    );
}
