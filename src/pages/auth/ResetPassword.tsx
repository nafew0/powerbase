import { PB_FEATURES } from '@/config/features';
import { Navigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Lock, Loader2, Eye, EyeOff, Check, AlertCircle } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export default function ResetPassword() {
    return PB_FEATURES.passwordAuth ? <PasswordForm /> : <Navigate to="/login" replace />;
}

function PasswordForm() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const token = searchParams.get('token');

    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [isValidating, setIsValidating] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);
    const [isValidToken, setIsValidToken] = useState<boolean | null>(null);

    // Password requirements
    const passwordRequirements = [
        { label: 'At least 8 characters', test: (p: string) => p.length >= 8 },
        { label: 'Contains a number', test: (p: string) => /\d/.test(p) },
        { label: 'Contains a letter', test: (p: string) => /[a-zA-Z]/.test(p) },
    ];

    // Validate token on mount
    useEffect(() => {
        const validateToken = async () => {
            if (!token) {
                setIsValidToken(false);
                setIsValidating(false);
                return;
            }

            try {
                const response = await fetch(`${API_URL}/api/auth/validate-token`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({ token }),
                });

                const data = await response.json();
                setIsValidToken(data.valid === true);
            } catch (err) {
                console.error('Error validating token:', err);
                setIsValidToken(false);
            } finally {
                setIsValidating(false);
            }
        };

        validateToken();
    }, [token]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        // Validate passwords match
        if (password !== confirmPassword) {
            setError('Passwords do not match');
            return;
        }

        // Validate password requirements
        const allRequirementsMet = passwordRequirements.every((req) =>
            req.test(password)
        );
        if (!allRequirementsMet) {
            setError('Password does not meet all requirements');
            return;
        }

        setIsLoading(true);

        try {
            const response = await fetch(`${API_URL}/api/auth/reset-password`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ token, password }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Failed to reset password');
            }

            setSuccess(true);

            // Redirect to login after 3 seconds
            setTimeout(() => {
                navigate('/login');
            }, 3000);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to reset password');
        } finally {
            setIsLoading(false);
        }
    };

    // Loading state while validating token
    if (isValidating) {
        return (
            <div className="card p-8 animate-fade-in text-center max-w-md w-full mx-auto">
                <Loader2 className="w-8 h-8 animate-spin text-pb-accent-text mx-auto mb-4" />
                <p className="text-pb-muted">Verifying reset link...</p>
            </div>
        );
    }

    // Invalid or expired token
    if (isValidToken === false) {
        return (
            <div className="card p-8 animate-fade-in text-center max-w-md w-full mx-auto">
                <div className="w-16 h-16 bg-danger/15 rounded-full flex items-center justify-center mx-auto mb-4">
                    <AlertCircle className="w-8 h-8 text-danger" />
                </div>
                <h1 className="text-2xl text-pb-text mb-2">Invalid or Expired Link</h1>
                <p className="text-pb-muted mb-6">
                    This password reset link is invalid or has expired. Please request a new one.
                </p>
                <Link to="/forgot-password" className="btn-primary w-full py-2.5">
                    Request New Link
                </Link>
            </div>
        );
    }

    // Success state
    if (success) {
        return (
            <div className="card p-8 animate-fade-in text-center max-w-md w-full mx-auto">
                <div className="w-16 h-16 bg-success/15 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Check className="w-8 h-8 text-success" />
                </div>
                <h1 className="text-2xl text-pb-text mb-2">Password Reset!</h1>
                <p className="text-pb-muted mb-6">
                    Your password has been successfully reset. Redirecting you to the login page...
                </p>
                <Link to="/login" className="btn-primary w-full py-2.5">
                    Go to Login
                </Link>
            </div>
        );
    }

    return (
        <div className="card p-8 animate-fade-in max-w-md w-full mx-auto">
            {/* Header */}
            <div className="text-center mb-8">
                <h1 className="text-2xl text-pb-text">Reset Password</h1>
                <p className="text-pb-muted mt-2">Enter your new password below</p>
            </div>

            {/* Error message */}
            {error && (
                <div className="mb-6 p-3 bg-danger/15 border border-danger/40 text-danger rounded-lg text-sm flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            {/* Reset form */}
            <form onSubmit={handleSubmit} className="space-y-5">
                {/* New Password field */}
                <div>
                    <label htmlFor="password" className="label">
                        New Password
                    </label>
                    <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-pb-muted" />
                        <input
                            id="password"
                            type={showPassword ? 'text' : 'password'}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Enter new password"
                            required
                            className="input pl-10 pr-10"
                            disabled={isLoading}
                        />
                        <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-pb-muted hover:text-pb-muted"
                        >
                            {showPassword ? (
                                <EyeOff className="w-4 h-4" />
                            ) : (
                                <Eye className="w-4 h-4" />
                            )}
                        </button>
                    </div>

                    {/* Password requirements */}
                    <div className="mt-2 space-y-1">
                        {passwordRequirements.map((req, index) => {
                            const isMet = req.test(password);
                            return (
                                <div
                                    key={index}
                                    className={`flex items-center gap-2 text-xs ${isMet ? 'text-success' : 'text-pb-muted'
                                        }`}
                                >
                                    <div
                                        className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${isMet ? 'bg-success border-success' : 'border-pb-border'
                                            }`}
                                    >
                                        {isMet && <Check className="w-2.5 h-2.5 text-white" />}
                                    </div>
                                    <span>{req.label}</span>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Confirm Password field */}
                <div>
                    <label htmlFor="confirmPassword" className="label">
                        Confirm New Password
                    </label>
                    <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-pb-muted" />
                        <input
                            id="confirmPassword"
                            type={showPassword ? 'text' : 'password'}
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Confirm new password"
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
                            <span>Resetting...</span>
                        </>
                    ) : (
                        <span>Reset Password</span>
                    )}
                </button>
            </form>
        </div>
    );
}
