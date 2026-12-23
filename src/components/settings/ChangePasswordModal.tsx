import { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { supabase } from '@/services/supabase';
import { Button, Modal } from '@/ui';

interface ChangePasswordModalProps {
    isOpen: boolean;
    onClose: () => void;
}

function problem(password: string): string | null {
    if (password.length < 8) return 'Your new password needs at least 8 characters.';
    if (!/[A-Z]/.test(password)) return 'Your new password needs a capital letter.';
    if (!/[a-z]/.test(password)) return 'Your new password needs a small letter.';
    if (!/[0-9]/.test(password)) return 'Your new password needs a number.';
    return null;
}

function PasswordField({ label, value, onChange, autoComplete, hint, disabled }: { label: string; value: string; onChange: (value: string) => void; autoComplete: string; hint?: string; disabled: boolean }) {
    const id = useId();
    const [shown, setShown] = useState(false);
    return (
        <div>
            <label htmlFor={id} className="label">{label}</label>
            <div className="relative">
                <input id={id} type={shown ? 'text' : 'password'} value={value} disabled={disabled} autoComplete={autoComplete} aria-describedby={hint ? `${id}-hint` : undefined} onChange={event => onChange(event.target.value)} className="input min-h-11 pr-12" />
                <button type="button" aria-label={shown ? `Hide: ${label.toLowerCase()}` : `Show: ${label.toLowerCase()}`} aria-pressed={shown} onClick={() => setShown(!shown)} className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center rounded-xl text-pb-muted hover:text-pb-text">
                    {shown ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
            </div>
            {hint && <p id={`${id}-hint`} className="mt-1 text-xs text-pb-muted">{hint}</p>}
        </div>
    );
}

export default function ChangePasswordModal({ isOpen, onClose }: ChangePasswordModalProps) {
    const form = useId();
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);

    const close = () => {
        if (isLoading) return;
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setError('');
        setSuccess(false);
        onClose();
    };

    const save = async () => {
        const wrong = problem(newPassword)
            ?? (newPassword !== confirmPassword ? 'The two new passwords are not the same.' : null)
            ?? (currentPassword === newPassword ? 'Choose a password you do not use now.' : null);
        if (wrong) return setError(wrong);
        setError('');
        setIsLoading(true);
        try {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) throw new Error('Please sign in again.');
            // The server checks the current password and changes it
            const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:3000'}/api/auth/change-password`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
                body: JSON.stringify({ currentPassword, newPassword }),
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Your password was not changed. Please try again.');
            setSuccess(true);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Your password was not changed. Please try again.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Modal open={isOpen} onClose={close} title="Change password" footer={success ? <Button className="min-h-11" onClick={close}>Done</Button> : <>
            <Button variant="secondary" className="min-h-11" disabled={isLoading} onClick={close}>Cancel</Button>
            <Button type="submit" form={form} className="min-h-11" disabled={isLoading || !currentPassword || !newPassword || !confirmPassword}>{isLoading ? 'Saving…' : 'Change password'}</Button>
        </>}>
            {success ? <p role="status" className="text-sm text-pb-text">Your password is changed. Use it the next time you sign in.</p> : (
                <form id={form} className="space-y-4" onSubmit={event => { event.preventDefault(); void save(); }}>
                    <PasswordField label="Current password" autoComplete="current-password" value={currentPassword} onChange={setCurrentPassword} disabled={isLoading} />
                    <PasswordField label="New password" autoComplete="new-password" value={newPassword} onChange={setNewPassword} disabled={isLoading} hint="At least 8 characters, with a capital letter, a small letter and a number." />
                    <PasswordField label="New password again" autoComplete="new-password" value={confirmPassword} onChange={setConfirmPassword} disabled={isLoading} />
                    {error && <p role="alert" className="text-sm text-danger">{error}</p>}
                </form>
            )}
        </Modal>
    );
}
