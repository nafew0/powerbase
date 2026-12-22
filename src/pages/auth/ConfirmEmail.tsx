import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Mail, RefreshCw, LogOut, CheckCircle } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/services/supabase';
import { APP_CONFIG } from '@/config/app';

export default function ConfirmEmail() {
    const { user, isEmailConfirmed, signOut, isLoading } = useAuth();
    const [resendStatus, setResendStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
    const [errorMessage, setErrorMessage] = useState('');

    // If not logged in, redirect to login
    if (!isLoading && !user) {
        return <Navigate to="/login" replace />;
    }

    // If email is confirmed, redirect to home
    if (!isLoading && isEmailConfirmed) {
        return <Navigate to="/" replace />;
    }

    const handleResendEmail = async () => {
        if (!user?.email) return;

        setResendStatus('sending');
        setErrorMessage('');

        try {
            const { error } = await supabase.auth.resend({
                type: 'signup',
                email: user.email,
            });

            if (error) {
                throw error;
            }

            setResendStatus('sent');
        } catch (error) {
            console.error('Error resending confirmation email:', error);
            setResendStatus('error');
            setErrorMessage(error instanceof Error ? error.message : 'Failed to resend email');
        }
    };

    const handleSignOut = async () => {
        try {
            await signOut();
        } catch (error) {
            console.error('Error signing out:', error);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-pb-raised/50 px-4">
            <div className="max-w-md w-full">
                <div className="bg-pb-surface rounded-xl p-8 text-center">
                    {/* Icon */}
                    <div className="w-16 h-16 bg-pb-accent/15 rounded-full flex items-center justify-center mx-auto mb-6">
                        <Mail className="w-8 h-8 text-pb-accent-text" />
                    </div>

                    {/* Title */}
                    <h1 className="text-2xl text-pb-text mb-2">
                        Confirm Your Email
                    </h1>

                    {/* Description */}
                    <p className="text-pb-muted mb-6">
                        We sent a six-digit code to
                    </p>

                    {/* Email display */}
                    <div className="bg-pb-raised rounded-lg px-4 py-3 mb-6">
                        <p className="font-medium text-pb-text">
                            {user?.email}
                        </p>
                    </div>

                    {/* Instructions */}
                    <div className="text-left bg-pb-raised/50 rounded-lg p-4 mb-6">
                        <p className="text-sm text-pb-muted mb-3">
                            To confirm your email
                        </p>
                        <ol className="text-sm text-pb-muted space-y-2 list-decimal list-inside">
                            <li>Open the email from {APP_CONFIG.name}</li>
                            <li><Link className="underline" to="/join">Choose “I have a code” on the join page</Link></li>
                            <li>Enter your email and code</li>
                        </ol>
                    </div>

                    {/* Resend status messages */}
                    {resendStatus === 'sent' && (
                        <div className="flex items-center justify-center gap-2 text-success mb-4">
                            <CheckCircle className="w-5 h-5" />
                            <span className="text-sm">Confirmation email sent!</span>
                        </div>
                    )}

                    {resendStatus === 'error' && (
                        <div className="text-danger text-sm mb-4">
                            {errorMessage || 'Failed to resend email. Please try again.'}
                        </div>
                    )}

                    {/* Actions */}
                    <div className="space-y-3">
                        <button
                            onClick={handleResendEmail}
                            disabled={resendStatus === 'sending' || resendStatus === 'sent'}
                            className="btn-primary min-h-11 w-full"
                        >
                            {resendStatus === 'sending' ? (
                                <>
                                    <RefreshCw className="w-5 h-5 animate-spin" />
                                    Sending...
                                </>
                            ) : resendStatus === 'sent' ? (
                                <>
                                    <CheckCircle className="w-5 h-5" />
                                    Email Sent
                                </>
                            ) : (
                                <>
                                    <RefreshCw className="w-5 h-5" />
                                    Resend Confirmation Email
                                </>
                            )}
                        </button>

                        <button
                            onClick={() => window.location.reload()}
                            className="btn-secondary min-h-11 w-full"
                        >
                            <RefreshCw className="w-5 h-5" />
                            I've Confirmed - Refresh
                        </button>

                        <button
                            onClick={handleSignOut}
                            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-pb-muted hover:text-pb-text transition-colors"
                        >
                            <LogOut className="w-5 h-5" />
                            Sign Out
                        </button>
                    </div>

                    {/* Help text */}
                    <p className="text-xs text-pb-muted mt-6">
                        Didn't receive the email? Check your spam folder or try resending.
                    </p>
                </div>
            </div>
        </div>
    );
}
