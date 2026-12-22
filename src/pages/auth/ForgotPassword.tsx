import { PB_FEATURES } from '@/config/features';
import { Navigate } from 'react-router-dom';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, Loader2, ArrowLeft, Check } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export default function ForgotPassword() {
    return PB_FEATURES.passwordAuth ? <PasswordForm /> : <Navigate to="/login" replace />;
}

function PasswordForm() {
    const [email, setEmail] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setIsLoading(true);

        try {
            const response = await fetch(`${API_URL}/api/auth/request-reset`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ email }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Failed to send reset email');
            }

            setSuccess(true);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to send reset email');
        } finally {
            setIsLoading(false);
        }
    };

    // Success state
    if (success) {
        return (
            <div className='max-w-md w-full mx-auto'>
                <div className="card p-8 animate-fade-in text-center">
                <div className="w-16 h-16 bg-success/15 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Check className="w-8 h-8 text-success" />
                </div>
                <h1 className="text-2xl text-pb-text mb-2">Check your email</h1>
                <p className="text-pb-muted mb-6">
                    If an account exists with <strong>{email}</strong>, we've sent a password reset link.
                    The link will expire in 1 hour.
                </p>
                <p className="text-pb-muted text-sm mb-6">
                    Don't see the email? Check your spam folder.
                </p>
                <Link to="/login" className="btn-primary w-full py-2.5">
                    Back to login
                </Link>
            </div>
            </div>
        );
    }

    return (
        <div className="card p-8 animate-fade-in max-w-md w-full mx-auto">
            {/* Back link */}
            <Link
                to="/login"
                className="inline-flex items-center gap-1 text-sm text-pb-muted hover:text-pb-text mb-6"
            >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to login</span>
            </Link>

            {/* Header */}
            <div className="text-center mb-8">
                <h1 className="text-2xl text-pb-text">Forgot password?</h1>
                <p className="text-pb-muted mt-2">
                    No worries, we'll send you reset instructions
                </p>
            </div>

            {/* Error message */}
            {error && (
                <div className="mb-6 p-3 bg-danger/15 border border-danger/40 text-danger rounded-lg text-sm">
                    {error}
                </div>
            )}

            {/* Reset form */}
            <form onSubmit={handleSubmit} className="space-y-5">
                {/* Email field */}
                <div>
                    <label htmlFor="email" className="label">
                        Email address
                    </label>
                    <div className="relative">
                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-pb-muted" />
                        <input
                            id="email"
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="you@example.com"
                            required
                            className="input pl-10"
                            disabled={isLoading}
                        />
                    </div>
                </div>

                {/* Submit button */}
                <button
                    type="submit"
                    disabled={isLoading}
                    className="btn-primary w-full py-2.5"
                >
                    {isLoading ? (
                        <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Sending...</span>
                        </>
                    ) : (
                        <span>Reset password</span>
                    )}
                </button>
            </form>
        </div>
    );
}
