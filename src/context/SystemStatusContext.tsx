import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { systemService } from '../services/api';
import { useSafariResumeRefresh } from '../utils/safariLifecycle';
import type { SeasonalTheme, SystemCommerceStatus } from '../types';

export const DEFAULT_COMMERCE_PAUSE_MESSAGE =
  'Hệ thống đặt sân, bảng giá & đăng ký trực tuyến đang tạm bảo trì trong thời gian hoàn thiện thủ tục. Vui lòng liên hệ Zalo 0768 299 329.';

const VALID_SEASONAL_THEMES = new Set<SeasonalTheme>(['NONE', 'WINTER_XMAS', 'TET_LUNAR', 'HALLOWEEN']);
const normalizeSeasonalTheme = (raw?: string | null): SeasonalTheme => {
  const clean = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  return VALID_SEASONAL_THEMES.has(clean as SeasonalTheme) ? (clean as SeasonalTheme) : 'NONE';
};

interface SystemStatusContextValue extends SystemCommerceStatus {
  isLoaded: boolean;
  refreshStatus: () => Promise<SystemCommerceStatus | null>;
  setSystemStatus: (next: SystemCommerceStatus) => void;
}

const SystemStatusContext = createContext<SystemStatusContextValue>({
  commercePaused: false,
  message: DEFAULT_COMMERCE_PAUSE_MESSAGE,
  pauseStartDate: null,
  pauseEndDate: null,
  seasonalTheme: 'NONE',
  isLoaded: false,
  refreshStatus: async () => null,
  setSystemStatus: () => {},
});

const normalizeStatus = (next?: Partial<SystemCommerceStatus> | null): SystemCommerceStatus => ({
  commercePaused: Boolean(next?.commercePaused),
  message: typeof next?.message === 'string' && next.message.trim() ? next.message.trim() : DEFAULT_COMMERCE_PAUSE_MESSAGE,
  pauseStartDate: typeof next?.pauseStartDate === 'string' && next.pauseStartDate.trim() ? next.pauseStartDate.trim() : null,
  pauseEndDate: typeof next?.pauseEndDate === 'string' && next.pauseEndDate.trim() ? next.pauseEndDate.trim() : null,
  seasonalTheme: normalizeSeasonalTheme(next?.seasonalTheme),
});

export const SystemStatusProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [status, setStatus] = useState<SystemCommerceStatus>(() => normalizeStatus());
  const [isLoaded, setIsLoaded] = useState(false);

  const refreshStatus = useCallback(async (): Promise<SystemCommerceStatus | null> => {
    try {
      const normalized = normalizeStatus(await systemService.getStatus());
      setStatus(normalized);
      setIsLoaded(true);
      return normalized;
    } catch {
      setIsLoaded(true);
      return null;
    }
  }, []);

  useEffect(() => {
    void refreshStatus();
    const handleFocus = () => {
      void refreshStatus();
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [refreshStatus]);

  useSafariResumeRefresh(() => {
    void refreshStatus();
  }, { minHiddenMs: 30_000, isEmpty: !isLoaded });

  const setSystemStatus = useCallback((next: SystemCommerceStatus) => {
    setStatus(normalizeStatus(next));
    setIsLoaded(true);
  }, []);

  return (
    <SystemStatusContext.Provider
      value={{
        commercePaused: status.commercePaused,
        message: status.message,
        pauseStartDate: status.pauseStartDate ?? null,
        pauseEndDate: status.pauseEndDate ?? null,
        seasonalTheme: status.seasonalTheme,
        isLoaded,
        refreshStatus,
        setSystemStatus,
      }}
    >
      {children}
    </SystemStatusContext.Provider>
  );
};

export function useSystemStatus(): SystemStatusContextValue {
  return useContext(SystemStatusContext);
}
