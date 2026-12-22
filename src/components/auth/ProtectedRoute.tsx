import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Loader2 } from 'lucide-react';

interface ProtectedRouteProps {
    redirectTo?: string;
    requirePremium?: boolean;
}

export default function ProtectedRoute({
    redirectTo = '/login',
    requirePremium = false,
}: ProtectedRouteProps) {
    const { profile, isPlatformModerator, isAuthenticated, isLoading: authLoading, isBanned, isPremium, isPremiumLoading, isEmailConfirmed } = useAuth();

    const { pathname } = useLocation();

    // Determine if we need to wait for loading
    const isLoading = authLoading || (requirePremium && isPremiumLoading);

    // Show loading state
    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-surface-50">
                <div className="flex flex-col items-center gap-3">
                    <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
                    <p className="text-sm text-surface-500">Loading...</p>
                </div>
            </div>
        );
    }

    // Redirect to login if not authenticated
    if (!isAuthenticated) {
        return <Navigate to={redirectTo} replace />;
    }

    // Redirect to email confirmation page if email not confirmed
    if (!isEmailConfirmed) {
        return <Navigate to="/confirm-email" replace />;
    }

    // Redirect to banned page if user is banned
    if (isBanned) {
        return <Navigate to="/banned" replace />;
    }

    if (!isPlatformModerator && (!profile || profile.member_status !== 'approved' ||
        (profile.invited_at && !profile.welcome_completed_at))) {
        // Applicants have these pages under /join (src/features/library).
        const destination = /^\/(library(\/|$)|how-it-works$)/.test(pathname) ? `/join${pathname}` : '/join';
        return <Navigate to={destination} replace />;
    }

    // Check for premium requirement
    if (requirePremium && !isPremium) {
        return <Navigate to="/upgrade" replace />;
    }

    // Render child routes
    return <Outlet />;
}
