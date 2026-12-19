import { dbCircuitBreaker, prisma } from '../../config/prisma';
import { getOrSetCache, invalidateCache } from '../../utils/cache';
import { HttpError } from '../../utils/validation';

export const DEFAULT_COMMERCE_PAUSE_MESSAGE =
  'Hệ thống đặt sân, bảng giá & đăng ký trực tuyến đang tạm bảo trì trong thời gian hoàn thiện thủ tục. Vui lòng liên hệ Zalo 0768 299 329.';

export const COMMERCE_PAUSED_BLOCK_ERROR =
  'Hệ thống đang tạm dừng tiếp nhận đặt lịch và thanh toán trực tuyến để bảo trì & hoàn thiện thủ tục. Vui lòng liên hệ Zalo CLB để được hỗ trợ.';

export type SeasonalTheme = 'NONE' | 'WINTER_XMAS' | 'TET_LUNAR' | 'HALLOWEEN';

const VALID_SEASONAL_THEMES = new Set<SeasonalTheme>(['NONE', 'WINTER_XMAS', 'TET_LUNAR', 'HALLOWEEN']);

export function normalizeSeasonalTheme(raw?: string | null): SeasonalTheme {
  const clean = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  return VALID_SEASONAL_THEMES.has(clean as SeasonalTheme) ? (clean as SeasonalTheme) : 'NONE';
}

export interface SystemCommerceStatus {
  commercePaused: boolean;
  message: string;
  pauseStartDate: string | null;
  pauseEndDate: string | null;
  seasonalTheme: SeasonalTheme;
}

const SYSTEM_STATUS_CACHE_KEY = 'system:status';
const SYSTEM_STATUS_TTL_MS = 30_000;
const STATUS_SELECT = {
  commercePaused: true,
  commercePauseMessage: true,
  pauseStartDate: true,
  pauseEndDate: true,
  seasonalTheme: true,
} as const;

function normalizeMessage(raw?: string | null): string {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  return trimmed || DEFAULT_COMMERCE_PAUSE_MESSAGE;
}

const normalizeDate = (raw?: string | null): string | null =>
  typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim()) ? raw.trim() : null;

const DEFAULT_STATUS: SystemCommerceStatus = {
  commercePaused: false,
  message: DEFAULT_COMMERCE_PAUSE_MESSAGE,
  pauseStartDate: null,
  pauseEndDate: null,
  seasonalTheme: 'NONE',
};

export async function getSystemStatus(): Promise<SystemCommerceStatus> {
  if (dbCircuitBreaker.isOpen()) {
    return { ...DEFAULT_STATUS };
  }

  return getOrSetCache<SystemCommerceStatus>(SYSTEM_STATUS_CACHE_KEY, SYSTEM_STATUS_TTL_MS, async () => {
    try {
      const cfg = await prisma.appConfig.findUnique({ where: { id: 'default' }, select: STATUS_SELECT });
      return {
        commercePaused: Boolean(cfg?.commercePaused),
        message: normalizeMessage(cfg?.commercePauseMessage),
        pauseStartDate: normalizeDate(cfg?.pauseStartDate),
        pauseEndDate: normalizeDate(cfg?.pauseEndDate),
        seasonalTheme: normalizeSeasonalTheme(cfg?.seasonalTheme),
      };
    } catch (error) {
      console.error('[System] Failed to read AppConfig commerce status:', error);
      return { ...DEFAULT_STATUS };
    }
  });
}

export async function updateCommerceMode(
  input: {
    commercePaused?: boolean;
    message?: string | null;
    pauseStartDate?: string | null;
    pauseEndDate?: string | null;
    seasonalTheme?: SeasonalTheme;
  },
  actorEmail?: string
): Promise<SystemCommerceStatus> {
  const existing = await prisma.appConfig.findUnique({ where: { id: 'default' }, select: STATUS_SELECT });
  const nextPaused = typeof input.commercePaused === 'boolean' ? input.commercePaused : Boolean(existing?.commercePaused);
  const nextMessage = input.message !== undefined ? normalizeMessage(input.message) : normalizeMessage(existing?.commercePauseMessage);
  const nextStart = input.pauseStartDate !== undefined ? normalizeDate(input.pauseStartDate) : normalizeDate(existing?.pauseStartDate);
  const nextEnd = input.pauseEndDate !== undefined ? normalizeDate(input.pauseEndDate) : normalizeDate(existing?.pauseEndDate);
  const nextSeasonalTheme =
    input.seasonalTheme !== undefined
      ? normalizeSeasonalTheme(input.seasonalTheme)
      : normalizeSeasonalTheme(existing?.seasonalTheme);
  if (nextStart && nextEnd && nextEnd < nextStart) {
    throw new HttpError(400, 'Ngày kết thúc dự kiến phải lớn hơn hoặc bằng ngày bắt đầu.');
  }

  const saved = await prisma.appConfig.upsert({
    where: { id: 'default' },
    update: {
      commercePaused: nextPaused,
      commercePauseMessage: nextMessage,
      pauseStartDate: nextStart,
      pauseEndDate: nextEnd,
      seasonalTheme: nextSeasonalTheme,
    },
    create: {
      id: 'default',
      googleScriptUrl: '',
      commercePaused: nextPaused,
      commercePauseMessage: nextMessage,
      pauseStartDate: nextStart,
      pauseEndDate: nextEnd,
      seasonalTheme: nextSeasonalTheme,
    },
    select: STATUS_SELECT,
  });

  invalidateCache(['system']);
  console.info(
    `[System] Commerce/seasonal config updated by ${actorEmail || 'SUPERADMIN'}: commercePaused=${saved.commercePaused}, seasonalTheme=${saved.seasonalTheme}`
  );

  return {
    commercePaused: Boolean(saved.commercePaused),
    message: normalizeMessage(saved.commercePauseMessage),
    pauseStartDate: normalizeDate(saved.pauseStartDate),
    pauseEndDate: normalizeDate(saved.pauseEndDate),
    seasonalTheme: normalizeSeasonalTheme(saved.seasonalTheme),
  };
}
