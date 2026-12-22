import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { tap } from '@/game/haptics';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { RADIUS } from '@/theme/tokens';
import { Check, ChevronDown } from './icons';
import { Sheet } from './Sheet';
import { Txt } from './Txt';

export interface PickerGroup { title?: string; options: { id: string; name: string }[] }

/** A field that opens a list. With `max` it takes several answers. */
export function Picker({ label, placeholder, groups, value, onChange, max = 1 }: { label: string; placeholder: string; groups: PickerGroup[]; value: string[]; onChange: (value: string[]) => void; max?: number }) {
    const { colors } = useTheme();
    const [open, setOpen] = useState(false);
    const names = groups.flatMap(group => group.options).filter(option => value.includes(option.id)).map(option => option.name);
    const choose = (id: string) => {
        tap();
        if (max === 1) { onChange([id]); setOpen(false); return; }
        onChange(value.includes(id) ? value.filter(item => item !== id) : value.length < max ? [...value, id] : value);
    };
    return (
        <View style={{ gap: 8 }}>
            <Txt v="small" style={{ fontFamily: FONT.bold }}>{label}</Txt>
            <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${names.join(', ') || placeholder}`} onPress={() => { tap(); setOpen(true); }} style={[styles.field, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Txt v="lead" color={names.length ? 'text' : 'faint'} style={{ flex: 1 }}>{names.join(', ') || placeholder}</Txt>
                <ChevronDown size={18} color={colors.faint} />
            </Pressable>
            <Sheet open={open} onClose={() => setOpen(false)}>
                <Txt v="section" accessibilityRole="header">{label}</Txt>
                {max > 1 && <Txt v="small" color="muted">{value.length} of {max} chosen</Txt>}
                <ScrollView style={{ maxHeight: 420, marginTop: 8 }}>
                    {groups.map((group, i) => (
                        <View key={group.title ?? i}>
                            {group.title && <Txt v="small" color="muted" style={{ marginTop: 12 }}>{group.title}</Txt>}
                            {group.options.map(option => {
                                const on = value.includes(option.id);
                                const full = !on && max > 1 && value.length >= max;
                                return (
                                    <Pressable key={option.id} accessibilityRole={max > 1 ? 'checkbox' : 'radio'} accessibilityState={{ checked: on, disabled: full }} disabled={full} onPress={() => choose(option.id)} style={[styles.option, { borderColor: colors.border, opacity: full ? 0.4 : 1 }]}>
                                        <Txt v="lead" style={{ flex: 1, fontFamily: on ? FONT.bold : FONT.body }}>{option.name}</Txt>
                                        {on && <Check size={20} strokeWidth={2.4} color={colors.accentText} />}
                                    </Pressable>
                                );
                            })}
                        </View>
                    ))}
                </ScrollView>
            </Sheet>
        </View>
    );
}

const styles = StyleSheet.create({
    field: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, borderRadius: RADIUS.input, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 12 },
    option: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, borderBottomWidth: StyleSheet.hairlineWidth },
});
