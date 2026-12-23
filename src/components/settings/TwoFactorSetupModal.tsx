import { useEffect, useId, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { APP_CONFIG } from '@/config/app';
import { supabase } from '@/services/supabase';
import { Button, Modal } from '@/ui';

interface TwoFactorSetupModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
}

type SetupStep = 'intro' | 'scan' | 'verify' | 'complete';

export default function TwoFactorSetupModal({ isOpen, onClose, onSuccess }: TwoFactorSetupModalProps) {
    const form = useId();
    const [step, setStep] = useState<SetupStep>('intro');
    const [secret, setSecret] = useState('');
    const [qrCode, setQrCode] = useState('');
    const [factorId, setFactorId] = useState('');
    const [verificationCode, setVerificationCode] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Reset state when modal opens
    useEffect(() => {
        if (isOpen) {
            setStep('intro');
            setSecret('');
            setQrCode('');
            setFactorId('');
            setVerificationCode('');
            setError(null);
        }
    }, [isOpen]);

    const handleClose = () => {
        if (!isLoading) {
            if (factorId && step !== 'complete') {
                void supabase.auth.mfa.unenroll({ factorId });
            }
            onClose();
        }
    };

    const startSetup = async () => {
        setIsLoading(true);
        setError(null);

        try {
            const { data, error: enrollError } = await supabase.auth.mfa.enroll({
                factorType: 'totp',
                friendlyName: `${APP_CONFIG.name} authenticator`,
            });
            if (enrollError) throw enrollError;
            setFactorId(data.id);
            setSecret(data.totp.secret);
            setQrCode(data.totp.qr_code);
            setStep('scan');
        } catch (err) {
            console.error('Second step not started:', err);
            setError('This did not start. Please try again later, or write to an admin.');
        } finally {
            setIsLoading(false);
        }
    };

    const verifyCode = async () => {
        if (verificationCode.length !== 6) {
            setError('Enter the six digits from your app.');
            return;
        }

        setIsLoading(true);
        setError(null);

        try {
            if (!factorId) throw new Error('This took too long. Close this and start again.');
            const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({
                factorId,
                code: verificationCode,
            });
            if (verifyError) throw verifyError;

            const { data: { session } } = await supabase.auth.getSession();
            const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
            if (session) {
                const statusResponse = await fetch(`${apiUrl}/api/auth/mfa/status`, {
                    headers: { Authorization: `Bearer ${session.access_token}` },
                });
                if (!statusResponse.ok) throw new Error('It is on, but your account page could not be updated. Reload the page.');
            }
            setStep('complete');
        } catch (err) {
            setError(err instanceof Error ? err.message : 'This code did not work. Please try again.');
        } finally {
            setIsLoading(false);
        }
    };

    const completeSetup = () => {
        onSuccess();
        onClose();
    };

    const footer = {
        intro: <><Button variant="secondary" className="min-h-11" disabled={isLoading} onClick={handleClose}>Not now</Button><Button className="min-h-11" disabled={isLoading} onClick={() => void startSetup()}>{isLoading ? 'One moment…' : 'Start'}</Button></>,
        scan: <Button className="min-h-11" onClick={() => { setError(null); setStep('verify'); }}>Continue</Button>,
        verify: <><Button variant="secondary" className="min-h-11" disabled={isLoading} onClick={() => setStep('scan')}>Back</Button><Button type="submit" form={form} className="min-h-11" disabled={isLoading || verificationCode.length !== 6}>{isLoading ? 'Checking…' : 'Turn on'}</Button></>,
        complete: <Button className="min-h-11" onClick={completeSetup}>Done</Button>,
    }[step];
    return (
        <Modal open={isOpen} onClose={step === 'complete' ? completeSetup : handleClose} title="Second step at sign-in" footer={footer}>
            <div className="space-y-4 text-sm text-pb-text">
                {step === 'intro' && <>
                    <p>After your password, PowerBase asks for a code from an app on your phone. Someone who knows your password still cannot get in.</p>
                    <p className="text-pb-muted">You need an authenticator app, such as Google Authenticator, Authy or your password manager.</p>
                </>}
                {step === 'scan' && <>
                    <p>Open your authenticator app and scan this code.</p>
                    {/* A QR code needs a light background in both themes */}
                    <div className="mx-auto w-fit rounded-xl bg-honest-starlight p-4"><img src={qrCode} alt="QR code for your authenticator app" className="h-48 w-48" /></div>
                    <div>
                        <p className="mb-1 text-pb-muted">You cannot scan? Type this key into the app:</p>
                        <code className="block select-all break-all rounded-xl border border-pb-border bg-pb-raised/50 px-3 py-2">{secret}</code>
                    </div>
                </>}
                {step === 'verify' && (
                    <form id={form} onSubmit={event => { event.preventDefault(); void verifyCode(); }}>
                        <label className="block">Six digits from your authenticator app
                            <input type="text" inputMode="numeric" autoComplete="one-time-code" autoFocus maxLength={6} placeholder="000000" value={verificationCode}
                                onChange={event => setVerificationCode(event.target.value.replace(/\D/g, '').slice(0, 6))} className="input mt-2 min-h-11 text-center text-2xl tracking-widest num" />
                        </label>
                    </form>
                )}
                {step === 'complete' && <p role="status" className="flex items-start gap-3"><ShieldCheck className="h-6 w-6 shrink-0 text-success" aria-hidden="true" />It is on. From now on you need a code from your app to sign in. If you lose your phone, write to an admin.</p>}
                {error && <p role="alert" className="text-danger">{error}</p>}
            </div>
        </Modal>
    );
}
