import { PB_FEATURES } from '@/config/features';
import { APP_CONFIG } from '@/config/app';
import { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { updateProfile, isUsernameAvailable, isValidUsername } from '@/services/profile';
import { uploadImage } from '@/services/s3';
import { supabase } from '@/services/supabase';
import AlertSettings from '@/features/alerts/AlertSettings';
import BlockedMembers from '@/features/moderation/BlockedMembers';
import { DeleteAccountDialog } from '@/features/moderation/DeleteAccount';
import AvatarUpload from '@/components/profile/AvatarUpload';
import SubscriptionBadge from '@/components/common/SubscriptionBadge';
import { subscriptionService } from '@/services/subscription';
import ChangePasswordModal from '@/components/settings/ChangePasswordModal';
import TwoFactorSetupModal from '@/components/settings/TwoFactorSetupModal';
import TwoFactorDisableModal from '@/components/settings/TwoFactorDisableModal';
import { Ban, Bell, Check, CreditCard, ImageIcon, Shield, User } from 'lucide-react';
import { Button, Card, Skeleton, tell } from '@/ui';

type SettingsTab = 'profile' | 'account' | 'privacy' | 'subscription' | 'notifications';

const TABS: { id: SettingsTab; label: string; icon: typeof User }[] = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'account', label: 'Account', icon: Shield },
    { id: 'subscription', label: 'Subscription', icon: CreditCard },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'privacy', label: 'Privacy', icon: Ban },
];

export default function Settings() {
    const { user, profile, refreshProfile, signOut } = useAuth();
    // Emails and other pages link to one tab: /settings?tab=notifications
    const [params, setParams] = useSearchParams();
    const activeTab: SettingsTab = TABS.find(tab => tab.id === params.get('tab') && (PB_FEATURES.payments || tab.id !== 'subscription'))?.id ?? 'profile';
    const setActiveTab = (tab: SettingsTab) => setParams({ tab }, { replace: true });
    const [isChangePasswordModalOpen, setIsChangePasswordModalOpen] = useState(false);
    const [is2FASetupModalOpen, setIs2FASetupModalOpen] = useState(false);
    const [is2FADisableModalOpen, setIs2FADisableModalOpen] = useState(false);
    const [is2FAEnabled, setIs2FAEnabled] = useState(false);
    const [is2FALoading, setIs2FALoading] = useState(true);
    const [isDeletingAccount, setIsDeletingAccount] = useState(false);
    const closeDelete = useCallback(() => setIsDeletingAccount(false), []);

    // Form state
    const [formData, setFormData] = useState({
        display_name: '',
        username: '',
    });
    const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
    const [coverUrl, setCoverUrl] = useState<string | null>(null);
    const [isCoverUploading, setIsCoverUploading] = useState(false);
    const coverInput = useRef<HTMLInputElement>(null);

    // UI state
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'taken' | 'invalid'>('idle');

    // Fetch 2FA status
    const fetch2FAStatus = useCallback(async () => {
        if (!user || APP_CONFIG.demo.enabled) { setIs2FALoading(false); return; }

        try {
            setIs2FALoading(true);
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) return;

            const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
            const response = await fetch(`${apiUrl}/api/auth/mfa/status`, {
                headers: {
                    'Authorization': `Bearer ${session.access_token}`,
                },
            });

            if (response.ok) {
                const data = await response.json();
                setIs2FAEnabled(data.enabled);
            }
        } catch (err) {
            console.error('Failed to fetch 2FA status:', err);
        } finally {
            setIs2FALoading(false);
        }
    }, [user]);

    // Initialize form with profile data
    useEffect(() => {
        if (profile) {
            setFormData({
                display_name: profile.display_name || '',
                username: profile.username || '',
            });
            setAvatarUrl(profile.avatar_url);
            setCoverUrl(profile.cover_url || null);
        }
    }, [profile]);

    // Fetch 2FA status on mount
    useEffect(() => {
        fetch2FAStatus();
    }, [fetch2FAStatus]);

    // Check username availability with debounce
    useEffect(() => {
        const checkUsername = async () => {
            const username = formData.username.toLowerCase().trim();

            // Skip if same as current username
            if (profile && username === profile.username) {
                setUsernameStatus('idle');
                return;
            }

            // Validate format
            if (!isValidUsername(username)) {
                if (username.length > 0) {
                    setUsernameStatus('invalid');
                } else {
                    setUsernameStatus('idle');
                }
                return;
            }

            setUsernameStatus('checking');

            try {
                const available = await isUsernameAvailable(username, user?.id);
                setUsernameStatus(available ? 'available' : 'taken');
            } catch {
                setUsernameStatus('idle');
            }
        };

        const timeout = setTimeout(checkUsername, 500);
        return () => clearTimeout(timeout);
    }, [formData.username, profile, user?.id]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
    };

    const handleAvatarUpload = async (url: string) => {
        if (!user) return;
        // Saved at once. AvatarUpload shows what went wrong.
        await updateProfile(user.id, { avatar_url: url });
        setAvatarUrl(url);
        await refreshProfile();
        tell('Your new photo is saved.');
    };

    const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file || !user) return;

        setIsCoverUploading(true);
        try {
            const result = await uploadImage(file);
            setCoverUrl(result.url);
            await updateProfile(user.id, { cover_url: result.url });
            await refreshProfile();
        } catch (err) {
            console.error('Failed to upload cover photo:', err);
            tell(err instanceof Error ? err.message : 'The cover photo was not saved. Please try again.', { bad: true });
        } finally {
            setIsCoverUploading(false);
        }
    };

    const handleRemoveCover = async () => {
        if (!user) return;
        setIsCoverUploading(true);
        try {
            await updateProfile(user.id, { cover_url: null });
            setCoverUrl(null);
            await refreshProfile();
        } catch (err) {
            console.error('Failed to remove cover photo:', err);
            tell('The cover photo was not removed. Please try again.', { bad: true });
        } finally {
            setIsCoverUploading(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user) return;

        setError(null);

        // Validate
        if (!formData.display_name.trim()) {
            setError('Enter your name.');
            return;
        }

        if (!isValidUsername(formData.username)) {
            setError('A username has 3 to 30 characters: letters, numbers, _ and -.');
            return;
        }

        if (usernameStatus === 'taken') {
            setError('This username is taken. Choose another one.');
            return;
        }

        setIsLoading(true);

        try {
            await updateProfile(user.id, {
                display_name: formData.display_name.trim(),
                username: formData.username.toLowerCase().trim(),
            });

            await refreshProfile();
            tell('Saved.');
        } catch (err) {
            setError(err instanceof Error ? err.message : 'This was not saved. Please try again.');
        } finally {
            setIsLoading(false);
        }
    };

    if (!user || !profile) {
        return <div role="status" aria-label="Loading your settings" className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8"><Skeleton className="h-8 w-40" /><Skeleton className="h-96 w-full" rounded="rounded-2xl" /></div>;
    }

    const usernameHint = {
        idle: '3 to 30 characters: letters, numbers, _ and -.',
        checking: 'Checking…',
        available: 'This username is free.',
        taken: 'This username is taken.',
        invalid: '3 to 30 characters: letters, numbers, _ and -.',
    }[usernameStatus];
    const usernameBad = usernameStatus === 'taken' || usernameStatus === 'invalid';

    return (
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <h1 className="mb-4 text-2xl text-pb-text lg:mb-6">Settings</h1>

            {APP_CONFIG.demo.enabled && <p className="mb-6 text-sm text-pb-muted">Settings are read-only in this shared demo.</p>}

            <div className="flex flex-col gap-4 lg:flex-row lg:gap-8">
                <nav aria-label="Settings" className="flex shrink-0 gap-1 lg:w-52 lg:flex-col lg:self-start">
                    {TABS.filter(tab => PB_FEATURES.payments || tab.id !== 'subscription').map(tab => {
                        const Icon = tab.icon;
                        const isActive = activeTab === tab.id;
                        return (
                            <button key={tab.id} type="button" aria-current={isActive ? 'page' : undefined} onClick={() => setActiveTab(tab.id)}
                                className={`flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl border px-1 text-xs font-medium transition-colors sm:min-h-11 sm:flex-row sm:gap-2 sm:text-sm lg:w-full lg:flex-none lg:justify-start lg:gap-3 lg:px-3 ${isActive ? 'border-pb-accent/50 bg-pb-accent/10 text-pb-accent-text' : 'border-transparent text-pb-muted hover:bg-pb-raised/60 hover:text-pb-text'}`}>
                                <Icon className="h-4 w-4 lg:h-5 lg:w-5" aria-hidden="true" />{tab.label}
                            </button>
                        );
                    })}
                </nav>

                <fieldset disabled={APP_CONFIG.demo.enabled} className="m-0 min-w-0 max-w-2xl flex-1 border-0 p-0">
                    {activeTab === 'profile' && (
                        <div className="space-y-4">
                            <Card className="space-y-6">
                                <h2 className="text-lg text-pb-text">Photo and name</h2>
                                <AvatarUpload currentUrl={avatarUrl} displayName={formData.display_name} userId={user.id} onUpload={handleAvatarUpload} size="xl" />
                                <form onSubmit={handleSubmit} className="space-y-4">
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <div>
                                            <label htmlFor="display_name" className="label">Your name</label>
                                            <input id="display_name" name="display_name" type="text" value={formData.display_name} onChange={handleChange} required maxLength={100} autoComplete="name" className="input min-h-11" />
                                        </div>
                                        <div>
                                            <label htmlFor="username" className="label">Username</label>
                                            <input id="username" name="username" type="text" value={formData.username} onChange={handleChange} required pattern="^[a-zA-Z0-9_\-]+$" maxLength={30} autoCapitalize="none" autoCorrect="off"
                                                aria-invalid={usernameBad} aria-describedby="username-hint" className={`${usernameBad ? 'input-error' : 'input'} min-h-11`} />
                                            <p id="username-hint" aria-live="polite" className={`mt-1 text-xs ${usernameBad ? 'text-danger' : usernameStatus === 'available' ? 'text-success' : 'text-pb-muted'}`}>{usernameHint}</p>
                                        </div>
                                    </div>
                                    {error && <p role="alert" className="text-sm text-danger">{error}</p>}
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        {/* The bio, areas and links live on the business profile (P4) */}
                                        <p className="text-sm text-pb-muted">Your trade, areas and links are on <Link to={`/profile/${profile.username}`} className="text-pb-accent-text underline underline-offset-2">your profile</Link>.</p>
                                        <Button type="submit" className="min-h-11 px-6" disabled={isLoading || usernameBad || usernameStatus === 'checking'}>{isLoading ? 'Saving…' : 'Save'}</Button>
                                    </div>
                                </form>
                            </Card>
                            <Card className="space-y-4">
                                <div>
                                    <h2 className="text-lg text-pb-text">Cover photo</h2>
                                    <p className="mt-1 text-sm text-pb-muted">It stands at the top of your profile. Wide photos fit best, about 1200 by 400.</p>
                                </div>
                                <div className={`relative h-36 overflow-hidden rounded-xl border border-pb-border ${coverUrl ? '' : 'dark pb-sky'}`}>
                                    {coverUrl ? <img src={coverUrl} alt="Your cover" className="h-full w-full object-cover" /> : <span className="pb-stars absolute inset-0" aria-hidden="true" />}
                                    {isCoverUploading && <span className="absolute inset-0 flex items-center justify-center bg-honest-void-deep/60 text-sm text-honest-starlight" role="status">Saving…</span>}
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    <input ref={coverInput} type="file" accept="image/jpeg,image/png,image/gif,image/webp" className="hidden" aria-label="Cover photo" onChange={handleCoverUpload} />
                                    <Button variant="secondary" className="min-h-11" disabled={isCoverUploading} onClick={() => coverInput.current?.click()}><ImageIcon className="h-4 w-4" aria-hidden="true" />{coverUrl ? 'Change cover' : 'Add a cover'}</Button>
                                    {coverUrl && <Button variant="ghost" className="min-h-11" disabled={isCoverUploading} onClick={() => void handleRemoveCover()}>Remove</Button>}
                                </div>
                            </Card>
                        </div>
                    )}

                    {activeTab === 'account' && (
                        <div className="space-y-4">
                            <Card>
                                <h2 className="text-lg text-pb-text">Email address</h2>
                                <p className="mt-2 break-words text-sm font-medium text-pb-text">{user.email}</p>
                                <p className="mt-1 text-sm text-pb-muted">Write to an admin to change it.</p>
                            </Card>
                            <Card className="space-y-4">
                                <h2 className="text-lg text-pb-text">Sign-in</h2>
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div className="min-w-0"><h3 className="text-sm font-medium text-pb-text">Password</h3><p className="text-sm text-pb-muted">Use one you use nowhere else.</p></div>
                                    <Button variant="secondary" className="min-h-11" onClick={() => setIsChangePasswordModalOpen(true)}>Change password</Button>
                                </div>
                                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-pb-border pt-4">
                                    <div className="min-w-0"><h3 className="text-sm font-medium text-pb-text">Second step</h3><p className="text-sm text-pb-muted">{is2FAEnabled ? 'On. You sign in with a code from your phone.' : 'Off. Add a code from your phone to your password.'}</p></div>
                                    {is2FALoading ? <Skeleton className="h-11 w-28" rounded="rounded-xl" />
                                        : is2FAEnabled ? <Button variant="ghost" className="min-h-11" onClick={() => setIs2FADisableModalOpen(true)}>Turn off</Button>
                                            : <Button variant="secondary" className="min-h-11" onClick={() => setIs2FASetupModalOpen(true)}>Turn on</Button>}
                                </div>
                            </Card>
                            <Card className="space-y-3">
                                <h2 className="text-lg text-pb-text">Delete your account</h2>
                                <p className="text-sm text-pb-muted">Your profile, points, requests and chats go for good. Your posts and comments stay as “Former member”.</p>
                                <Button variant="danger" className="min-h-11" onClick={() => setIsDeletingAccount(true)}>Delete account</Button>
                            </Card>
                        </div>
                    )}

                    {/* Subscription Tab */}
                    {PB_FEATURES.payments && activeTab === 'subscription' && (
                        <div className="card shadow-none p-6 sm:p-8">
                            <h2 className="text-lg font-semibold text-surface-900 dark:text-surface-100 mb-6">
                                Subscription Status
                            </h2>

                            <div className="mb-6">
                                <SubscriptionBadge showDetails />
                            </div>

                            <div className="bg-surface-50 dark:bg-surface-800 rounded-xl p-6 space-y-4">
                                <h3 className="font-medium text-surface-900 dark:text-surface-100">
                                    Membership Benefits
                                </h3>
                                <ul className="space-y-3">
                                    {[
                                        'Access to all community features',
                                        'Participate in exclusive groups',
                                        'Submit projects to showcase',
                                        'Direct messaging with members',
                                        'Priority support',
                                    ].map((benefit, index) => (
                                        <li key={index} className="flex items-center gap-3 text-sm text-surface-600 dark:text-surface-400">
                                            <Check className="w-4 h-4 text-green-500 flex-shrink-0" />
                                            {benefit}
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            {APP_CONFIG.features.stripe && !APP_CONFIG.demo.enabled ? <>
                            <button
                                onClick={async () => {
                                    try {
                                        const url = await subscriptionService.createPortalSession();
                                        window.location.href = url;
                                    } catch {
                                        // User may not have a Stripe customer yet
                                    }
                                }}
                                className="mt-6 inline-flex items-center gap-2 px-4 py-2 text-sm bg-primary-500 hover:bg-primary-600 text-white rounded-lg transition-colors"
                            >
                                Manage Subscription
                            </button>
                            <p className="text-sm text-surface-500 dark:text-surface-400 mt-3">
                                Manage your subscription via Stripe. Changes may take a few minutes to reflect here.
                            </p>
                            </> : <p className="mt-6 text-sm text-surface-500 dark:text-surface-400">Paid billing is not enabled for this community.</p>}
                        </div>
                    )}

                    {activeTab === 'privacy' && <BlockedMembers />}

                    {activeTab === 'notifications' && <AlertSettings />}
                </fieldset>
            </div>

            <DeleteAccountDialog open={isDeletingAccount} onClose={closeDelete} onDeleted={() => { void signOut().catch(() => undefined).finally(() => window.location.assign('/login')); }} />

            {/* Change Password Modal */}
            <ChangePasswordModal
                isOpen={isChangePasswordModalOpen}
                onClose={() => setIsChangePasswordModalOpen(false)}
            />

            {/* 2FA Setup Modal */}
            <TwoFactorSetupModal
                isOpen={is2FASetupModalOpen}
                onClose={() => setIs2FASetupModalOpen(false)}
                onSuccess={() => {
                    setIs2FAEnabled(true);
                    fetch2FAStatus();
                }}
            />

            {/* 2FA Disable Modal */}
            <TwoFactorDisableModal
                isOpen={is2FADisableModalOpen}
                onClose={() => setIs2FADisableModalOpen(false)}
                onSuccess={() => {
                    setIs2FAEnabled(false);
                    fetch2FAStatus();
                }}
            />
        </div>
    );
}
