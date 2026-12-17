import { dbCircuitBreaker, prisma } from '../../config/prisma';
import { getOrSetCache, invalidateCache } from '../../utils/cache';
import { HttpError } from '../../utils/validation';

export const DEFAULT_COMMERCE_PAUSE_MESSAGE =
  'Hệ thống đặt sân, bảng giá & đăng ký trực tuyến đang tạm bảo trì trong thời gian hoàn thiện thủ tục. Vui lòng liên hệ Zalo 0768 299 329.';

export const COMMERCE_PAUSED_BLOCK_ERROR =
  'Hệ thống đang tạm dừng tiếp nhận đặt lịch và thanh toán trực tuyến để bảo trì & hoàn thiện thủ tục. Vui lòng liên hệ Zalo CLB để được hỗ trợ.';

export interface SystemCommerceStatus {
  commercePaused: boolean;
  message: string;
  pauseStartDate: string | null;
  pauseEndDate: string | null;
}

const SYSTEM_STATUS_CACHE_KEY = 'system:status';
const SYSTEM_STATUS_TTL_MS = 30_000;
const STATUS_SELECT = { commercePaused: true, commercePauseMessage: true, pauseStartDate: true, pauseEndDate: true } as const;

function normalizeMessage(raw?: string | null): string {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  return trimmed || DEFAULT_COMMERCE_PAUSE_MESSAGE;
}

const normalizeDate = (raw?: string | null): string | null =>
  typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim()) ? raw.trim() : null;

export async function getSystemStatus(): Promise<SystemCommerceStatus> {
  if (dbCircuitBreaker.isOpen()) {
    return { commercePaused: false, message: DEFAULT_COMMERCE_PAUSE_MESSAGE, pauseStartDate: null, pauseEndDate: null };
  }

  return getOrSetCache<SystemCommerceStatus>(SYSTEM_STATUS_CACHE_KEY, SYSTEM_STATUS_TTL_MS, async () => {
    try {
      const cfg = await prisma.appConfig.findUnique({ where: { id: 'default' }, select: STATUS_SELECT });
      return {
        commercePaused: Boolean(cfg?.commercePaused),
        message: normalizeMessage(cfg?.commercePauseMessage),
        pauseStartDate: normalizeDate(cfg?.pauseStartDate),
        pauseEndDate: normalizeDate(cfg?.pauseEndDate),
      };
    } catch (error) {
      console.error('[System] Failed to read AppConfig commerce status:', error);
      return { commercePaused: false, message: DEFAULT_COMMERCE_PAUSE_MESSAGE, pauseStartDate: null, pauseEndDate: null };
    }
  });
}

export async function updateCommerceMode(
  input: { commercePaused?: boolean; message?: string | null; pauseStartDate?: string | null; pauseEndDate?: string | null },
  actorEmail?: string
): Promise<SystemCommerceStatus> {
  const existing = await prisma.appConfig.findUnique({ where: { id: 'default' }, select: STATUS_SELECT });
  const nextPaused = typeof input.commercePaused === 'boolean' ? input.commercePaused : Boolean(existing?.commercePaused);
  const nextMessage = input.message !== undefined ? normalizeMessage(input.message) : normalizeMessage(existing?.commercePauseMessage);
  const nextStart = input.pauseStartDate !== undefined ? normalizeDate(input.pauseStartDate) : normalizeDate(existing?.pauseStartDate);
  const nextEnd = input.pauseEndDate !== undefined ? normalizeDate(input.pauseEndDate) : normalizeDate(existing?.pauseEndDate);
  if (nextStart && nextEnd && nextEnd < nextStart) {
    throw new HttpError(400, 'Ngày kết thúc dự kiến phải lớn hơn hoặc bằng ngày bắt đầu.');
  }

  const saved = await prisma.appConfig.upsert({
    where: { id: 'default' },
    update: { commercePaused: nextPaused, commercePauseMessage: nextMessage, pauseStartDate: nextStart, pauseEndDate: nextEnd },
    create: { id: 'default', googleScriptUrl: '', commercePaused: nextPaused, commercePauseMessage: nextMessage, pauseStartDate: nextStart, pauseEndDate: nextEnd },
    select: STATUS_SELECT,
  });

  invalidateCache(['system']);
  console.info(`[System] Commerce mode updated by ${actorEmail || 'SUPERADMIN'}: commercePaused=${saved.commercePaused}`);

  return {
    commercePaused: Boolean(saved.commercePaused),
    message: normalizeMessage(saved.commercePauseMessage),
    pauseStartDate: normalizeDate(saved.pauseStartDate),
    pauseEndDate: normalizeDate(saved.pauseEndDate),
  };
}
