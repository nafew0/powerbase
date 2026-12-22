import { lazy, Suspense } from 'react';
import { Navigate, Routes, Route } from 'react-router-dom';
import { APP_CONFIG } from './config/app';
import { PB_FEATURES } from './config/features';

// Loading component for suspense fallback
const PageLoader = () => (
    <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-600"></div>
    </div>
);

// Lazy-loaded Pages (kept from Roost)
const Home = lazy(() => import('./pages/Home'));
const Explore = lazy(() => import('./pages/Explore'));
const Profile = lazy(() => import('./pages/Profile'));
const Settings = lazy(() => import('./pages/Settings'));
const Leagues = lazy(() => import('./pages/Groups'));
const LeagueDetail = lazy(() => import('./pages/GroupDetail'));
const LeagueSettings = lazy(() => import('./pages/GroupSettings'));
const Messages = lazy(() => import('./pages/Messages'));
// Roost's own page stays in src/pages/Leaderboard.tsx; P6 replaced it on both routes.
const Leaderboard = lazy(() => import('./features/leaderboard/LeaderboardPage'));
const Calendar = lazy(() => import('./pages/Calendar'));
const Members = lazy(() => import('./pages/Members'));
const Guide = lazy(() => import('./pages/Guide'));
const PostDetail = lazy(() => import('./pages/PostDetail'));
const Upgrade = lazy(() => import('./pages/Upgrade'));
const NotFound = lazy(() => import('./pages/NotFound'));

// Roost pages hidden for v1 (docs/DEV_PLAN.md §2). Kept, registered behind
// their flags in src/config/features.ts, and never deleted.
const Showcase = lazy(() => import('./pages/Showcase'));
const ShowcaseDetail = lazy(() => import('./pages/ShowcaseDetail'));
const ShowcaseSubmit = lazy(() => import('./pages/ShowcaseSubmit'));
const FeatureRequests = lazy(() => import('./pages/FeatureRequests'));
const FeatureRequestList = lazy(() => import('./pages/FeatureRequestList'));
const FeatureRequestDetail = lazy(() => import('./pages/FeatureRequestDetail'));
const Activations = lazy(() => import('./pages/Activations'));
const LiveRoom = lazy(() => import('./pages/LiveRoom'));

// Lazy-loaded Auth Pages
const Login = lazy(() => import('./pages/auth/Login'));
const Signup = lazy(() => import('./pages/auth/Signup'));
const ForgotPassword = lazy(() => import('./pages/auth/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/auth/ResetPassword'));
const ConfirmEmail = lazy(() => import('./pages/auth/ConfirmEmail'));
const Banned = lazy(() => import('./pages/auth/Banned'));
const SubscriptionRequired = lazy(() => import('./pages/auth/SubscriptionRequired'));

// Lazy-loaded Admin Pages (kept from Roost)
// Roost's own dashboard stays in src/pages/admin/Dashboard.tsx; P9 replaced it.
const AdminDashboard = lazy(() => import('./features/admin-powerbase/AdminDashboardPage'));
const AdminUsers = lazy(() => import('./pages/admin/Users'));
const AdminContent = lazy(() => import('./pages/admin/Content'));
const AdminCategories = lazy(() => import('./pages/admin/Categories'));
const AdminAnnouncements = lazy(() => import('./pages/admin/Announcements'));
const AdminBackups = lazy(() => import('./pages/admin/Backups'));
const AdminSiteSettings = lazy(() => import('./pages/admin/SiteSettings'));
const AdminSubscriptions = lazy(() => import('./pages/admin/Subscriptions'));
const AdminShowcases = lazy(() => import('./pages/admin/Showcases'));
const AdminActivations = lazy(() => import('./pages/admin/Activations'));
const AdminLiveRoom = lazy(() => import('./pages/admin/LiveRoom'));

// PowerBase feature pages (src/features). Each feature owns everything below
// its route (routes end in /*), so phases add sub-pages inside their folder
// without editing this file. Ownership and phases: src/features/README.md.
const ClassroomsPage = lazy(() => import('./features/classrooms/ClassroomsPage'));
const JoinPage = lazy(() => import('./features/join/JoinPage'));
const DirectoryPage = lazy(() => import('./features/directory/DirectoryPage'));
const SavedContactsPage = lazy(() => import('./features/contacts/SavedContactsPage'));
const RequestsPage = lazy(() => import('./features/requests/RequestsPage'));
const AlertsPage = lazy(() => import('./features/alerts/AlertsPage'));
const MePage = lazy(() => import('./features/me/MePage'));
const LibraryPage = lazy(() => import('./features/library/LibraryPage'));
const HowItWorksPage = lazy(() => import('./features/library/HowItWorksPage'));
const DesignKitPage = lazy(() => import('./features/design-kit/DesignKitPage'));
const AdminApplicationsPage = lazy(() => import('./features/join/AdminApplicationsPage'));
const AdminInvitesPage = lazy(() => import('./features/join/AdminInvitesPage'));
const AdminQrPage = lazy(() => import('./features/join/AdminQrPage'));
const AdminLeaguesPage = lazy(() => import('./features/leagues/AdminLeaguesPage'));
const AdminBadgesPage = lazy(() => import('./features/profile-business/AdminBadgesPage'));
const AdminPointsPage = lazy(() => import('./features/points/AdminPointsPage'));
const AdminWeekOnePage = lazy(() => import('./features/points/AdminWeekOnePage'));
const AdminRequestsPage = lazy(() => import('./features/requests/AdminRequestsPage'));
const AdminReportsPage = lazy(() => import('./features/moderation/AdminReportsPage'));
const DeleteAccountPage = lazy(() => import('./features/moderation/DeleteAccountPage'));
const AdminLibraryPage = lazy(() => import('./features/library/AdminLibraryPage'));
const AdminMetricsPage = lazy(() => import('./features/admin-powerbase/AdminMetricsPage'));

// Layouts - not lazy loaded for better UX
import MainLayout from './layouts/MainLayout';
import AuthLayout from './layouts/AuthLayout';
// Only admins need this one, so it stays out of everyone's first load.
const AdminLayout = lazy(() => import('./layouts/AdminLayout'));

// Components
import ProtectedRoute from './components/auth/ProtectedRoute';
import AdminRoute from './components/auth/AdminRoute';
import FeatureRoute from './components/auth/FeatureRoute';
import { DialogHost } from './ui/DialogHost';

function App() {
    return (
        <Suspense fallback={<PageLoader />}>
            <Routes>
                {/* Auth routes */}
                <Route element={<AuthLayout />}>
                    <Route path="/login" element={<Login />} />
                    <Route path="/signup" element={APP_CONFIG.features.signup && PB_FEATURES.passwordAuth ? <Signup /> : <Navigate to="/login" replace />} />
                    <Route path="/forgot-password" element={<ForgotPassword />} />
                    <Route path="/reset-password" element={<ResetPassword />} />
                </Route>

                {/* Joining (P3): public application flow and the waiting screen */}
                {PB_FEATURES.join && <Route path="/join/*" element={<JoinPage />} />}

                {/* Email confirmation pending route */}
                <Route path="/confirm-email" element={<ConfirmEmail />} />

                {/* Public: what deleting an account means, and how to do it (P8, linked from the app stores) */}
                <Route path="/delete-account" element={<DeleteAccountPage />} />

                {/* Banned user route - accessible when authenticated but banned */}
                <Route path="/banned" element={<Banned />} />

                {/* Roost premium routes: hidden with Stripe until payments are turned on */}
                {PB_FEATURES.payments && <Route path="/subscription-required" element={<SubscriptionRequired />} />}
                {PB_FEATURES.payments && <Route path="/upgrade" element={<Upgrade />} />}

                {/* Admin routes */}
                <Route
                    path="/admin"
                    element={
                        <AdminRoute>
                            <AdminLayout />
                        </AdminRoute>
                    }
                >
                    <Route index element={<AdminDashboard />} />
                    <Route path="users" element={<AdminUsers />} />
                    <Route path="content" element={<AdminContent />} />
                    <Route path="categories" element={<AdminCategories />} />
                    <Route path="announcements" element={<AdminAnnouncements />} />
                    <Route path="backups" element={<AdminBackups />} />
                    <Route path="site-settings" element={<AdminSiteSettings />} />
                    {PB_FEATURES.adminApplications && <Route path="applications/*" element={<AdminApplicationsPage />} />}
                    {PB_FEATURES.adminInvites && <Route path="invites/*" element={<AdminInvitesPage />} />}
                    {PB_FEATURES.adminQr && <Route path="qr/*" element={<AdminQrPage />} />}
                    {PB_FEATURES.adminLeagues && <Route path="leagues/*" element={<AdminLeaguesPage />} />}
                    {PB_FEATURES.adminBadges && <Route path="badges/*" element={<AdminBadgesPage />} />}
                    {PB_FEATURES.adminPoints && <Route path="points/*" element={<AdminPointsPage />} />}
                    {PB_FEATURES.adminWeekOne && <Route path="week-one/*" element={<AdminWeekOnePage />} />}
                    {PB_FEATURES.adminRequests && <Route path="requests/*" element={<AdminRequestsPage />} />}
                    {PB_FEATURES.adminReports && <Route path="reports/*" element={<AdminReportsPage />} />}
                    {PB_FEATURES.adminMetrics && <Route path="metrics/*" element={<AdminMetricsPage />} />}
                    {PB_FEATURES.library && <Route path="library/*" element={<AdminLibraryPage />} />}
                    {PB_FEATURES.payments && <Route path="subscriptions" element={<AdminSubscriptions />} />}
                    {PB_FEATURES.showcase && <Route path="showcases" element={<AdminShowcases />} />}
                    {PB_FEATURES.activations && <Route path="activations" element={<AdminActivations />} />}
                    {PB_FEATURES.liveRoom && <Route path="live-room" element={<AdminLiveRoom />} />}
                </Route>

                {/* Protected routes - available to all authenticated users */}
                <Route element={<ProtectedRoute />}>
                    <Route element={<MainLayout />}>
                        <Route path="/" element={<Home />} />
                        {PB_FEATURES.explore && <Route path="/explore" element={<Explore />} />}

                        {/* Leagues are Roost groups (P2 Astra) */}
                        <Route path="/leagues" element={<Leagues />} />
                        <Route path="/leagues/:slug" element={<LeagueDetail key="league" kind="league" />} />
                        <Route path="/leagues/:slug/settings" element={<LeagueSettings key="league" kind="league" />} />

                        {/* Classrooms are Roost groups with modules and lessons (groups.kind) */}
                        {PB_FEATURES.classrooms && <Route path="/classrooms" element={<ClassroomsPage />} />}
                        {PB_FEATURES.classrooms && <Route path="/classrooms/:slug" element={<LeagueDetail key="classroom" kind="classroom" />} />}
                        {PB_FEATURES.classrooms && <Route path="/classrooms/:slug/settings" element={<LeagueSettings key="classroom" kind="classroom" />} />}

                        {APP_CONFIG.features.leaderboard && <Route path="/leaderboard" element={<Leaderboard />} />}
                        {APP_CONFIG.features.leaderboard && <Route path="/leagues/:slug/leaderboard" element={<Leaderboard />} />}

                        {/* The directory replaces Roost's members page (P4); the page stays in the code */}
                        <Route path="/members" element={PB_FEATURES.directory ? <Navigate to="/directory" replace /> : <Members />} />
                        <Route path="/profile" element={<Profile />} />
                        <Route path="/profile/:username" element={<Profile />} />
                        <Route path="/settings" element={<Settings />} />
                        {/* Roost's guide shows Roost's screens; it stays for when the explainer is off */}
                        <Route path="/guide" element={PB_FEATURES.howItWorks ? <Navigate to="/how-it-works" replace /> : <Guide />} />
                        <Route path="/post/:postId" element={<PostDetail />} />

                        {/* PowerBase member features */}
                        {PB_FEATURES.directory && <Route path="/directory/*" element={<DirectoryPage />} />}
                        {PB_FEATURES.contacts && <Route path="/contacts/*" element={<SavedContactsPage />} />}
                        {PB_FEATURES.requests && <Route path="/requests/*" element={<RequestsPage />} />}
                        {PB_FEATURES.alerts && <Route path="/alerts/*" element={<AlertsPage />} />}
                        {PB_FEATURES.me && <Route path="/me/*" element={<MePage />} />}
                        {PB_FEATURES.library && <Route path="/library/*" element={<LibraryPage />} />}
                        {PB_FEATURES.howItWorks && <Route path="/how-it-works" element={<HowItWorksPage />} />}
                        {PB_FEATURES.designKit && <Route path="/design-kit/*" element={<DesignKitPage />} />}

                        {/* Direct chat, kept from Roost and open to every member */}
                        {PB_FEATURES.messages && <Route path="/messages" element={<Messages />} />}
                        {PB_FEATURES.messages && <Route path="/messages/:userId" element={<Messages />} />}

                        {/* Events for the community, leagues and classrooms */}
                        {PB_FEATURES.calendar && <Route path="/calendar" element={<Calendar />} />}

                        {/* Roost pages hidden for v1 (flags off) */}
                        {PB_FEATURES.showcase && <Route path="/showcase" element={<FeatureRoute feature="showcase"><Showcase /></FeatureRoute>} />}
                        {PB_FEATURES.showcase && <Route path="/showcase/submit" element={<FeatureRoute feature="showcase">{APP_CONFIG.demo.enabled ? <Navigate to="/showcase" replace /> : <ShowcaseSubmit />}</FeatureRoute>} />}
                        {PB_FEATURES.showcase && <Route path="/showcase/:id" element={<FeatureRoute feature="showcase"><ShowcaseDetail /></FeatureRoute>} />}
                        {PB_FEATURES.roadmap && <Route path="/roadmap" element={<FeatureRoute feature="roadmap"><FeatureRequests /></FeatureRoute>} />}
                        {PB_FEATURES.roadmap && <Route path="/roadmap/all" element={<FeatureRoute feature="roadmap"><FeatureRequestList /></FeatureRoute>} />}
                        {PB_FEATURES.roadmap && <Route path="/roadmap/:id" element={<FeatureRoute feature="roadmap"><FeatureRequestDetail /></FeatureRoute>} />}
                    </Route>
                </Route>

                {/* Roost premium-only pages (hidden for v1). Without payments there
                    are no paid tiers, so the premium check applies only when
                    payments are turned on. */}
                <Route element={<ProtectedRoute requirePremium={PB_FEATURES.payments} />}>
                    <Route element={<MainLayout />}>
                        {PB_FEATURES.activations && <Route path="/activations" element={<FeatureRoute feature="activations"><Activations /></FeatureRoute>} />}
                        {PB_FEATURES.liveRoom && <Route path="/live" element={<FeatureRoute feature="live_room"><LiveRoom /></FeatureRoute>} />}
                    </Route>
                </Route>
                <Route path="*" element={<NotFound />} />
            </Routes>
            <DialogHost />
        </Suspense>
    );
}

export default App;
