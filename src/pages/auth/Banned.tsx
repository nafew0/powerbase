import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Ban, LogOut, Clock, AlertCircle } from 'lucide-react';

export default function Banned() {
    const { isAuthenticated, isBanned, banInfo, signOut, isLoading } = useAuth();
    const navigate = useNavigate();

    // Redirect if not authenticated or not banned
    useEffect(() => {
        if (!isLoading) {
            if (!isAuthenticated) {
                navigate('/login', { replace: true });
            } else if (!isBanned) {
                navigate('/', { replace: true });
            }
        }
    }, [isAuthenticated, isBanned, isLoading, navigate]);

    const handleSignOut = async () => {
        await signOut();
        navigate('/login', { replace: true });
    };

    // Format expiration date
    const formatExpirationDate = (date: Date) => {
        return new Intl.DateTimeFormat('en-US', {
            dateStyle: 'full',
            timeStyle: 'short',
        }).format(date);
    };

    // Calculate time remaining
    const getTimeRemaining = (expiresAt: Date) => {
        const now = new Date();
        const diff = expiresAt.getTime() - now.getTime();

        if (diff <= 0) return 'Expired';

        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

        if (days > 0) return `${days} day${days > 1 ? 's' : ''}, ${hours} hour${hours > 1 ? 's' : ''}`;
        if (hours > 0) return `${hours} hour${hours > 1 ? 's' : ''}, ${minutes} minute${minutes > 1 ? 's' : ''}`;
        return `${minutes} minute${minutes > 1 ? 's' : ''}`;
    };

    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-pb-raised/50">
                <p className="text-pb-muted">Loading...</p>
            </div>
        );
    }

    return (
        <div className="min-h-screen flex items-center justify-center bg-pb-raised/50 px-4">
            <div className="max-w-md w-full">
                <div className="card dark:shadow-none overflow-hidden">
                    {/* Header */}
                    <div className="border-b border-pb-border px-6 py-8 text-center">
                        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-danger/15 mb-4">
                            <Ban className="w-8 h-8 text-danger" />
                        </div>
                        <h1 className="text-2xl text-pb-text">You cannot open PowerBase right now</h1>
                        <p className="mt-2 text-sm text-pb-muted">An admin removed or suspended your account.</p>
                    </div>

                    {/* Content */}
                    <div className="p-6 space-y-6">
                        {/* Reason */}
                        {banInfo?.reason && (
                            <div className="bg-pb-raised/50 rounded-lg p-4">
                                <div className="flex items-start gap-3">
                                    <AlertCircle className="w-5 h-5 text-pb-muted mt-0.5 flex-shrink-0" />
                                    <div>
                                        <p className="text-sm font-medium text-pb-text">Reason</p>
                                        <p className="text-sm text-pb-muted mt-1">{banInfo.reason}</p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Duration */}
                        <div className="bg-pb-raised/50 rounded-lg p-4">
                            <div className="flex items-start gap-3">
                                <Clock className="w-5 h-5 text-pb-muted mt-0.5 flex-shrink-0" />
                                <div>
                                    <p className="text-sm font-medium text-pb-text">How long</p>
                                    {banInfo?.isPermanent ? (
                                        <p className="text-sm text-danger mt-1 font-medium">
                                            There is no end date.
                                        </p>
                                    ) : banInfo?.expiresAt ? (
                                        <div className="mt-1 space-y-1">
                                            <p className="text-sm text-pb-muted">
                                                Until {formatExpirationDate(banInfo.expiresAt)}
                                            </p>
                                            <p className="text-sm text-pb-accent-text font-medium">
                                                Left: {getTimeRemaining(banInfo.expiresAt)}
                                            </p>
                                        </div>
                                    ) : null}
                                </div>
                            </div>
                        </div>

                        {/* Help text */}
                        <p className="text-sm text-pb-muted text-center">
                            Is this a mistake? Write to the person who invited you or to an admin.
                        </p>

                        <p className="text-sm text-center"><a href="/delete-account" className="text-pb-accent-text underline">Delete my account</a></p>

                        {/* Sign out button */}
                        <button
                            onClick={handleSignOut}
                            className="btn-secondary min-h-11 w-full"
                        >
                            <LogOut className="w-4 h-4" />
                            Sign out
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
