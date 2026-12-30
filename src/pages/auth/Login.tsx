import { PB_FEATURES } from '@/config/features';
import EmailCode from '@/features/join/EmailCode';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '@/services/supabase';
import { Mail, Loader2, Eye, EyeOff, Shield, CheckCircle, RefreshCw } from 'lucide-react';
import { APP_CONFIG } from '@/config/app';

type LoginStep = 'credentials' | '2fa' | 'email-not-confirmed';

export default function Login() {
    const [passwordMode, switchMode] = useState(false);
    return <>
        {PB_FEATURES.passwordAuth && passwordMode ? <PasswordLogin /> : <EmailCode />}
        {PB_FEATURES.passwordAuth && <button type="button" className="mt-4 min-h-11 w-full text-sm text-pb-accent-text"
            onClick={() => switchMode(!passwordMode)}>
            {passwordMode ? 'Use an email code' : 'Use a password'}
        </button>}
    </>;
}

function PasswordLogin() {
    const navigate = useNavigate();

    // Form state
    const [email, setEmail] = useState(APP_CONFIG.demo.enabled ? APP_CONFIG.demo.email : '');
    const [password, setPassword] = useState(APP_CONFIG.demo.enabled ? APP_CONFIG.demo.password : '');
    const [showPassword, setShowPassword] = useState(false);
    const [twoFactorCode, setTwoFactorCode] = useState('');
    const [mfaFactorId, setMfaFactorId] = useState('');

    // UI state
    const [step, setStep] = useState<LoginStep>('credentials');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [resendStatus, setResendStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
    const [unconfirmedEmail, setUnconfirmedEmail] = useState<string>('');

    const handleCredentialsSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setIsLoading(true);

        try {
            const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
            if (signInError) {
                if (signInError.message.toLowerCase().includes('email not confirmed')) {
                    setUnconfirmedEmail(email);
                    setStep('email-not-confirmed');
                    return;
                }
                throw signInError;
            }

            const [{ data: assurance, error: assuranceError }, { data: factors, error: factorsError }] = await Promise.all([
                supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
                supabase.auth.mfa.listFactors(),
            ]);
            if (assuranceError) throw assuranceError;
            if (factorsError) throw factorsError;

            if (assurance.nextLevel === 'aal2' && assurance.currentLevel !== 'aal2') {
                const verifiedFactor = factors.totp.find((factor) => factor.status === 'verified');
                if (!verifiedFactor) throw new Error('Your two-factor configuration is incomplete. Contact support.');
                setMfaFactorId(verifiedFactor.id);
                setStep('2fa');
            } else {
                navigate('/');
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to sign in');
        } finally {
            setIsLoading(false);
        }
    };

    const handle2FASubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setIsLoading(true);

        try {
            if (!mfaFactorId) throw new Error('No verified authenticator was found. Sign in again.');
            const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({
                factorId: mfaFactorId,
                code: twoFactorCode,
            });
            if (verifyError) throw verifyError;
            navigate('/');
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to verify code');
        } finally {
            setIsLoading(false);
        }
    };

    const handleBackToCredentials = () => {
        setStep('credentials');
        setTwoFactorCode('');
        setMfaFactorId('');
        setError(null);
        setResendStatus('idle');
    };

    const handleResendConfirmation = async () => {
        if (!unconfirmedEmail) return;

        setResendStatus('sending');
        setError(null);

        try {
            const { error } = await supabase.auth.resend({
                type: 'signup',
                email: unconfirmedEmail,
            });

            if (error) {
                throw error;
            }

            setResendStatus('sent');
        } catch (err) {
            console.error('Error resending confirmation email:', err);
            setResendStatus('error');
            setError(err instanceof Error ? err.message : 'Failed to resend confirmation email');
        }
    };

    // Tab toggle component
    const TabToggle = ({ active }: { active: 'login' | 'signup' }) => APP_CONFIG.features.signup && (
        <div className="flex bg-pb-raised rounded-xl p-1 mb-8">
            <Link
                to="/login"
                className={`flex-1 py-2.5 text-center text-sm font-medium rounded-lg transition-all duration-200 ${
                    active === 'login'
                        ? 'bg-pb-surface text-pb-text'
                        : 'text-pb-muted hover:text-pb-text'
                }`}
            >
                Login
            </Link>
            {APP_CONFIG.features.signup && (
                <Link
                    to="/signup"
                    className={`flex-1 py-2.5 text-center text-sm font-medium rounded-lg transition-all duration-200 ${
                        active === 'signup'
                            ? 'bg-pb-surface text-pb-text'
                            : 'text-pb-muted hover:text-pb-text'
                    }`}
                >
                    Sign Up
                </Link>
            )}
        </div>
    );

    // Email not confirmed step
    if (step === 'email-not-confirmed') {
        return (
            <div className="animate-fade-in">
                {/* Header */}
                <div className="text-center mb-6">
                    <div className="w-16 h-16 bg-warning/15 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Mail className="w-8 h-8 text-warning" />
                    </div>
                    <h1 className="text-2xl text-pb-text">
                        Email Not Confirmed
                    </h1>
                    <p className="text-pb-muted mt-2 text-sm">
                        Please confirm your email address to continue
                    </p>
                </div>

                {/* Email display */}
                <div className="bg-pb-raised rounded-lg px-4 py-3 mb-6 text-center">
                    <p className="font-medium text-pb-text text-sm">
                        {unconfirmedEmail}
                    </p>
                </div>

                {/* Instructions */}
                <div className="bg-pb-raised/50 rounded-lg p-4 mb-6">
                    <p className="text-sm text-pb-muted mb-3">
                        Check your email for a six-digit code.
                    </p>
                    <ol className="text-sm text-pb-muted space-y-2 list-decimal list-inside">
                        <li>Check your inbox (and spam folder)</li>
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

                {error && resendStatus === 'error' && (
                    <div className="mb-4 p-3 bg-danger/15 border border-danger/40 text-danger rounded-lg text-sm">
                        {error}
                    </div>
                )}

                {/* Actions */}
                <div className="space-y-3">
                    <button
                        onClick={handleResendConfirmation}
                        disabled={resendStatus === 'sending' || resendStatus === 'sent'}
                        className="btn-primary min-h-11 w-full"
                    >
                        {resendStatus === 'sending' ? (
                            <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                Sending...
                            </>
                        ) : resendStatus === 'sent' ? (
                            <>
                                <CheckCircle className="w-4 h-4" />
                                Email Sent
                            </>
                        ) : (
                            <>
                                <RefreshCw className="w-4 h-4" />
                                Resend Confirmation Email
                            </>
                        )}
                    </button>

                    <button
                        onClick={handleBackToCredentials}
                        className="btn-secondary min-h-11 w-full"
                    >
                        Back to Login
                    </button>
                </div>

                {/* Help text */}
                <p className="text-xs text-pb-muted mt-6 text-center">
                    Didn't receive the email? Check your spam folder or try resending.
                </p>
            </div>
        );
    }

    // Credentials step
    if (step === 'credentials') {
        return (
            <div className="animate-fade-in">
                {/* Tab Toggle */}
                <TabToggle active="login" />

                {/* Header */}
                <div className="text-center mb-8">
                    <h1 className="text-2xl text-pb-text">{APP_CONFIG.demo.enabled ? 'Explore Roost' : 'Welcome back'}</h1>
                    <p className="text-pb-muted mt-1 text-sm">{APP_CONFIG.demo.enabled ? 'A sample community, ready for you to explore.' : 'Sign in to your account to continue'}</p>
                </div>

                {APP_CONFIG.demo.enabled && <p className="mb-6 rounded-xl bg-pb-accent/15 p-4 text-sm text-pb-accent-text">Use the prefilled shared login below. This demo is read-only: accounts, content, and files cannot be changed. All people and community content are examples.</p>}

                {/* Error message */}
                {error && (
                    <div className="mb-6 p-3 bg-danger/15 border border-danger/40 text-danger rounded-lg text-sm">
                        {error}
                    </div>
                )}

                {/* Login form */}
                <form onSubmit={handleCredentialsSubmit} className="space-y-5">
                    {/* Email field */}
                    <div>
                        <label htmlFor="email" className="block text-sm font-medium text-pb-text mb-1.5">
                            Email
                        </label>
                        <input
                            id="email"
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="you@example.com"
                            required
                            className="input w-full"
                            disabled={isLoading}
                        />
                    </div>

                    {/* Password field */}
                    <div>
                        <label htmlFor="password" className="block text-sm font-medium text-pb-text mb-1.5">
                            Password
                        </label>
                        <div className="relative">
                            <input
                                id="password"
                                type={showPassword ? 'text' : 'password'}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Enter your password"
                                required
                                className="input w-full pr-10"
                                disabled={isLoading}
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-pb-muted hover:text-pb-muted transition-colors"
                            >
                                {showPassword ? (
                                    <EyeOff className="w-4 h-4" />
                                ) : (
                                    <Eye className="w-4 h-4" />
                                )}
                            </button>
                        </div>
                    </div>

                    {/* Forgot password link */}
                    {!APP_CONFIG.demo.enabled && <div className="flex justify-end">
                        <Link
                            to="/forgot-password"
                            className="text-sm text-pb-accent-text hover:text-pb-accent-text font-medium"
                        >
                            Forgot password?
                        </Link>
                    </div>}

                    {/* Submit button */}
                    <button
                        type="submit"
                        disabled={isLoading}
                        className="btn-primary w-full py-2.5"
                    >
                        {isLoading ? (
                            <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                <span>Signing in...</span>
                            </>
                        ) : (
                            <span>{APP_CONFIG.demo.enabled ? 'Explore the demo' : 'Sign In'}</span>
                        )}
                    </button>
                </form>
            </div>
        );
    }

    // 2FA step
    return (
        <div className="animate-fade-in">
            {/* Header */}
            <div className="text-center mb-8">
                <div className="w-16 h-16 bg-pb-accent/15 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Shield className="w-8 h-8 text-pb-accent-text" />
                </div>
                <h1 className="text-2xl text-pb-text">
                    Two-Factor Authentication
                </h1>
                <p className="text-pb-muted mt-2 text-sm">
                    Enter the 6-digit code from your authenticator app
                </p>
            </div>

            {/* Error message */}
            {error && (
                <div className="mb-6 p-3 bg-danger/15 border border-danger/40 text-danger rounded-lg text-sm">
                    {error}
                </div>
            )}

            {/* 2FA form */}
            <form onSubmit={handle2FASubmit} className="space-y-5">
                <div>
                        <label htmlFor="twoFactorCode" className="block text-sm font-medium text-pb-text mb-1.5">
                            Verification Code
                        </label>
                        <input
                            id="twoFactorCode"
                            type="text"
                            value={twoFactorCode}
                            onChange={(e) => {
                                const value = e.target.value.replace(/\D/g, '').slice(0, 6);
                                setTwoFactorCode(value);
                            }}
                            placeholder="000000"
                            required
                            maxLength={6}
                            className="input w-full text-center text-2xl tracking-widest font-mono"
                            disabled={isLoading}
                            autoFocus
                        />
                </div>

                {/* Submit button */}
                <button
                    type="submit"
                    disabled={isLoading || twoFactorCode.length !== 6}
                    className="btn-primary w-full py-2.5"
                >
                    {isLoading ? (
                        <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Verifying...</span>
                        </>
                    ) : (
                        <span>Verify & Sign in</span>
                    )}
                </button>
            </form>

            {/* Back to login */}
            <div className="mt-6 text-center">
                <button
                    type="button"
                    onClick={handleBackToCredentials}
                    className="text-sm text-pb-muted hover:text-pb-text"
                >
                    &larr; Back to login
                </button>
            </div>
        </div>
    );
}
