import { Outlet, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { Logo } from '@/ui/Logo';
import { EASE } from '@/ui/tokens';

/** Soft nebula and a faint starfield behind the sign-in screens (docs/DESIGN.md §8). */
function NebulaBackdrop() {
    return (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute -right-40 -top-40 h-[36rem] w-[36rem] rounded-full bg-honest-nebula-glow/10 blur-3xl dark:bg-honest-nebula-glow/25" />
            <div className="absolute -bottom-48 -left-40 h-[34rem] w-[34rem] rounded-full bg-honest-nebula-haze/10 blur-3xl dark:bg-honest-nebula-haze/35" />
            <div className="absolute left-1/3 top-1/2 h-72 w-72 rounded-full bg-honest-gold/10 blur-3xl" />
            <div className="pb-stars absolute inset-0 opacity-60" />
        </div>
    );
}

export default function AuthLayout() {
    const location = useLocation();
    const isMainAuth = ['/login', '/signup'].includes(location.pathname);

    // Forgot password, reset password and similar: one centred column
    if (!isMainAuth) {
        return (
            <div className="relative flex min-h-screen items-center justify-center">
                <NebulaBackdrop />
                <div className="relative z-10 w-full px-4 py-8">
                    <Outlet />
                </div>
            </div>
        );
    }

    // Sign in and sign up: brand panel on wide screens, form on the right
    return (
        <div className="relative flex min-h-screen flex-col lg:flex-row">
            <NebulaBackdrop />

            <div className="relative hidden flex-col justify-center p-12 lg:flex lg:w-[48%] xl:w-[45%]">
                <motion.div
                    className="mx-auto w-full max-w-md"
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.7, ease: EASE.out }}
                >
                    <Logo size={56} tagline />
                    <p className="eyebrow mt-12 text-pb-accent-text">A private commerce community</p>
                    <h1 className="mt-3 text-5xl font-medium leading-[1.05] text-pb-text">
                        Do business with the people you know.
                    </h1>
                    <p className="mt-6 text-lg text-pb-muted">
                        Find trusted local businesses, get introduced, and win the week. Every post and comment earns points,
                        streaks and badges.
                    </p>
                </motion.div>
            </div>

            <div className="relative flex min-h-screen flex-1 items-center justify-center overflow-y-auto px-5 py-8 sm:px-8 lg:min-h-0">
                <div className="w-full max-w-[420px] lg:max-w-md">
                    <div className="mb-8 flex justify-center lg:hidden">
                        <Logo size={44} />
                    </div>
                    <div className="card p-6 sm:p-8">
                        <Outlet />
                    </div>
                </div>
            </div>
        </div>
    );
}
