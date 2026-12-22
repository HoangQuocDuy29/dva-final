import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { User as UserType, StoreSubView, GuestSessionRecord } from '../../../types';
import { authService } from '../../../services/api';
import { AdminDashboardContextValue, AdminTabId } from '../types';
import { VALID_TABS, ADMIN_ALLOWED_TABS, MEMBER_ALLOWED_TABS, createInitialManageDate } from '../constants';
import { useFeedback } from '../hooks/useFeedback';
import { useAdminData } from '../hooks/useAdminData';

const SIDEBAR_STORAGE_KEY = 'dva_admin_sidebar_collapsed';
const VALID_STORE_VIEWS: readonly StoreSubView[] = ['PRODUCTS', 'ORDERS', 'CATEGORIES', 'SIZE_GUIDE'] as const;

const AdminDashboardContext = createContext<AdminDashboardContextValue | undefined>(undefined);

interface AdminDashboardProviderProps {
  currentUser: UserType;
  onOpenSheets: () => void;
  onUserChange?: (user: UserType) => void;
  children: React.ReactNode;
}

export const AdminDashboardProvider: React.FC<AdminDashboardProviderProps> = ({
  currentUser,
  onOpenSheets,
  onUserChange,
  children,
}) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const handleLogout = useCallback(() => {
    const guestUser = authService.logout();
    try {
      document.cookie.split(';').forEach((cookie) => {
        const eqPos = cookie.indexOf('=');
        const name = (eqPos > -1 ? cookie.slice(0, eqPos) : cookie).trim();
        if (name) {
          document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/`;
        }
      });
    } catch {
      // Ignore cookie access errors
    }
    if (onUserChange) {
      onUserChange(guestUser);
    }
    navigate('/', { replace: true });
  }, [navigate, onUserChange]);

  const currentTabParam = (searchParams.get('tab') || 'OVERVIEW').toUpperCase();
  const currentViewParam = (searchParams.get('view') || 'ORDERS').toUpperCase();
  const isSuperAdmin = currentUser.role === 'SUPERADMIN';
  const isRef = currentUser.role === 'REF';
  const isCaptain = currentUser.role === 'CAPTAIN';
  const isCoach = currentUser.role === 'COACH';
  const isPlayer = currentUser.role === 'PLAYER';
  const isMemberPortal = isCoach || isPlayer || currentUser.role === 'STAFF';
  const isAdmin = currentUser.role === 'ADMIN' || currentUser.role === 'SUPERADMIN';

  const activeModule: AdminTabId = isRef
    ? 'TOURNAMENTS'
    : isCaptain
      ? (currentTabParam === 'CAPTAIN_PROFILE' ? 'CAPTAIN_PROFILE' : 'VENUES')
      : isMemberPortal
        ? MEMBER_ALLOWED_TABS.includes(currentTabParam as AdminTabId)
          ? (currentTabParam as AdminTabId)
          : 'MEMBER_OVERVIEW'
        : isSuperAdmin
          ? VALID_TABS.includes(currentTabParam as any)
            ? (currentTabParam as AdminTabId)
            : 'OVERVIEW'
          : ADMIN_ALLOWED_TABS.includes(currentTabParam as any)
            ? (currentTabParam as AdminTabId)
            : 'OVERVIEW';

  const storeSubView: StoreSubView = VALID_STORE_VIEWS.includes(currentViewParam as StoreSubView)
    ? (currentViewParam as StoreSubView)
    : 'ORDERS';

  const setActiveModule = useCallback(
    (mod: AdminTabId | string, subView?: string) => {
      const upper = mod.toUpperCase() as AdminTabId;
      if (isRef) {
        setSearchParams({ tab: 'tournaments' });
        return;
      }
      if (isCaptain) {
        setSearchParams({ tab: upper === 'CAPTAIN_PROFILE' ? 'captain_profile' : 'venues' });
        return;
      }
      if (isMemberPortal) {
        const safeMemberMod = MEMBER_ALLOWED_TABS.includes(upper) ? upper : 'MEMBER_OVERVIEW';
        setSearchParams({ tab: safeMemberMod.toLowerCase() });
        return;
      }
      const safeMod =
        !isSuperAdmin && !ADMIN_ALLOWED_TABS.includes(upper) ? 'OVERVIEW' : mod;
      const nextParams: Record<string, string> = { tab: safeMod.toLowerCase() };
      if (subView && isSuperAdmin) {
        nextParams.view = subView.toLowerCase();
      }
      setSearchParams(nextParams);
    },
    [setSearchParams, isSuperAdmin, isRef, isCaptain, isMemberPortal]
  );

  const setStoreSubView = useCallback(
    (view: StoreSubView) => {
      if (!isSuperAdmin) return;
      setSearchParams({ tab: 'store', view: view.toLowerCase() });
    },
    [setSearchParams, isSuperAdmin]
  );

  const { feedback, setFeedback, notify } = useFeedback();
  const { loading, fetchData, data, setData } = useAdminData(
    activeModule,
    isSuperAdmin,
    isAdmin,
    isCaptain,
    isMemberPortal,
    isRef
  );

  // Court Schedule & Slot Lock Control state (shared across COURTS and BOOKINGS)
  const [selectedManageCourtId, setSelectedManageCourtId] = useState<string>('court-btl');
  const [adminSelectedSubCourt, setAdminSelectedSubCourt] = useState<string>('Sân A');
  const [selectedManageDate, setSelectedManageDate] = useState<string>(createInitialManageDate);

  // Shared Guest Session Email Modal visibility (SUPERADMIN only)
  const [isGuestModalOpen, setIsGuestModalOpen] = useState(false);
  const [guestModalError, setGuestModalError] = useState<string | null>(null);

  const [guestModalPrefill, setGuestModalPrefill] = useState<GuestSessionRecord | null>(null);

  const openGuestModal = useCallback(() => {
    if (!isSuperAdmin) return;
    setGuestModalPrefill(null);
    setGuestModalError(null);
    setIsGuestModalOpen(true);
  }, [isSuperAdmin]);

  const openGuestModalFromSession = useCallback(
    (session: GuestSessionRecord) => {
      if (!isSuperAdmin) return;
      setGuestModalPrefill(session);
      setGuestModalError(null);
      setIsGuestModalOpen(true);
    },
    [isSuperAdmin]
  );

  const closeGuestModal = useCallback(() => {
    setIsGuestModalOpen(false);
  }, []);

  // Self-service Change My Password modal (accessible to all authenticated admins)
  const [isChangePasswordModalOpen, setIsChangePasswordModalOpen] = useState(false);

  const openChangePasswordModal = useCallback(() => {
    setIsChangePasswordModalOpen(true);
  }, []);

  const closeChangePasswordModal = useCallback(() => {
    setIsChangePasswordModalOpen(false);
  }, []);

  // Sidebar UI state (Spec 005) — client-only, persisted to localStorage
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, isSidebarCollapsed ? '1' : '0');
    } catch {
      // Storage unavailable (private mode) — keep in-memory state only
    }
  }, [isSidebarCollapsed]);

  useEffect(() => {
    setIsMobileNavOpen(false);
  }, [activeModule]);

  const value: AdminDashboardContextValue = {
    currentUser,
    isAdmin,
    isSuperAdmin,
    isRef,
    isCaptain,
    isCoach,
    isPlayer,
    isMemberPortal,
    onOpenSheets,
    onUserChange,
    handleLogout,
    activeModule,
    setActiveModule,
    storeSubView,
    setStoreSubView,
    feedback,
    setFeedback,
    notify,
    loading,
    fetchData,
    data,
    setData,
    courtSelection: {
      selectedManageCourtId,
      setSelectedManageCourtId,
      adminSelectedSubCourt,
      setAdminSelectedSubCourt,
      selectedManageDate,
      setSelectedManageDate,
    },
    isGuestModalOpen,
    setIsGuestModalOpen,
    guestModalError,
    setGuestModalError,
    openGuestModal,
    openGuestModalFromSession,
    guestModalPrefill,
    closeGuestModal,
    isChangePasswordModalOpen,
    openChangePasswordModal,
    closeChangePasswordModal,
    isSidebarCollapsed,
    setIsSidebarCollapsed,
    isMobileNavOpen,
    setIsMobileNavOpen,
  };

  return (
    <AdminDashboardContext.Provider value={value}>
      {children}
    </AdminDashboardContext.Provider>
  );
};

export function useAdminDashboard(): AdminDashboardContextValue {
  const ctx = useContext(AdminDashboardContext);
  if (!ctx) {
    throw new Error('useAdminDashboard must be used within an AdminDashboardProvider');
  }
  return ctx;
}
