import React, { Component, useState, useEffect, useCallback, useRef, Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Analytics } from '@vercel/analytics/react';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import type { RippleOrigin } from './components/WaterRippleReveal';
import { HomePage } from './pages/HomePage';
import { isChunkLoadError, triggerOneTimeChunkReload } from './utils/safariLifecycle';

const HUB_ROLES = new Set(['SUPERADMIN', 'ADMIN', 'CAPTAIN', 'COACH', 'STAFF']);
const getPostLoginPath = (role?: string) => (HUB_ROLES.has(role || '') ? '/admin/dashboard' : '/');

const AuthModal = lazy(() => import('./components/auth/AuthModal').then((m) => ({ default: m.AuthModal })));
const HomeWaveBackground = lazy(() => import('./components/HomeWaveBackground'));
const WaterRippleReveal = lazy(() =>
  import('./components/WaterRippleReveal').then((m) => ({ default: m.WaterRippleReveal }))
);
const GoogleSheetsViewerModal = lazy(() =>
  import('./components/common/GoogleSheetsViewerModal').then((m) => ({ default: m.GoogleSheetsViewerModal }))
);
import { SeasonalOverlay } from './components/common/SeasonalOverlay';
import { authService } from './services/api';
import { SystemStatusProvider, useSystemStatus } from './context/SystemStatusContext';
import { User } from './types';
import { BackToTop } from './components/common/BackToTop';
import { GlobalTopLoader, SlowServerPill } from './components/common/GlassLoading';
import { ScrollProgressBar } from './components/ui/Reveal';

// Code Splitting / Lazy Loading cho các trang thứ cấp và module quản trị
const PlayersPage = lazy(() => import('./pages/PlayersPage').then((m) => ({ default: m.PlayersPage })));
const InformationPage = lazy(() => import('./pages/InformationPage').then((m) => ({ default: m.InformationPage })));
const HowToJoinPage = lazy(() => import('./pages/HowToJoinPage').then((m) => ({ default: m.HowToJoinPage })));
const TryoutPage = lazy(() => import('./pages/TryoutPage').then((m) => ({ default: m.TryoutPage })));
const SkillLevelsPage = lazy(() => import('./pages/SkillLevelsPage').then((m) => ({ default: m.SkillLevelsPage })));
const NewsPage = lazy(() => import('./pages/NewsPage').then((m) => ({ default: m.NewsPage })));
const NewsDetailPage = lazy(() => import('./pages/NewsDetailPage').then((m) => ({ default: m.NewsDetailPage })));
const CourtBookingPage = lazy(() => import('./pages/CourtBookingPage').then((m) => ({ default: m.CourtBookingPage })));
const CourtMapPage = lazy(() => import('./pages/CourtMapPage').then((m) => ({ default: m.CourtMapPage })));
const CourtClubDetailPage = lazy(() =>
  import('./pages/CourtClubDetailPage').then((m) => ({ default: m.CourtClubDetailPage }))
);
const TrainingPage = lazy(() => import('./pages/TrainingPage').then((m) => ({ default: m.TrainingPage })));
const ShopPage = lazy(() => import('./pages/ShopPage').then((m) => ({ default: m.ShopPage })));
const TournamentsPage = lazy(() => import('./pages/TournamentsPage').then((m) => ({ default: m.TournamentsPage })));
const UnsubscribePage = lazy(() => import('./pages/UnsubscribePage').then((m) => ({ default: m.UnsubscribePage })));
const MemberRegisterPage = lazy(() => import('./pages/MemberRegisterPage').then((m) => ({ default: m.MemberRegisterPage })));
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })));
const PricingPage = lazy(() => import('./pages/PricingPage').then((m) => ({ default: m.PricingPage })));
const PaymentPolicyPage = lazy(() => import('./pages/PolicyPages').then((m) => ({ default: m.PaymentPolicyPage })));
const DeliveryPolicyPage = lazy(() => import('./pages/PolicyPages').then((m) => ({ default: m.DeliveryPolicyPage })));
const WarrantyPolicyPage = lazy(() => import('./pages/PolicyPages').then((m) => ({ default: m.WarrantyPolicyPage })));
const RefundPolicyPage = lazy(() => import('./pages/PolicyPages').then((m) => ({ default: m.RefundPolicyPage })));
const PrivacyPolicyPage = lazy(() => import('./pages/PolicyPages').then((m) => ({ default: m.PrivacyPolicyPage })));
const TermsPolicyPage = lazy(() => import('./pages/PolicyPages').then((m) => ({ default: m.TermsPolicyPage })));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })));

// Spatial Glassmorphism Fallback Loader (keeps Sidebar + Header + KPI skeleton on Dashboard routes to eliminate CLS)
const PageLoadingFallback: React.FC = () => {
  const { pathname } = useLocation();
  if (isDashboardPath(pathname)) {
    return (
      <div className="min-h-[100dvh] bg-[#0B0D12] text-white flex overflow-hidden">
        {/* Desktop Floating Glass Sidebar Skeleton */}
        <aside className="hidden md:flex flex-col w-[220px] shrink-0 p-4 gap-3 border-r border-white/[0.06]">
          <div className="dva-skeleton h-12 rounded-2xl" />
          <div className="space-y-2 pt-2">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="dva-skeleton h-9 rounded-xl" />
            ))}
          </div>
        </aside>
        <div className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-6">
          {/* Top Header Skeleton */}
          <div className="dva-skeleton h-16 rounded-full" />
          {/* 4 KPI Skeleton Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="dva-skeleton p-5 h-32 rounded-3xl space-y-3">
                <div className="dva-skeleton-bar h-3 w-24" />
                <div className="dva-skeleton-bar h-7 w-36" />
                <div className="dva-skeleton-bar h-2.5 w-28" />
              </div>
            ))}
          </div>
          {/* Bento Workspace Skeleton */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="dva-skeleton h-64 rounded-3xl lg:col-span-2" />
            <div className="dva-skeleton h-64 rounded-3xl" />
          </div>
          <SlowServerPill active />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[65vh] max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-col items-center gap-3">
        <div className="dva-skeleton h-6 w-40 rounded-full" />
        <div className="dva-skeleton h-10 w-72 sm:w-96 rounded-2xl" />
        <div className="dva-skeleton h-4 w-64 sm:w-80 rounded-xl" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="dva-skeleton h-64 rounded-3xl" />
        ))}
      </div>
      <SlowServerPill active />
    </div>
  );
};

function ScrollToTop() {
  const { pathname } = useLocation();
  const prevPathRef = useRef<string | null>(null);
  useEffect(() => {
    const samePathname = prevPathRef.current === pathname;
    const sameTourSubSection =
      Boolean(prevPathRef.current) &&
      /^\/tournaments\/[^/]+\/(schedule|bracket)(\/|$)/.test(pathname) &&
      prevPathRef.current!.startsWith(
        pathname.includes('/schedule')
          ? `${pathname.split('/schedule')[0]}/schedule`
          : `${pathname.split('/bracket')[0]}/bracket`
      );
    prevPathRef.current = pathname;
    if (samePathname || sameTourSubSection) return;
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

class GlobalRouteErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean; isChunkError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, isChunkError: false };
  }

  static getDerivedStateFromError(error: unknown) {
    return { hasError: true, isChunkError: isChunkLoadError(error) };
  }

  componentDidCatch(error: unknown) {
    if (isChunkLoadError(error)) {
      triggerOneTimeChunkReload();
    } else {
      console.error('[App ErrorBoundary]', error);
    }
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-[65vh] flex items-center justify-center px-4 py-16">
        <div className="dva-glass-card max-w-md w-full p-8 text-center space-y-4">
          <h2 className="font-heading font-black text-xl text-white">
            {this.state.isChunkError ? 'Phiên bản mới vừa được cập nhật' : 'Đã xảy ra sự cố hiển thị'}
          </h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            {this.state.isChunkError
              ? 'Tab hiện tại đang giữ mã nguồn cũ. Bấm tải lại để đồng bộ phiên bản mới nhất.'
              : 'Vui lòng tải lại trang để tiếp tục sử dụng.'}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-5 py-2.5 rounded-full bg-gradient-to-r from-[#B91C1C] via-red-600 to-orange-500 text-white text-xs font-bold shadow cursor-pointer hover:brightness-110 transition-all"
          >
            Tải lại trang
          </button>
        </div>
      </div>
    );
  }
}

const normalizePath = (p: string) => {
  const trimmed = p.replace(/\/+$/, '');
  return trimmed || '/';
};

const AUTH_WAVE_ROUTES = new Set(['/login', '/register']);
const isAuthWaveRoute = (p: string) => AUTH_WAVE_ROUTES.has(normalizePath(p));
const isHomeWaveRoute = (p: string) => {
  const normalized = normalizePath(p);
  return (
    normalized === '/' ||
    normalized === '/tournaments' ||
    normalized.startsWith('/tournaments/') ||
    normalized === '/players' ||
    normalized.startsWith('/players/')
  );
};

const HOME_WAVE_SUSPENSE_FALLBACK_STYLE: React.CSSProperties = {
  backgroundColor: '#050507',
  backgroundImage: [
    'radial-gradient(48rem 34rem at 18% 24%, rgba(185, 28, 28, 0.16), transparent 68%)',
    'radial-gradient(50rem 36rem at 82% 62%, rgba(234, 88, 12, 0.14), transparent 68%)',
  ].join(', '),
};

const PublicAmbientBackdrop: React.FC = () => {
  const { pathname } = useLocation();
  if (isDashboardPath(pathname) || isAuthWaveRoute(pathname)) return null;
  if (isHomeWaveRoute(pathname)) {
    return (
      <Suspense
        fallback={
          <div
            aria-hidden="true"
            className="fixed inset-0 -z-10 h-full w-full pointer-events-none"
            style={HOME_WAVE_SUSPENSE_FALLBACK_STYLE}
          />
        }
      >
        <HomeWaveBackground />
      </Suspense>
    );
  }
  return (
    <div
      className="fixed inset-0 -z-10 pointer-events-none bg-[#050507]"
      style={{
        backgroundImage: [
          'radial-gradient(46rem 46rem at 4% 4%, rgba(185, 28, 28, 0.17), transparent 68%)',
          'radial-gradient(44rem 44rem at 96% 48%, rgba(234, 88, 12, 0.12), transparent 68%)',
          'radial-gradient(56rem 34rem at 50% 102%, rgba(30, 41, 59, 0.34), transparent 70%)',
        ].join(', '),
      }}
      aria-hidden="true"
    />
  );
};

const RedirectPreserveQuery: React.FC<{ to: string }> = ({ to }) => {
  const location = useLocation();
  return <Navigate to={{ pathname: to, search: location.search }} replace />;
};

const isDashboardPath = (p: string) => p.startsWith('/admin') || p.startsWith('/dashboard');

const PublicNavbarGuard: React.FC<{ currentUser: User; onUserChange: (u: User) => void }> = (props) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  return pathname === '/login' || isDashboardPath(pathname) ? null : (
    <>
      <ScrollProgressBar resetKey={pathname} />
      <Navbar {...props} onOpenAuth={() => navigate('/login')} />
    </>
  );
};

const PublicFooterGuard: React.FC = () => {
  const { pathname } = useLocation();
  if (isDashboardPath(pathname) || pathname === '/login') return null;
  return <Footer />;
};

const PublicSeasonalGuard: React.FC = () => {
  const { pathname } = useLocation();
  const { seasonalTheme } = useSystemStatus();
  if (isDashboardPath(pathname) || seasonalTheme === 'NONE') return null;
  return <SeasonalOverlay theme={seasonalTheme} />;
};

const MainShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { pathname } = useLocation();
  const dash = isDashboardPath(pathname);
  return (
    <main
      className={`relative flex-1 ${
        dash
          ? ''
          : 'pt-[calc(5rem+env(safe-area-inset-top))] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] dva-public-canvas'
      }`}
    >
      {children}
    </main>
  );
};

export default function App() {
  const [currentUser, setCurrentUser] = useState<User>(() => authService.getCurrentUser());
  const [sheetsModalOpen, setSheetsModalOpen] = useState(false);
  const [rippleOrigin, setRippleOrigin] = useState<RippleOrigin | null>(null);
  const handleRippleComplete = useCallback(() => setRippleOrigin(null), []);

  const handleUserChange = (user: User, origin?: RippleOrigin) => {
    if (origin) setRippleOrigin(origin);
    setCurrentUser(user);
    authService.setCurrentUser(user);
  };

  // Re-validate the stored session with the server on load (the role shown in the UI must come from the server),
  // and sign out automatically whenever the API reports an expired/invalid token.
  useEffect(() => {
    const handleExpired = () => setCurrentUser(authService.logout());
    window.addEventListener('dva:session-expired', handleExpired);

    if (authService.getCurrentUser().role !== 'GUEST') {
      authService.me().then(setCurrentUser).catch(() => {
        // 401 is handled via the session-expired event; keep the UI as-is on network errors
      });
    }
    return () => window.removeEventListener('dva:session-expired', handleExpired);
  }, []);

  return (
    <SystemStatusProvider>
    <BrowserRouter>
      <GlobalTopLoader />
      <ScrollToTop />
      <div className="relative isolate min-h-[100dvh] flex flex-col bg-[#050507] text-white font-sans selection:bg-red-600 selection:text-white overflow-x-clip w-full max-w-full">
        {/* Seamless Ambient Backdrop (Single zero-blur radial-gradient canvas; omitted on /admin) */}
        <PublicAmbientBackdrop />
        
        {/* Navbar (Clean international sports club navigation, no internal scripts/sheets buttons) */}
        <PublicNavbarGuard
          currentUser={currentUser}
          onUserChange={handleUserChange}
        />

        {/* Main Routes */}
        <MainShell>
          <GlobalRouteErrorBoundary>
          <Suspense fallback={<PageLoadingFallback />}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              
              {/* Module 2: Players */}
              <Route path="/players" element={<PlayersPage currentUser={currentUser} />} />
              <Route path="/players/:levelParam" element={<PlayersPage currentUser={currentUser} />} />
              <Route path="/senior" element={<Navigate to="/players/senior" replace />} />
              <Route path="/junior" element={<Navigate to="/players/junior" replace />} />
              <Route path="/youth" element={<Navigate to="/players/youth" replace />} />
              <Route path="/kid" element={<Navigate to="/players/youth" replace />} />

              {/* Module 3: Information, How-to-Join, Try-Out & USAV Skill Levels Subpages */}
              <Route path="/information" element={<InformationPage />} />
              <Route path="/information/how-to-join" element={<HowToJoinPage />} />
              <Route path="/information/try-out" element={<TryoutPage />} />
              <Route path="/information/skill-levels" element={<SkillLevelsPage />} />

              {/* Module 4: News */}
              <Route path="/news" element={<NewsPage currentUser={currentUser} />} />
              <Route path="/news/:id" element={<NewsDetailPage />} />

              {/* Module 5: Services & DVA Shop */}
              <Route path="/services/court-booking" element={<CourtBookingPage />} />
              <Route path="/services/court-map" element={<CourtMapPage />} />
              <Route path="/services/court-map/teams/:slug" element={<CourtClubDetailPage />} />
              <Route path="/services/training-scrimmage" element={<TrainingPage />} />
              <Route path="/shop" element={<ShopPage />} />
              <Route path="/shop/:categorySlug/:productSlug" element={<ShopPage />} />
              <Route path="/services/shop" element={<ShopPage />} />

              {/* Module 7: Tournaments & Leagues */}
              <Route path="/tournaments" element={<TournamentsPage />} />
              <Route path="/tournaments/:slug" element={<TournamentsPage />} />
              <Route path="/tournaments/:slug/:subView" element={<TournamentsPage />} />
              <Route path="/tournaments/:slug/:subView/:stage" element={<TournamentsPage />} />
              <Route path="/unsubscribe" element={<UnsubscribePage />} />

              {/* Automatic Redirects for Legacy Service URLs */}
              <Route path="/booking" element={<RedirectPreserveQuery to="/services/court-booking" />} />
              <Route path="/court-booking" element={<RedirectPreserveQuery to="/services/court-booking" />} />
              <Route path="/court-map" element={<RedirectPreserveQuery to="/services/court-map" />} />
              <Route path="/training" element={<RedirectPreserveQuery to="/services/training-scrimmage" />} />
              <Route path="/services/training" element={<RedirectPreserveQuery to="/services/training-scrimmage" />} />
              <Route path="/store" element={<RedirectPreserveQuery to="/shop" />} />

              {/* Module 6: Member Registration */}
              <Route path="/register" element={<MemberRegisterPage />} />

              {/* Legal, Pricing & Policies (online.gov.vn compliance) */}
              <Route path="/pricing" element={<PricingPage />} />
              <Route path="/policies/payment" element={<PaymentPolicyPage />} />
              <Route path="/policies/delivery" element={<DeliveryPolicyPage />} />
              <Route path="/policies/warranty" element={<WarrantyPolicyPage />} />
              <Route path="/policies/refund" element={<RefundPolicyPage />} />
              <Route path="/policies/privacy" element={<PrivacyPolicyPage />} />
              <Route path="/policies/terms" element={<TermsPolicyPage />} />

              {/* Dedicated Login & Admin Routes */}
              <Route path="/login" element={currentUser.role !== 'GUEST' ? <Navigate to={getPostLoginPath(currentUser.role)} replace /> : <AuthModal isOpen mode="page" onClose={() => {}} onSuccess={handleUserChange} />} />
              <Route path="/admin" element={<Navigate to={currentUser.role === 'GUEST' ? '/login' : getPostLoginPath(currentUser.role)} replace />} />
              <Route
                path="/admin/dashboard"
                element={currentUser.role === 'GUEST' ? <Navigate to="/login" replace /> : (
                  <AdminDashboardPage
                    currentUser={currentUser}
                    onOpenSheets={() => setSheetsModalOpen(true)}
                    onUserChange={handleUserChange}
                  />
                )}
              />

              {/* Catch-all 404 Not Found */}
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
          </GlobalRouteErrorBoundary>
        </MainShell>

        {/* Professional Footer with Embedded Arena Map (Hidden on /admin/* routes) */}
        <PublicFooterGuard />

        {/* Google Sheets Live Multi-Tab Viewer (Lazy-loaded on demand) */}
        {sheetsModalOpen && (
          <Suspense fallback={null}>
            <GoogleSheetsViewerModal
              isOpen={sheetsModalOpen}
              onClose={() => setSheetsModalOpen(false)}
            />
          </Suspense>
        )}

        {/* Floating Back to Top Button */}
        <BackToTop />

        {/* Public-only Seasonal Overlay (never runs inside /admin or when theme === 'NONE') */}
        <PublicSeasonalGuard />

        {/* WebGL 3D Water Ripple & Circular Reveal Login Transition (Lazy-loaded on demand) */}
        {rippleOrigin && (
          <Suspense fallback={null}>
            <WaterRippleReveal origin={rippleOrigin} onComplete={handleRippleComplete} />
          </Suspense>
        )}

      </div>
      <Analytics />
    </BrowserRouter>
    </SystemStatusProvider>
  );
}
