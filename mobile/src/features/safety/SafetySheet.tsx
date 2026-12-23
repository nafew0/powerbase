import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { blockMember, REASONS, reportItem, type ItemKind, type ReasonCode } from '@/api/safety';
import { queryClient } from '@/api/query';
import { useSession } from '@/session/SessionProvider';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Choice } from '@/ui/Choice';
import { ErrorText } from '@/ui/ErrorText';
import { Field } from '@/ui/Field';
import { Ban, Flag, ShieldCheck } from '@/ui/icons';
import { Sheet, SheetItem } from '@/ui/Sheet';
import { Toggle } from '@/ui/Toggle';
import { Txt } from '@/ui/Txt';
import { canBlock } from './people';

export interface Subject { kind: ItemKind; id: string; author: { id: string; username: string; name: string; role?: string | null } }
type Step = 'menu' | 'report' | 'block' | 'done';

/** Someone went out of sight or came back: nothing on the phone may show the old picture. */
export function peopleChanged(): void {
    queryClient.removeQueries({ type: 'inactive' });
    void queryClient.invalidateQueries();
}

/**
 * The three dots, everywhere: the page's own choices, then report and block.
 * One sheet with steps, because iOS cannot open a second one while the first closes.
 */
export function SafetySheet({ subject, open, onClose, onBlocked, panel, children }: {
    subject: Subject | null; open: boolean; onClose: () => void;
    /** The member is gone from every list now: leave a page that is about them. */
    onBlocked?: () => void;
    /** Shown in place of the choices, such as "Delete this post?". */
    panel?: ReactNode; children?: ReactNode;
}) {
    const { userId, me } = useSession();
    const { colors } = useTheme();
    const [step, setStep] = useState<Step>('menu');
    const [reason, setReason] = useState<ReasonCode>();
    const [note, setNote] = useState('');
    const [both, setBoth] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [reported, setReported] = useState(false);
    const blocked = useRef(false);
    useEffect(() => { if (open) { setStep('menu'); setReason(undefined); setNote(''); setBoth(false); setError(null); setReported(false); blocked.current = false; } }, [open]);
    if (!subject) return null;
    const { kind, id, author } = subject;
    const own = author.id === userId;
    const mayBlock = !own && canBlock(author, me?.role);
    const first = author.name.split(' ')[0];

    // The lists reload only after the sheet is gone: the card that holds it may go too.
    const close = () => { onClose(); if (blocked.current) { blocked.current = false; setTimeout(() => { onBlocked?.(); peopleChanged(); }, 350); } };
    const run = async (work: () => Promise<void>) => { setBusy(true); setError(null); try { await work(); setStep('done'); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } };
    const block = async () => { await blockMember(author.id); blocked.current = true; };
    const report = async () => {
        if (!reported) { await reportItem(kind, id, reason!, note); setReported(true); }
        if (both) await block();
    };

    return (
        <Sheet open={open} onClose={close}>
            {panel ?? (step === 'menu' ? <>
                {children}
                {!own && <SheetItem icon={Flag} label={`Report ${kind === 'member' ? first : `this ${kind}`}`} onPress={() => setStep('report')} />}
                {mayBlock && <SheetItem icon={Ban} danger label={`Block ${author.name}`} onPress={() => setStep('block')} />}
            </> : step === 'report' ? (
                <View style={{ gap: 12 }}>
                    <Txt v="section" accessibilityRole="header">What is wrong?</Txt>
                    <View>{REASONS.map(([code, label]) => <Choice key={code} label={label} on={reason === code} onPress={() => setReason(code)} />)}</View>
                    <Field label="Anything the team should know?" value={note} onChangeText={setNote} maxLength={500} placeholder="Optional" />
                    {kind === 'message' && <Txt v="small" color="muted">The team sees this message and the two before and after it, not the rest of your chat.</Txt>}
                    {mayBlock && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 56 }}><View style={{ flex: 1 }}><Txt v="strong">Block {first} too</Txt><Txt v="small" color="muted">You no longer see each other</Txt></View><Toggle label={`Block ${first} too`} on={both} onChange={setBoth} /></View>}
                    <ErrorText>{error}</ErrorText>
                    <Button title="Send report" busy={busy} disabled={!reason} onPress={() => void run(report)} />
                </View>
            ) : step === 'block' ? (
                <View style={{ gap: 12 }}>
                    <Txt v="section" accessibilityRole="header">Block {author.name}?</Txt>
                    <Txt color="muted">You no longer see each other’s posts, comments, profiles and requests. Your chat is hidden, and neither of you can write to the other.</Txt>
                    <Txt color="muted">{first} is not told. You can undo this in Settings.</Txt>
                    <ErrorText>{error}</ErrorText>
                    <Button title={`Block ${first}`} busy={busy} onPress={() => void run(block)} />
                    <Button title="Cancel" kind="secondary" disabled={busy} onPress={close} />
                </View>
            ) : (
                <View accessibilityLiveRegion="polite" style={{ alignItems: 'center', gap: 12, paddingTop: 10 }}>
                    <ShieldCheck size={60} strokeWidth={1.2} color={colors.good} />
                    <Txt v="title" accessibilityRole="header" style={{ textAlign: 'center' }}>{reported ? 'Thank you' : `${first} is blocked`}</Txt>
                    <Txt color="muted" style={{ textAlign: 'center' }}>{[reported && `The team will look at this. ${first} is not told who reported it.`, blocked.current && `You will not see ${first} again. You can undo that in Settings.`].filter(Boolean).join(' ')}</Txt>
                    <View style={{ alignSelf: 'stretch', marginTop: 6 }}><Button title="Done" onPress={close} /></View>
                </View>
            ))}
        </Sheet>
    );
}

/** Only the writer and the team still see something that was hidden. */
export function HiddenNote({ what }: { what: 'post' | 'comment' }) {
    const { colors } = useTheme();
    return <View style={{ padding: 14, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}><Txt v="small" color="muted">The team hid this {what}. Only you and the team see it. The reason is in your alerts.</Txt></View>;
}
