import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { answerFollowUp, closeRequest, type BuyerRequest, type Outcome } from '@/api/requests';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Choice } from '@/ui/Choice';
import { Sheet } from '@/ui/Sheet';
import { Txt } from '@/ui/Txt';
import { reloadRequests } from './useRequests';
import { peopleOn } from './words';

/** The people on this request, or someone else (an empty value). */
function WithWhom({ request, value, onChange }: { request: BuyerRequest; value?: string; onChange: (value: string) => void }) {
    return (
        <View>
            <Txt v="strong" accessibilityRole="header" style={{ marginBottom: 4 }}>With whom?</Txt>
            {[...peopleOn(request), { user_id: '', display_name: 'Someone else' }].map(person => <Choice key={person.user_id} label={person.display_name} on={value === person.user_id} onPress={() => onChange(person.user_id)} />)}
        </View>
    );
}

/** The question of day 3 and day 7. */
export function FollowUp({ request }: { request: BuyerRequest }) {
    const { colors } = useTheme();
    const [asking, setAsking] = useState(false);
    const [who, setWho] = useState<string>();
    const [busy, setBusy] = useState(false);
    const answer = async (value: 'yes' | 'no' | 'looking') => {
        setBusy(true);
        try { await answerFollowUp(request.id, value, who || undefined); setAsking(false); await reloadRequests(); } catch (error) { Alert.alert('That was not saved', (error as Error).message); } finally { setBusy(false); }
    };
    return (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.accent }]}>
            <Txt v="section" accessibilityRole="header">Have you talked to anyone?</Txt>
            <Txt v="small" color="muted">It is day {request.follow_up} of your {request.trade} request.</Txt>
            <View style={{ gap: 8, marginTop: 14 }}>
                <Button title="Yes" disabled={busy} onPress={() => setAsking(true)} />
                <View style={{ flexDirection: 'row', gap: 8 }}>
                    <View style={{ flex: 1 }}><Button title="No" kind="secondary" disabled={busy} onPress={() => void answer('no')} /></View>
                    <View style={{ flex: 1.4 }}><Button title="Still looking" kind="secondary" disabled={busy} onPress={() => void answer('looking')} /></View>
                </View>
            </View>
            <Sheet open={asking} onClose={() => setAsking(false)}>
                <View style={{ gap: 16 }}><WithWhom request={request} value={who} onChange={setWho} /><Button title="Save" busy={busy} disabled={who === undefined} onPress={() => void answer('yes')} /></View>
            </Sheet>
        </View>
    );
}

const OUTCOMES: [Outcome, string][] = [['connected', 'I connected with someone'], ['not_needed', 'I no longer need this'], ['no_match', 'I did not find the right person']];

export function CloseSheet({ request, open, onClose }: { request: BuyerRequest; open: boolean; onClose: () => void }) {
    const [outcome, setOutcome] = useState<Outcome | undefined>(request.connected ? 'connected' : undefined);
    const [who, setWho] = useState<string>();
    const [busy, setBusy] = useState(false);
    // Already answered on day 3 or 7: the database keeps that name.
    const askWho = outcome === 'connected' && !request.connected;
    const save = async () => {
        if (!outcome) return;
        setBusy(true);
        try { await closeRequest(request.id, outcome, askWho ? who || undefined : undefined); onClose(); await reloadRequests(); } catch (error) { Alert.alert('Your request is still open', (error as Error).message); } finally { setBusy(false); }
    };
    return (
        <Sheet open={open} onClose={onClose}>
            <View style={{ gap: 14 }}>
                <View style={{ gap: 4 }}><Txt v="section" accessibilityRole="header">How did it end?</Txt><Txt v="small" color="muted">No one can answer after this.</Txt></View>
                <View>{OUTCOMES.map(([value, label]) => <Choice key={value} label={label} on={outcome === value} onPress={() => setOutcome(value)} />)}</View>
                {askWho && <WithWhom request={request} value={who} onChange={setWho} />}
                <Button title="Close request" busy={busy} disabled={!outcome || (askWho && who === undefined)} onPress={() => void save()} />
            </View>
        </Sheet>
    );
}

const styles = StyleSheet.create({ card: { padding: 20, borderRadius: 24, borderWidth: 1 } });
