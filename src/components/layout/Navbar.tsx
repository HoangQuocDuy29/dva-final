import React, { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { 
  User, 
  Menu, 
  X, 
  ChevronDown, 
  UserPlus,
  LogOut,
  LayoutDashboard,
  CalendarDays,
  MapPin,
  Users,
  ShoppingBag,
  Info,
  Compass,
  Target,
  Award
} from 'lucide-react';
import { User as UserType } from '../../types';
import { authService } from '../../services/api';
import { useSystemStatus } from '../../context/SystemStatusContext';
import { optimizeCloudinaryUrl } from '../../utils/cloudinary';
import { XmasLogoAntlers } from '../common/SeasonalOverlay';

interface NavbarProps {
  currentUser: UserType;
  onUserChange: (user: UserType) => void;
  onOpenAuth: () => void;
}

// Single-layer Glassmorphism pills (no nested backdrop-blur inside glass Navbar)
const SIGN_IN_GLASS_PILL =
  'group relative items-center justify-center gap-2 rounded-full text-xs font-semibold tracking-wide text-slate-200 hover:text-white bg-white/[0.04] hover:bg-white/[0.10] border border-white/[0.12] hover:border-white/[0.26] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition-all duration-200 active:scale-95 whitespace-nowrap cursor-pointer';
const JOIN_DVA_GLASS_PILL =
  'group relative overflow-hidden items-center justify-center gap-2 rounded-full text-xs font-bold tracking-wide text-white bg-gradient-to-r from-red-600/90 via-orange-500/90 to-amber-500/90 hover:from-red-500 hover:via-orange-500 hover:to-amber-400 bg-origin-border bg-no-repeat border border-orange-300/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.38),0_4px_18px_rgba(249,115,22,0.35)] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.5),0_6px_24px_rgba(249,115,22,0.5)] transition-all duration-200 active:scale-95 whitespace-nowrap';
const GLASS_SHIMMER_SWEEP =
  'pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 ease-out bg-gradient-to-r from-transparent via-white/25 to-transparent';

type DesktopNavKey =
  | 'home'
  | 'players'
  | 'services'
  | 'tournaments'
  | 'shop'
  | 'information'
  | 'news';

const getActiveDesktopNavKey = (pathname: string): DesktopNavKey | null => {
  if (pathname === '/') return 'home';
  if (pathname === '/players' || pathname.startsWith('/players/')) return 'players';
  if (
    pathname === '/shop' ||
    pathname.startsWith('/shop/') ||
    pathname === '/services/shop' ||
    pathname.startsWith('/services/shop/')
  ) {
    return 'shop';
  }
  if (
    pathname === '/services' ||
    pathname.startsWith('/services/') ||
    pathname === '/booking' ||
    pathname.startsWith('/booking/') ||
    pathname === '/court-booking' ||
    pathname.startsWith('/court-booking/') ||
    pathname === '/court-map' ||
    pathname.startsWith('/court-map/') ||
    pathname === '/training' ||
    pathname.startsWith('/training/')
  ) {
    return 'services';
  }
  if (pathname === '/tournaments' || pathname.startsWith('/tournaments/')) return 'tournaments';
  if (pathname === '/information' || pathname.startsWith('/information/')) return 'information';
  if (pathname === '/news' || pathname.startsWith('/news/')) return 'news';
  return null;
};

export const Navbar: React.FC<NavbarProps> = ({ 
  currentUser, 
  onUserChange, 
  onOpenAuth 
}) => {
  const { seasonalTheme } = useSystemStatus();
  const isXmas = seasonalTheme === 'WINTER_XMAS';
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const [servicesDropdownOpen, setServicesDropdownOpen] = useState(false);
  const [mobileServicesOpen, setMobileServicesOpen] = useState(false);
  const [infoDropdownOpen, setInfoDropdownOpen] = useState(false);
  const [mobileInfoOpen, setMobileInfoOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const servicesRef = useRef<HTMLDivElement>(null);
  const infoRef = useRef<HTMLDivElement>(null);
  const desktopNavRef = useRef<HTMLElement>(null);
  const itemRefs = useRef<Record<string, HTMLElement | null>>({});
  const [pill, setPill] = useState<{ left: number; width: number; visible: boolean }>({
    left: 0,
    width: 0,
    visible: false,
  });
  const closeTimeoutRef = useRef<number | null>(null);
  const infoCloseTimeoutRef = useRef<number | null>(null);
  const location = useLocation();
  const navigate = useNavigate();

  // Scroll detection with passive listener and unmount cleanup
  useEffect(() => {
    setAvatarError(false);
  }, [currentUser.avatarUrl]);

  useEffect(() => {
    const handleScroll = () => {
      const next = window.scrollY > 40;
      setIsScrolled((prev) => (prev === next ? prev : next));
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close menus on route change & auto-expand mobile accordion on service/info pages
  useEffect(() => {
    setMobileMenuOpen(false);
    setUserDropdownOpen(false);
    setServicesDropdownOpen(false);
    setInfoDropdownOpen(false);
    if (location.pathname.startsWith('/services')) {
      setMobileServicesOpen(true);
    }
    if (location.pathname.startsWith('/information')) {
      setMobileInfoOpen(true);
    }
  }, [location.pathname]);

  // Cleanup hover timer on unmount
  useEffect(() => {
    return () => {
      if (closeTimeoutRef.current) {
        window.clearTimeout(closeTimeoutRef.current);
      }
      if (infoCloseTimeoutRef.current) {
        window.clearTimeout(infoCloseTimeoutRef.current);
      }
    };
  }, []);

  const handleServicesMouseEnter = () => {
    if (closeTimeoutRef.current) {
      window.clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
    setServicesDropdownOpen(true);
  };

  const handleServicesMouseLeave = () => {
    if (closeTimeoutRef.current) {
      window.clearTimeout(closeTimeoutRef.current);
    }
    closeTimeoutRef.current = window.setTimeout(() => {
      setServicesDropdownOpen(false);
    }, 150);
  };

  const handleInfoMouseEnter = () => {
    if (infoCloseTimeoutRef.current) {
      window.clearTimeout(infoCloseTimeoutRef.current);
      infoCloseTimeoutRef.current = null;
    }
    setInfoDropdownOpen(true);
  };

  const handleInfoMouseLeave = () => {
    if (infoCloseTimeoutRef.current) {
      window.clearTimeout(infoCloseTimeoutRef.current);
    }
    infoCloseTimeoutRef.current = window.setTimeout(() => {
      setInfoDropdownOpen(false);
    }, 150);
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setUserDropdownOpen(false);
      }
      if (servicesRef.current && !servicesRef.current.contains(event.target as Node)) {
        setServicesDropdownOpen(false);
      }
      if (infoRef.current && !infoRef.current.contains(event.target as Node)) {
        setInfoDropdownOpen(false);
      }
    };
    if (userDropdownOpen || servicesDropdownOpen || infoDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [userDropdownOpen, servicesDropdownOpen, infoDropdownOpen]);

  const primaryNavLinks = [
    { label: 'Home', path: '/' },
    { label: 'Players', path: '/players' },
  ];

  const secondaryNavLinks = [
    { label: 'Tournaments', path: '/tournaments' },
    { label: 'Shop', path: '/shop' },
  ];

  const infoItems = [
    {
      title: 'Club Fees & Guidelines',
      subtitle: 'Official rate cards, weekly matrix & rules',
      path: '/information',
      icon: Info,
      exact: true,
    },
    {
      title: 'How to Join',
      subtitle: 'Step-by-step newcomer guide from booking to court check-in',
      path: '/information/how-to-join',
      icon: Compass,
      exact: false,
    },
    {
      title: 'Squad Try-Out Program',
      subtitle: 'Weekly test schedule, criteria & apply',
      path: '/information/try-out',
      icon: Target,
      exact: false,
    },
    {
      title: '🇺🇸 USAV Skill Levels Guide',
      subtitle: 'Official C → Open USA Volleyball rating system',
      path: '/information/skill-levels',
      icon: Award,
      exact: false,
    },
  ];

  const isInfoActive = location.pathname.startsWith('/information');

  const serviceItems = [
    {
      title: 'Court Booking',
      subtitle: 'Reserve indoor courts & practice slots',
      path: '/services/court-booking',
      icon: CalendarDays,
    },
    {
      title: 'Hanoi Court Map',
      subtitle: 'Interactive live map, teams & play styles',
      path: '/services/court-map',
      icon: MapPin,
    },
    {
      title: 'Training & Scrimmage',
      subtitle: 'Coaching clinics & weekly open games',
      path: '/services/training-scrimmage',
      icon: Users,
    },
    {
      title: 'Shop',
      subtitle: 'Official jerseys, custom printing & gear',
      path: '/shop',
      icon: ShoppingBag,
    },
  ];

  const isServicesActive =
    location.pathname.startsWith('/services') ||
    location.pathname.startsWith('/booking') ||
    location.pathname.startsWith('/court-booking') ||
    location.pathname.startsWith('/training');

  const isActive = (path: string) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  const isAdmin =
    currentUser.role === 'ADMIN' ||
    currentUser.role === 'SUPERADMIN' ||
    currentUser.role === 'CAPTAIN' ||
    currentUser.role === 'COACH' ||
    currentUser.role === 'PLAYER' ||
    currentUser.role === 'STAFF';
  const isAdminRoute = location.pathname.startsWith('/admin');
  const compactNav = isScrolled && !isAdminRoute;
  const activeNavKey = getActiveDesktopNavKey(location.pathname);

  const setItemRef = (key: DesktopNavKey) => (el: HTMLElement | null) => {
    itemRefs.current[key] = el;
  };

  const updatePill = useCallback(() => {
    if (!activeNavKey) {
      setPill((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    const el = itemRefs.current[activeNavKey];
    if (!el || el.offsetWidth === 0) {
      setPill((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    const nextLeft = el.offsetLeft;
    const nextWidth = el.offsetWidth;
    setPill((prev) =>
      prev.left === nextLeft && prev.width === nextWidth && prev.visible
        ? prev
        : { left: nextLeft, width: nextWidth, visible: true }
    );
  }, [activeNavKey]);

  useLayoutEffect(() => {
    updatePill();
    let rafId: number | null = null;
    const scheduleUpdate = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        updatePill();
      });
    };
    window.addEventListener('resize', scheduleUpdate, { passive: true });
    const navEl = desktopNavRef.current;
    let observer: ResizeObserver | null = null;
    if (navEl && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(scheduleUpdate);
      observer.observe(navEl);
    }
    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener('resize', scheduleUpdate);
      observer?.disconnect();
    };
  }, [updatePill, compactNav]);
  const dashboardButtonLabel =
    currentUser.role === 'CAPTAIN'
      ? 'My Team Workspace'
      : currentUser.role === 'COACH'
        ? 'Coach Workspace'
        : currentUser.role === 'PLAYER' || currentUser.role === 'STAFF'
          ? 'Athlete Dashboard'
          : 'Open Admin Dashboard';

  return (
    <>
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/70 z-40 lg:hidden animate-in fade-in duration-200"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}
      <header
        className={`fixed top-0 left-0 right-0 z-50 transform-gpu dva-gpu-layer bg-transparent border-none shadow-none flex flex-col items-center pointer-events-none ${
          isAdminRoute
            ? 'pt-0 px-0'
            : 'pt-[env(safe-area-inset-top)] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:pl-[max(1.25rem,env(safe-area-inset-left))] sm:pr-[max(1.25rem,env(safe-area-inset-right))]'
        }`}
      >
      {/* Khối Navbar chính (Inner Capsule): Permanent Floating Glass Pill on Public routes */}
      <div
        className={`dva-nav-pill pointer-events-auto transition-[background-color,box-shadow,border-color,padding] duration-300 ease-out flex items-center justify-between w-full ${
          isAdminRoute
            ? 'gap-2 sm:gap-3 lg:gap-5 max-w-none rounded-none h-20 border-b border-white/10 bg-[#0B0D12]/90 backdrop-blur-2xl px-4 sm:px-6 lg:px-8'
            : compactNav
              ? 'mt-3 gap-1.5 lg:gap-2 xl:gap-3 max-w-[96vw] xl:max-w-7xl rounded-full h-14 bg-[#0B0E14]/80 backdrop-blur-md border border-white/[0.14] shadow-[0_8px_32px_rgba(0,0,0,0.45)] px-3 sm:px-4 xl:px-5'
              : 'mt-3 gap-1.5 sm:gap-2.5 lg:gap-2 xl:gap-4 max-w-[96vw] xl:max-w-7xl rounded-full h-14 xl:h-15 bg-[#0B0E14]/55 backdrop-blur-md border border-white/[0.08] shadow-[0_4px_20px_rgba(0,0,0,0.28)] px-3.5 sm:px-5 lg:px-4 xl:px-6'
        }`}
      >
        {/* Brand Wordmark & Dynamic Logo Slot */}
        <Link to="/" className="flex items-center gap-2 xl:gap-2.5 text-white group whitespace-nowrap shrink-0">
          <div className="relative shrink-0">
            {isXmas && !isAdminRoute && <XmasLogoAntlers size="sm" />}
            <div
              className={`overflow-hidden bg-gradient-to-br from-red-600 to-orange-500 flex items-center justify-center shadow-lg shadow-red-900/30 group-hover:scale-105 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] relative ${
                compactNav ? 'w-8 h-8 rounded-xl' : 'w-9 h-9 lg:w-8 lg:h-8 xl:w-10 xl:h-10 rounded-2xl lg:rounded-xl xl:rounded-2xl'
              }`}
            >
              <img
                src="/logo.webp"
                alt="DVA Logo"
                width={40}
                height={40}
                decoding="async"
                className="w-full h-full object-contain"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                  const fallback = (e.target as HTMLElement).nextElementSibling;
                  if (fallback) (fallback as HTMLElement).style.display = 'flex';
                }}
              />
              <div className="hidden items-center justify-center w-full h-full text-white">
                <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <path d="m4.93 4.93 4.24 4.24" />
                  <path d="m14.83 9.17 4.24-4.24" />
                  <path d="m14.83 14.83 4.24 4.24" />
                  <path d="m9.17 14.83-4.24 4.24" />
                  <circle cx="12" cy="12" r="4" />
                </svg>
              </div>
            </div>
          </div>
          <div className="flex flex-col">
            <span
              className={`font-heading font-black tracking-tight text-white flex items-center gap-1 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                compactNav ? 'text-sm xl:text-base' : 'text-base lg:text-sm xl:text-lg'
              }`}
            >
              DVA <span className="text-orange-500">VOLLEYBALL</span>
            </span>
            <span
              className={`tracking-widest text-slate-400 uppercase font-bold transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                compactNav ? 'text-[8px] leading-tight' : 'text-[9px] lg:text-[8px] xl:text-[10px] leading-normal'
              }`}
            >
              SPORTS ARENA
            </span>
          </div>
        </Link>

        {/* Public Nav Links (Landscape Tablet >= 1024px & Desktop: Sliding Pill Indicator) */}
        <nav
          ref={desktopNavRef}
          className={`hidden lg:flex relative items-center p-1 rounded-full bg-white/[0.03] border border-white/[0.06] shrink-0 ${
            compactNav
              ? 'gap-0.5 xl:gap-1 text-xs xl:text-[13px]'
              : 'gap-0.5 xl:gap-1 text-xs xl:text-sm'
          }`}
        >
          {/* Single Sliding Pill Background */}
          <span
            aria-hidden="true"
            className="absolute top-1 bottom-1 left-0 rounded-full pointer-events-none z-0 bg-white/[0.12] border border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] transition-[transform,width,opacity] duration-250 ease-out will-change-[transform,width]"
            style={{
              transform: `translateX(${pill.left}px)`,
              width: pill.width,
              opacity: pill.visible ? 1 : 0,
            }}
          />

          {primaryNavLinks.map((link) => {
            const navKey: DesktopNavKey = link.path === '/' ? 'home' : 'players';
            const active = activeNavKey === navKey;
            return (
              <Link
                key={link.path}
                ref={setItemRef(navKey)}
                to={link.path}
                className={`whitespace-nowrap shrink-0 transition-colors ${compactNav ? 'px-2 xl:px-2.5' : 'px-2 xl:px-3.5'} py-1.5 rounded-full relative z-10 ${
                  active
                    ? 'text-white font-semibold'
                    : 'text-slate-300 hover:text-white font-medium'
                }`}
              >
                {link.label}
              </Link>
            );
          })}

          {/* Services Hover Dropdown */}
          <div
            ref={(el) => {
              servicesRef.current = el;
              itemRefs.current['services'] = el;
            }}
            className="relative"
            onMouseEnter={handleServicesMouseEnter}
            onMouseLeave={handleServicesMouseLeave}
          >
            <button
              type="button"
              onClick={() => setServicesDropdownOpen((prev) => !prev)}
              className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${compactNav ? 'px-2 xl:px-2.5' : 'px-2 xl:px-3.5'} py-1.5 rounded-full cursor-pointer relative z-10 ${
                activeNavKey === 'services' || servicesDropdownOpen
                  ? 'text-white font-semibold'
                  : 'text-slate-300 hover:text-white font-medium'
              }`}
              aria-expanded={servicesDropdownOpen}
              aria-haspopup="true"
            >
              <span>Services</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  servicesDropdownOpen ? 'rotate-180 text-orange-400' : 'text-slate-400'
                }`}
              />
            </button>

            {/* Desktop Dropdown Flyout */}
            {servicesDropdownOpen && (
              <div className="absolute top-full left-1/2 -translate-x-1/2 pt-2.5 z-50 w-72 lg:w-80 animate-in fade-in zoom-in-95 duration-150">
                <div className="rounded-2xl backdrop-blur-md bg-[#0B0E14]/95 border border-white/10 shadow-2xl shadow-black/80 p-2 space-y-1">
                  {serviceItems.map((item) => {
                    const ItemIcon = item.icon;
                    const itemActive = location.pathname.startsWith(item.path);
                    return (
                      <Link
                        key={item.path}
                        to={item.path}
                        onClick={() => setServicesDropdownOpen(false)}
                        className={`group flex items-center gap-3 p-2.5 rounded-xl transition-all duration-200 ${
                          itemActive
                            ? 'bg-white/[0.08] text-white'
                            : 'hover:bg-white/[0.05] text-slate-200 hover:text-white'
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border transition-all duration-200 ${
                            itemActive
                              ? 'bg-gradient-to-br from-red-500/20 to-orange-500/20 border-orange-500/50 text-orange-400 shadow-sm'
                              : 'bg-white/[0.03] border-white/10 text-slate-400 group-hover:border-orange-500/40 group-hover:text-orange-400 group-hover:bg-orange-500/10'
                          }`}
                        >
                          <ItemIcon className="w-4 h-4" />
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="text-xs font-bold leading-tight group-hover:text-orange-400 transition-colors">
                            {item.title}
                          </span>
                          <span className="text-[11px] text-slate-400 leading-tight mt-0.5 truncate">
                            {item.subtitle}
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {secondaryNavLinks.map((link) => {
            const navKey: DesktopNavKey = link.path === '/tournaments' ? 'tournaments' : 'shop';
            const active = activeNavKey === navKey;
            return (
              <Link
                key={link.path}
                ref={setItemRef(navKey)}
                to={link.path}
                className={`whitespace-nowrap shrink-0 transition-colors ${compactNav ? 'px-2 xl:px-2.5' : 'px-2 xl:px-3.5'} py-1.5 rounded-full relative z-10 ${
                  active
                    ? 'text-white font-semibold'
                    : 'text-slate-300 hover:text-white font-medium'
                }`}
              >
                {link.label}
              </Link>
            );
          })}

          {/* Information Hover Dropdown (Links to /information & /information/try-out) */}
          <div
            ref={(el) => {
              infoRef.current = el;
              itemRefs.current['information'] = el;
            }}
            className="relative"
            onMouseEnter={handleInfoMouseEnter}
            onMouseLeave={handleInfoMouseLeave}
          >
            <div className={`inline-flex items-center gap-0.5 ${compactNav ? 'px-2 xl:px-2.5' : 'px-2 xl:px-3.5'} py-1.5 rounded-full relative z-10`}>
              <Link
                to="/information"
                onClick={() => setInfoDropdownOpen(false)}
                className={`whitespace-nowrap shrink-0 transition-colors ${
                  activeNavKey === 'information' || infoDropdownOpen
                    ? 'text-white font-semibold'
                    : 'text-slate-300 hover:text-white font-medium'
                }`}
              >
                Information
              </Link>
              <button
                type="button"
                onClick={() => setInfoDropdownOpen((prev) => !prev)}
                aria-label="Toggle Information Menu"
                aria-expanded={infoDropdownOpen}
                aria-haspopup="true"
                className="p-0.5 cursor-pointer text-slate-400 hover:text-white transition-colors"
              >
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    infoDropdownOpen ? 'rotate-180 text-orange-400' : 'text-slate-400'
                  }`}
                />
              </button>
            </div>

            {infoDropdownOpen && (
              <div className="absolute top-full left-1/2 -translate-x-1/2 pt-2.5 z-50 w-72 lg:w-80 animate-in fade-in zoom-in-95 duration-150">
                <div className="rounded-2xl backdrop-blur-md bg-[#0B0E14]/95 border border-white/10 shadow-2xl shadow-black/80 p-2 space-y-1">
                  {infoItems.map((item) => {
                    const ItemIcon = item.icon;
                    const itemActive = item.exact
                      ? location.pathname === item.path
                      : location.pathname.startsWith(item.path);
                    return (
                      <Link
                        key={item.path}
                        to={item.path}
                        onClick={() => setInfoDropdownOpen(false)}
                        className={`group flex items-center gap-3 p-2.5 rounded-xl transition-all duration-200 ${
                          itemActive
                            ? 'bg-white/[0.08] text-white'
                            : 'hover:bg-white/[0.05] text-slate-200 hover:text-white'
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border transition-all duration-200 ${
                            itemActive
                              ? 'bg-gradient-to-br from-red-500/20 to-orange-500/20 border-orange-500/50 text-orange-400 shadow-sm'
                              : 'bg-white/[0.03] border-white/10 text-slate-400 group-hover:border-orange-500/40 group-hover:text-orange-400 group-hover:bg-orange-500/10'
                          }`}
                        >
                          <ItemIcon className="w-4 h-4" />
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="text-xs font-bold leading-tight group-hover:text-orange-400 transition-colors">
                            {item.title}
                          </span>
                          <span className="text-[11px] text-slate-400 leading-tight mt-0.5 truncate">
                            {item.subtitle}
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <Link
            ref={setItemRef('news')}
            to="/news"
            className={`whitespace-nowrap shrink-0 transition-colors ${compactNav ? 'px-2 xl:px-2.5' : 'px-2 xl:px-3.5'} py-1.5 rounded-full relative z-10 ${
              activeNavKey === 'news'
                ? 'text-white font-semibold'
                : 'text-slate-300 hover:text-white font-medium'
            }`}
          >
            News
          </Link>
        </nav>

        {/* Action Area */}
        <div className={`relative z-30 pointer-events-auto flex items-center shrink-0 ${compactNav ? 'gap-1.5' : 'gap-1.5 sm:gap-2'}`}>
          {/* User Account / Role Pill (Desktop & Tablet) — hidden on /admin/* routes to avoid duplicate profile header */}
          {!isAdminRoute && (
          <div ref={dropdownRef} className="relative shrink-0">
            {currentUser.role === 'GUEST' ? (
              <button
                onClick={onOpenAuth}
                className={`hidden sm:inline-flex shrink-0 ${compactNav ? 'h-8 px-2.5 xl:px-3' : 'h-9 lg:h-8 xl:h-9 px-3.5 lg:px-2.5 xl:px-4'} ${SIGN_IN_GLASS_PILL}`}
              >
                <User className="w-3.5 h-3.5 text-slate-400 group-hover:text-orange-400 transition-colors shrink-0" />
                <span>Sign In</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setUserDropdownOpen((prev) => !prev);
                }}
                aria-expanded={userDropdownOpen}
                aria-haspopup="menu"
                aria-label="Account menu"
                className={`bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.12] rounded-full flex items-center text-xs font-semibold transition-colors duration-200 cursor-pointer whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-1 focus-visible:ring-orange-500/50 ${
                  compactNav ? 'p-1 pr-2 gap-1.5' : 'p-1 pr-2 md:px-2 md:py-1 gap-1.5 md:gap-2'
                }`}
              >
                <span className="w-7 h-7 md:w-6 md:h-6 rounded-full overflow-hidden shrink-0 border border-white/15 bg-white/[0.08] flex items-center justify-center text-[10px] font-bold text-slate-100">
                  {currentUser.avatarUrl?.trim() && !avatarError ? (
                    <img
                      src={optimizeCloudinaryUrl(currentUser.avatarUrl.trim(), 'thumb')}
                      alt={currentUser.fullName}
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarError(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    (currentUser.fullName || currentUser.email || 'U').trim().split(/\s+/).slice(-1)[0]?.[0]?.toUpperCase() || 'U'
                  )}
                </span>
                <span className={`hidden md:inline-flex lg:hidden xl:inline-flex ${compactNav ? 'text-[9px] px-1.5 py-0.5' : 'text-[10px] px-1.5 py-0.5'} font-semibold rounded-full uppercase border shrink-0 ${
                  currentUser.role === 'SUPERADMIN'
                    ? 'bg-red-500/15 border-red-500/25 text-red-300'
                    : currentUser.role === 'ADMIN'
                    ? 'bg-amber-500/15 border-amber-500/25 text-amber-300'
                    : currentUser.role === 'CAPTAIN'
                    ? 'bg-cyan-500/15 border-cyan-500/25 text-cyan-300'
                    : 'bg-sky-500/15 border-sky-500/25 text-sky-300'
                }`}>
                  {currentUser.role}
                </span>
                <span className={`hidden md:inline ${compactNav ? 'max-w-[56px] xl:max-w-[76px]' : 'max-w-[70px] lg:max-w-[64px] xl:max-w-[96px]'} truncate text-slate-100`}>
                  {currentUser.fullName.split(' ').slice(-1)[0]}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-200 ${
                    userDropdownOpen ? 'rotate-180 text-orange-400' : ''
                  }`}
                />
              </button>
            )}

            {userDropdownOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2.5 w-64 sm:w-72 bg-[#0B0E14]/92 backdrop-blur-md border border-white/[0.12] rounded-2xl shadow-[0_16px_40px_rgba(0,0,0,0.55)] overflow-hidden z-50 text-xs animate-in fade-in zoom-in-95 duration-150"
              >
                <div className="px-4 py-3 border-b border-white/[0.08]">
                  <div className="text-[11px] text-slate-400 font-medium">Signed in as</div>
                  <div className="font-bold text-white text-sm truncate">{currentUser.fullName}</div>
                  <div className="text-slate-400 text-[11px] truncate">{currentUser.email}</div>
                </div>

                {/* If Admin or SuperAdmin, quick link to dedicated dashboard */}
                {isAdmin && (
                  <div className="p-2 border-b border-white/[0.08]">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setUserDropdownOpen(false);
                        navigate('/admin/dashboard');
                      }}
                      className="w-full text-left px-3 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-orange-500 hover:brightness-110 text-white font-semibold flex items-center gap-2 shadow-sm transition-all cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-orange-500/50"
                    >
                      <LayoutDashboard className="w-4 h-4 shrink-0" />
                      <span>{dashboardButtonLabel}</span>
                    </button>
                  </div>
                )}

                <div className="p-2">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      const guest = authService.logout();
                      onUserChange(guest);
                      setUserDropdownOpen(false);
                      navigate('/');
                    }}
                    className="w-full text-left px-3 py-2.5 rounded-xl text-red-400 hover:bg-red-500/10 hover:text-red-300 font-semibold flex items-center gap-2 transition-colors cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-red-500/50"
                  >
                    <LogOut className="w-4 h-4 shrink-0" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
          )}

          {/* Primary CTA Button: Join DVA */}
          <Link
            to="/register"
            className={`hidden sm:inline-flex shrink-0 ${compactNav ? 'h-8 px-3 xl:px-3.5' : 'h-9 lg:h-8 xl:h-9 px-3.5 lg:px-3 xl:px-4'} ${JOIN_DVA_GLASS_PILL}`}
          >
            <span aria-hidden="true" className={GLASS_SHIMMER_SWEEP} />
            <UserPlus className="relative z-10 w-3.5 h-3.5 shrink-0" />
            <span className="relative z-10">Join DVA</span>
          </Link>

          {/* Mobile & Portrait Tablet hamburger button (< 1024px: lg:hidden) */}
          <button
            type="button"
            onClick={() => {
              setUserDropdownOpen(false);
              setMobileMenuOpen((prev) => !prev);
            }}
            aria-label="Toggle Navigation Menu"
            aria-expanded={mobileMenuOpen}
            className="lg:hidden w-10 h-10 rounded-full bg-white/[0.08] border border-white/15 text-white hover:bg-white/15 flex items-center justify-center cursor-pointer transition-all duration-300 shrink-0 focus:outline-none"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile & Portrait Tablet Drawer Menu */}
      {mobileMenuOpen && (
        <div
          className="w-full lg:hidden pointer-events-auto transition-opacity duration-200 ease-out animate-in slide-in-from-top-2 max-h-[calc(100dvh-5.75rem)] overflow-y-auto overscroll-contain no-scrollbar mt-3 max-w-6xl rounded-3xl bg-[#0B0D12]/95 border border-white/15 shadow-[0_24px_64px_rgba(0,0,0,0.75)] p-4 space-y-3"
        >
          
          {/* User status in mobile drawer if logged in (hidden on /admin/* routes) */}
          {!isAdminRoute && (currentUser.role !== 'GUEST' ? (
            <div className="p-3.5 rounded-2xl bg-white/[0.06] border border-white/15 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] text-slate-400 font-medium">Signed in as</div>
                <div className="font-bold text-white text-xs truncate">{currentUser.fullName}</div>
                <div className="text-[10px] text-slate-400 truncate">{currentUser.email}</div>
              </div>
              <span className={`px-2.5 py-0.5 text-[10px] rounded-full uppercase font-bold font-mono border shrink-0 ${
                currentUser.role === 'SUPERADMIN' 
                  ? 'bg-red-500/20 text-red-200 border-red-500/40'
                  : currentUser.role === 'ADMIN'
                  ? 'bg-amber-500/20 text-amber-200 border-amber-500/40'
                  : 'bg-sky-500/20 text-sky-200 border-sky-500/40'
              }`}>
                {currentUser.role}
              </span>
            </div>
          ) : (
            <div className="pb-1">
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuth();
                }}
                className={`inline-flex w-full h-10 px-4 ${SIGN_IN_GLASS_PILL}`}
              >
                <User className="w-3.5 h-3.5 text-slate-400 group-hover:text-orange-400 transition-colors shrink-0" />
                <span>Sign In to Portal</span>
              </button>
            </div>
          ))}

          {/* Navigation Links list */}
          <div className="space-y-1">
            {primaryNavLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                onClick={() => setMobileMenuOpen(false)}
                className={`block px-3.5 py-2.5 rounded-2xl text-sm font-semibold transition-colors ${
                  isActive(link.path)
                    ? 'bg-white/[0.08] text-orange-400 font-bold'
                    : 'text-slate-200 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                {link.label}
              </Link>
            ))}

            {/* Mobile Accordion for Services */}
            <div>
              <button
                type="button"
                onClick={() => setMobileServicesOpen((prev) => !prev)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-sm font-semibold transition-colors cursor-pointer ${
                  isServicesActive
                    ? 'bg-white/[0.08] text-orange-400 font-bold'
                    : 'text-slate-200 hover:bg-white/[0.06] hover:text-white'
                }`}
                aria-expanded={mobileServicesOpen}
              >
                <span>Services</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-200 ${
                    mobileServicesOpen ? 'rotate-180 text-orange-400' : 'text-slate-400'
                  }`}
                />
              </button>

              {mobileServicesOpen && (
                <div className="mt-1 ml-4 pl-3 border-l border-white/10 space-y-1 animate-in fade-in duration-150">
                  {serviceItems.map((item) => {
                    const ItemIcon = item.icon;
                    const itemActive = location.pathname.startsWith(item.path);
                    return (
                      <Link
                        key={item.path}
                        to={item.path}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`flex items-center gap-3 px-3 py-2 rounded-2xl text-xs transition-colors ${
                          itemActive
                            ? 'bg-white/[0.08] text-orange-400 font-bold'
                            : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                        }`}
                      >
                        <div
                          className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 border ${
                            itemActive
                              ? 'bg-orange-500/20 border-orange-500/40 text-orange-400'
                              : 'bg-white/[0.04] border-white/10 text-slate-400'
                          }`}
                        >
                          <ItemIcon className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="font-semibold text-xs leading-tight text-white">
                            {item.title}
                          </span>
                          <span className="text-[10px] text-slate-400 leading-tight mt-0.5 truncate">
                            {item.subtitle}
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            {secondaryNavLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                onClick={() => setMobileMenuOpen(false)}
                className={`block px-3.5 py-2.5 rounded-2xl text-sm font-semibold transition-colors ${
                  isActive(link.path)
                    ? 'bg-white/[0.08] text-orange-400 font-bold'
                    : 'text-slate-200 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                {link.label}
              </Link>
            ))}

            {/* Mobile Accordion for Information & Try-Out */}
            <div>
              <button
                type="button"
                onClick={() => setMobileInfoOpen((prev) => !prev)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-sm font-semibold transition-colors cursor-pointer ${
                  isInfoActive
                    ? 'bg-white/[0.08] text-orange-400 font-bold'
                    : 'text-slate-200 hover:bg-white/[0.06] hover:text-white'
                }`}
                aria-expanded={mobileInfoOpen}
              >
                <span>Information</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-200 ${
                    mobileInfoOpen ? 'rotate-180 text-orange-400' : 'text-slate-400'
                  }`}
                />
              </button>

              {mobileInfoOpen && (
                <div className="mt-1 ml-4 pl-3 border-l border-white/10 space-y-1 animate-in fade-in duration-150">
                  {infoItems.map((item) => {
                    const ItemIcon = item.icon;
                    const itemActive = item.exact
                      ? location.pathname === item.path
                      : location.pathname.startsWith(item.path);
                    return (
                      <Link
                        key={item.path}
                        to={item.path}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`flex items-center gap-3 px-3 py-2 rounded-2xl text-xs transition-colors ${
                          itemActive
                            ? 'bg-white/[0.08] text-orange-400 font-bold'
                            : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                        }`}
                      >
                        <div
                          className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 border ${
                            itemActive
                              ? 'bg-orange-500/20 border-orange-500/40 text-orange-400'
                              : 'bg-white/[0.04] border-white/10 text-slate-400'
                          }`}
                        >
                          <ItemIcon className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="font-semibold text-xs leading-tight text-white">
                            {item.title}
                          </span>
                          <span className="text-[10px] text-slate-400 leading-tight mt-0.5 truncate">
                            {item.subtitle}
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            <Link
              to="/news"
              onClick={() => setMobileMenuOpen(false)}
              className={`block px-3.5 py-2.5 rounded-2xl text-sm font-semibold transition-colors ${
                isActive('/news')
                  ? 'bg-white/[0.08] text-orange-400 font-bold'
                  : 'text-slate-200 hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              News
            </Link>
          </div>

          {/* Admin Dashboard shortcut if admin */}
          {isAdmin && (
            <div className="pt-1">
              <Link
                to="/admin/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full py-2.5 px-4 text-xs font-bold text-center text-white bg-white/[0.06] hover:bg-white/10 border border-white/15 rounded-full flex items-center justify-center gap-2 transition-colors"
              >
                <LayoutDashboard className="w-4 h-4 text-orange-400" />
                <span>Admin Dashboard</span>
              </Link>
            </div>
          )}

          {/* Sign out button in drawer if logged in */}
          {currentUser.role !== 'GUEST' && (
            <div>
              <button
                onClick={() => {
                  const guest = authService.logout();
                  onUserChange(guest);
                  setMobileMenuOpen(false);
                  navigate('/');
                }}
                className="w-full py-2.5 px-4 text-xs font-semibold text-rose-400 hover:bg-rose-500/15 rounded-full flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          )}

          {/* Primary CTA in drawer */}
          <div className="pt-3 border-t border-white/10">
            <Link
              to="/register"
              onClick={() => setMobileMenuOpen(false)}
              className={`inline-flex w-full h-10 px-4.5 ${JOIN_DVA_GLASS_PILL}`}
            >
              <span aria-hidden="true" className={GLASS_SHIMMER_SWEEP} />
              <UserPlus className="relative z-10 w-3.5 h-3.5 shrink-0" />
              <span className="relative z-10">Join DVA</span>
            </Link>
          </div>
        </div>
      )}
    </header>
    </>
  );
};
