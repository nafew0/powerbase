import { useId, useState } from 'react';
import { supabase } from '@/services/supabase';
import { Button, Modal } from '@/ui';

interface TwoFactorDisableModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
}

export default function TwoFactorDisableModal({ isOpen, onClose, onSuccess }: TwoFactorDisableModalProps) {
    const form = useId();
    const [verificationCode, setVerificationCode] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleClose = () => {
        if (!isLoading) {
            setVerificationCode('');
            setError(null);
            onClose();
        }
    };

    const handleDisable = async () => {
        if (verificationCode.length !== 6) {
            setError('Enter the six digits from your app.');
            return;
        }

        setIsLoading(true);
        setError(null);

        try {
            const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
            if (factorsError) throw factorsError;
            const factor = factors.totp.find((item) => item.status === 'verified');
            if (!factor) throw new Error('No authenticator app is connected.');

            const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({
                factorId: factor.id,
                code: verificationCode,
            });
            if (verifyError) throw verifyError;

            const { error: unenrollError } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
            if (unenrollError) throw unenrollError;

            const { data: { session } } = await supabase.auth.getSession();
            const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
            if (session) {
                const response = await fetch(`${apiUrl}/api/auth/mfa/status`, {
                    headers: { Authorization: `Bearer ${session.access_token}` },
                });
                if (!response.ok) throw new Error('It is off, but your account page could not be updated. Reload the page.');
            }

            onSuccess();
            onClose();
        } catch (err) {
            setError(err instanceof Error ? err.message : 'It is still on. Please try again.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Modal open={isOpen} onClose={handleClose} title="Turn off the second step" footer={<>
            <Button variant="secondary" className="min-h-11" disabled={isLoading} onClick={handleClose}>Keep it on</Button>
            <Button type="submit" form={form} variant="danger" className="min-h-11" disabled={isLoading || verificationCode.length !== 6}>{isLoading ? 'Turning off…' : 'Turn off'}</Button>
        </>}>
            <form id={form} className="space-y-4 text-sm text-pb-text" onSubmit={event => { event.preventDefault(); void handleDisable(); }}>
                <p>After this, your password alone opens your account.</p>
                <label className="block">Code from your authenticator app
                    <input type="text" inputMode="numeric" autoComplete="one-time-code" autoFocus maxLength={6} placeholder="000000" value={verificationCode}
                        onChange={event => setVerificationCode(event.target.value.replace(/\D/g, '').slice(0, 6))} className="input mt-2 min-h-11 text-center text-xl tracking-widest num" />
                </label>
                {error && <p role="alert" className="text-danger">{error}</p>}
            </form>
        </Modal>
    );
}
