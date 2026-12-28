import React, { Suspense, lazy } from 'react';
import { Link } from 'react-router-dom';
import { Shield } from 'lucide-react';
import { User as UserType } from '../../types';
import {
  AdminDashboardProvider,
  useAdminDashboard,
} from './context/AdminDashboardContext';
import { AdminHeader } from './layout/AdminHeader';
import { AdminSidebar } from './layout/AdminSidebar';
import { FeedbackBanner } from './layout/FeedbackBanner';
import { OverviewTab } from './tabs/OverviewTab';
import { SlowServerPill } from '../../components/common/GlassLoading';

// Code-split heavy Admin Hub tabs & modals so initial Overview bundle stays lightweight
const GuestSessionEmailModal = lazy(() =>
  import('./components/GuestSessionEmailModal').then((m) => ({ default: m.GuestSessionEmailModal }))
);
const ChangePasswordModal = lazy(() =>
  import('./components/ChangePasswordModal').then((m) => ({ default: m.ChangePasswordModal }))
);
const CourtsTab = lazy(() => import('./tabs/CourtsTab').then((m) => ({ default: m.CourtsTab })));
const BookingsTab = lazy(() => import('./tabs/BookingsTab').then((m) => ({ default: m.BookingsTab })));
const ApplicationsTab = lazy(() => import('./tabs/ApplicationsTab').then((m) => ({ default: m.ApplicationsTab })));
const PlayersTab = lazy(() => import('./tabs/PlayersTab').then((m) => ({ default: m.PlayersTab })));
const TrainingTab = lazy(() => import('./tabs/TrainingTab').then((m) => ({ default: m.TrainingTab })));
const PracticeTab = lazy(() => import('./tabs/PracticeTab').then((m) => ({ default: m.PracticeTab })));
const CoachesTab = lazy(() => import('./tabs/CoachesTab').then((m) => ({ default: m.CoachesTab })));
const LeadershipTab = lazy(() => import('./tabs/LeadershipTab').then((m) => ({ default: m.LeadershipTab })));
const NewsTab = lazy(() => import('./tabs/NewsTab').then((m) => ({ default: m.NewsTab })));
const UsersTab = lazy(() => import('./tabs/UsersTab').then((m) => ({ default: m.UsersTab })));
const SheetsTab = lazy(() => import('./tabs/SheetsTab').then((m) => ({ default: m.SheetsTab })));
const StoreTab = lazy(() => import('./tabs/StoreTab').then((m) => ({ default: m.StoreTab })));
const TournamentsTab = lazy(() => import('./tabs/TournamentsTab').then((m) => ({ default: m.TournamentsTab })));
const VenuesTab = lazy(() => import('./tabs/VenuesTab').then((m) => ({ default: m.VenuesTab })));
const MemberPortalTab = lazy(() => import('./tabs/MemberPortalTab').then((m) => ({ default: m.MemberPortalTab })));

import { AdminTabId } from './types';

const HUB_ALLOWED_ROLES = new Set(['SUPERADMIN', 'ADMIN', 'REF', 'CAPTAIN', 'COACH', 'PLAYER', 'STAFF']);

const AdminTabLoadingFallback: React.FC = () => (
  <div className="space-y-6">
    <div className="dva-glass-panel rounded-3xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div className="space-y-2">
          <div className="dva-skeleton-bar h-5 w-48" />
          <div className="dva-skeleton-bar h-3 w-72 max-w-full" />
        </div>
        <div className="flex items-center gap-2">
          <div className="dva-skeleton h-9 w-32 rounded-full" />
          <div className="dva-skeleton h-9 w-36 rounded-full" />
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="dva-skeleton p-4 h-36 rounded-2xl space-y-3">
            <div className="flex items-center gap-3">
              <div className="dva-skeleton-bar w-10 h-10 rounded-full shrink-0" />
              <div className="space-y-2 flex-1">
                <div className="dva-skeleton-bar h-3.5 w-32" />
                <div className="dva-skeleton-bar h-2.5 w-24" />
              </div>
            </div>
            <div className="dva-skeleton-bar h-3 w-full" />
            <div className="dva-skeleton-bar h-3 w-2/3" />
          </div>
        ))}
      </div>
    </div>
    <SlowServerPill active />
  </div>
);

export interface AdminDashboardPageProps {
  currentUser: UserType;
  onOpenSheets: () => void;
  onUserChange?: (user: UserType) => void;
}

const AdminDashboardShell: React.FC = () => {
  const { isAdmin, isSuperAdmin, isRef, isCaptain, isMemberPortal, onOpenSheets, activeModule } =
    useAdminDashboard();
  const mainScrollRef = React.useRef<HTMLDivElement>(null);
  const [visitedModules, setVisitedModules] = React.useState<Set<AdminTabId>>(
    () => new Set([activeModule])
  );

  React.useEffect(() => {
    setVisitedModules((prev) => {
      if (prev.has(activeModule)) return prev;
      const next = new Set(prev);
      next.add(activeModule);
      return next;
    });
    mainScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeModule]);

  const isVenuesActive = activeModule === 'VENUES' || activeModule === 'CAPTAIN_PROFILE';
  const hasVisitedVenues = visitedModules.has('VENUES') || visitedModules.has('CAPTAIN_PROFILE');

  return (
    <div className="dva-dashboard-shell relative isolate h-[100dvh] bg-[#0B0D12] text-white flex overflow-hidden">
      {/* Warm Dark Ambient Mesh Lighting Layer (Zero-blur radial-gradient equivalent for mobile GPU smoothness) */}
      <div
        className="pointer-events-none fixed inset-0 z-0 bg-[#0B0D12]"
        style={{
          backgroundImage: [
            'radial-gradient(36rem 36rem at 8% 4%, rgba(249, 115, 22, 0.14), transparent 68%)',
            'radial-gradient(38rem 38rem at 94% 32%, rgba(225, 29, 72, 0.14), transparent 68%)',
            'radial-gradient(42rem 34rem at 45% 98%, rgba(120, 53, 15, 0.22), transparent 70%)',
          ].join(', '),
        }}
        aria-hidden="true"
      />

      {/* Spatial Floating Pill Dock (Desktop left-4 pill + Mobile bottom pill + Glass drawer) */}
      <AdminSidebar />

      <div
        ref={mainScrollRef}
        className="relative flex-1 min-w-0 h-[100dvh] overflow-y-auto overflow-x-hidden no-scrollbar flex flex-col"
      >
        {/* Top Floating Glass Bar */}
        <AdminHeader />

        {/* Main Workspace Body */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 pt-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-10 space-y-6">
          {/* Notification feedback */}
          <FeedbackBanner />

          {/* MODULE 1: ADMIN / SUPERADMIN OVERVIEW & ANALYTICS (Keep-Alive after first visit) */}
          {visitedModules.has('OVERVIEW') && isAdmin && (
            <div className={activeModule === 'OVERVIEW' ? '' : 'hidden'}>
              <OverviewTab />
            </div>
          )}

          {/* SECONDARY & ROLE-SPECIFIC MODULES (Lazy-Loaded on first visit, Keep-Alive via hidden CSS for 0ms revisit) */}
          <Suspense fallback={<AdminTabLoadingFallback />}>
            {/* COACH / PLAYER / STAFF SPATIAL PORTAL */}
            {isMemberPortal && <MemberPortalTab />}

            {/* MODULE 2: COURTS CRUD, WEEKLY SCHEDULE & LIVE SLOT LOCK MANAGEMENT */}
            {visitedModules.has('COURTS') && isSuperAdmin && (
              <div className={activeModule === 'COURTS' ? '' : 'hidden'}>
                <CourtsTab />
              </div>
            )}

            {/* MODULE 3: COURT BOOKINGS & PAYMENT APPROVAL */}
            {visitedModules.has('BOOKINGS') && isSuperAdmin && (
              <div className={activeModule === 'BOOKINGS' ? '' : 'hidden'}>
                <BookingsTab />
              </div>
            )}

            {/* MODULE 4: MEMBER APPLICATIONS & AUTO-PLAYER PROMOTION */}
            {visitedModules.has('APPLICATIONS') && isAdmin && (
              <div className={activeModule === 'APPLICATIONS' ? '' : 'hidden'}>
                <ApplicationsTab />
              </div>
            )}

            {/* MODULE 5: SQUAD ROSTER CRUD WITH SEARCH */}
            {visitedModules.has('PLAYERS') && isSuperAdmin && (
              <div className={activeModule === 'PLAYERS' ? '' : 'hidden'}>
                <PlayersTab />
              </div>
            )}

            {/* MODULE 6: ACADEMY COURSES & SCRIMMAGE TRAINEES */}
            {visitedModules.has('TRAINING') && isSuperAdmin && (
              <div className={activeModule === 'TRAINING' ? '' : 'hidden'}>
                <TrainingTab />
              </div>
            )}

            {/* MODULE 6B: DVA BASIC PRACTICE (ADMIN + SUPERADMIN) */}
            {visitedModules.has('PRACTICE') && isAdmin && (
              <div className={activeModule === 'PRACTICE' ? '' : 'hidden'}>
                <PracticeTab />
              </div>
            )}

            {/* MODULE 7: COACHING STAFF MANAGEMENT */}
            {visitedModules.has('COACHES') && isSuperAdmin && (
              <div className={activeModule === 'COACHES' ? '' : 'hidden'}>
                <CoachesTab />
              </div>
            )}

            {/* MODULE 7B: HOME LEADERSHIP & OPERATIONS TEAM (SUPERADMIN only) */}
            {visitedModules.has('LEADERSHIP') && isSuperAdmin && (
              <div className={activeModule === 'LEADERSHIP' ? '' : 'hidden'}>
                <LeadershipTab />
              </div>
            )}

            {/* MODULE 8: NEWS & STORY PUBLISHING */}
            {visitedModules.has('NEWS') && isAdmin && (
              <div className={activeModule === 'NEWS' ? '' : 'hidden'}>
                <NewsTab />
              </div>
            )}

            {/* MODULE 9: USER ACCOUNT MANAGEMENT (SUPERADMIN only) */}
            {visitedModules.has('USERS') && isSuperAdmin && (
              <div className={activeModule === 'USERS' ? '' : 'hidden'}>
                <UsersTab />
              </div>
            )}

            {/* MODULE 10: GOOGLE SHEETS LIVE SYNC INSPECTOR */}
            {visitedModules.has('SHEETS') && isSuperAdmin && (
              <div className={activeModule === 'SHEETS' ? '' : 'hidden'}>
                <SheetsTab onOpenSheets={onOpenSheets} />
              </div>
            )}

            {/* MODULE 11: DVA STORE */}
            {visitedModules.has('STORE') && isSuperAdmin && (
              <div className={activeModule === 'STORE' ? '' : 'hidden'}>
                <StoreTab />
              </div>
            )}

            {/* MODULE 12: TOURNAMENTS (SUPERADMIN, ADMIN, and REF Live Scoring) */}
            {visitedModules.has('TOURNAMENTS') && (isAdmin || isRef) && (
              <div className={activeModule === 'TOURNAMENTS' ? '' : 'hidden'}>
                <TournamentsTab />
              </div>
            )}

            {/* MODULE 13: COURT MAP & VENUES (SUPERADMIN & CAPTAIN self-service) */}
            {hasVisitedVenues && (isSuperAdmin || isCaptain) && (
              <div className={isVenuesActive ? '' : 'hidden'}>
                <VenuesTab />
              </div>
            )}
          </Suspense>
        </main>
      </div>

      {/* GUEST SESSION EMAIL MODAL */}
      {isSuperAdmin && (
        <Suspense fallback={null}>
          <GuestSessionEmailModal />
        </Suspense>
      )}

      {/* SELF-SERVICE CHANGE MY PASSWORD MODAL (All authenticated roles) */}
      <Suspense fallback={null}>
        <ChangePasswordModal />
      </Suspense>
    </div>
  );
};

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({
  currentUser,
  onOpenSheets,
  onUserChange,
}) => {
  const isHubAllowed = HUB_ALLOWED_ROLES.has(currentUser.role);
  if (!isHubAllowed) {
    return (
      <div className="min-h-screen bg-[#0B0D12] text-white py-24 text-center space-y-4">
        <Shield className="w-12 h-12 text-rose-500 mx-auto" />
        <h2 className="text-xl font-bold">Access Restricted</h2>
        <p className="text-slate-400 text-xs max-w-md mx-auto">
          Please sign in with an authorized DVA account from the profile menu to access the dashboard.
        </p>
        <Link
          to="/"
          className="inline-block px-5 py-2.5 bg-white text-slate-950 rounded-full text-xs font-bold hover:brightness-95"
        >
          Return to Home
        </Link>
      </div>
    );
  }

  return (
    <AdminDashboardProvider
      key={currentUser.id}
      currentUser={currentUser}
      onOpenSheets={onOpenSheets}
      onUserChange={onUserChange}
    >
      <AdminDashboardShell />
    </AdminDashboardProvider>
  );
};

export default AdminDashboardPage;
