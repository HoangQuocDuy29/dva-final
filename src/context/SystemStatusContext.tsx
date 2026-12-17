import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { systemService } from '../services/api';
import type { SystemCommerceStatus } from '../types';

export const DEFAULT_COMMERCE_PAUSE_MESSAGE =
  'Hệ thống đặt sân, bảng giá & đăng ký trực tuyến đang tạm bảo trì trong thời gian hoàn thiện thủ tục. Vui lòng liên hệ Zalo 0768 299 329.';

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
  isLoaded: false,
  refreshStatus: async () => null,
  setSystemStatus: () => {},
});

const normalizeStatus = (next?: Partial<SystemCommerceStatus> | null): SystemCommerceStatus => ({
  commercePaused: Boolean(next?.commercePaused),
  message: typeof next?.message === 'string' && next.message.trim() ? next.message.trim() : DEFAULT_COMMERCE_PAUSE_MESSAGE,
  pauseStartDate: typeof next?.pauseStartDate === 'string' && next.pauseStartDate.trim() ? next.pauseStartDate.trim() : null,
  pauseEndDate: typeof next?.pauseEndDate === 'string' && next.pauseEndDate.trim() ? next.pauseEndDate.trim() : null,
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
