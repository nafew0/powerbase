import { useState } from 'react';
import { Alert, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { queryClient } from '@/api/query';
import { myReports, reportPoints } from '@/api/game';
import { easternDate } from '@/game/shared/format';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { Sheet } from '@/ui/Sheet';
import { Txt } from '@/ui/Txt';

/** Tells the team that points look wrong. The answer shows on the history page. */
export function ReportSheet({ open, onClose, userId }: { open: boolean; onClose: () => void; userId: string }) {
    const [text, setText] = useState('');
    const [sending, setSending] = useState(false);
    const send = async () => {
        setSending(true);
        try {
            await reportPoints(text);
            void queryClient.invalidateQueries({ queryKey: ['point-reports', userId] });
            setText('');
            onClose();
        } catch (error) { Alert.alert('Your message was not sent', (error as Error).message); } finally { setSending(false); }
    };
    return (
        <Sheet open={open} onClose={onClose}>
            <View style={{ gap: 18, paddingBottom: 8 }}>
                <Txt v="section" accessibilityRole="header">What looks wrong?</Txt>
                <Field label="Tell the team" hint="The day and the post help us find it." value={text} onChangeText={setText} multiline maxLength={1000} placeholder="My post on Tuesday earned no points" />
                <Button title="Send to the team" busy={sending} disabled={text.trim().length < 10} onPress={() => void send()} />
            </View>
        </Sheet>
    );
}

/** Earlier reports, each with the team's answer once there is one. */
export function Reports({ userId }: { userId: string }) {
    const { colors } = useTheme();
    const { data } = useQuery({ queryKey: ['point-reports', userId], queryFn: () => myReports(userId), staleTime: 0 });
    if (!data?.length) return null;
    return (
        <View style={{ gap: 4, marginTop: 28 }}>
            <Txt v="section" accessibilityRole="header">Your reports</Txt>
            {data.map(report => (
                <View key={report.id} style={{ gap: 6, paddingVertical: 14, borderBottomWidth: 1, borderColor: colors.border }}>
                    <Txt>{report.message}</Txt>
                    {report.answer ? <Txt style={{ color: colors.accentText }}>{report.answer}</Txt> : <Txt v="small" color="muted">{report.answered_at ? 'Closed by the team' : `Sent ${easternDate(report.created_at)}. The team will answer here.`}</Txt>}
                </View>
            ))}
        </View>
    );
}
