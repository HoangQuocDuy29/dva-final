/**
 * Shared deterministic normalization for Practice member matching (wallets & stats).
 * Used identically on both Express backend and React frontend.
 */

export function normalizePracticePhone(phone?: string | null): string {
  if (!phone) return '';
  const digits = String(phone).replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('84') && digits.length >= 10 && digits.length <= 12) {
    return `0${digits.slice(2)}`;
  }
  return digits;
}

export function normalizePracticeName(fullName?: string | null): string {
  if (!fullName) return '';
  return String(fullName)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Produces a canonical memberKey for PracticeMemberWallet uniqueness and matching:
 * - "phone:<digits>" when phone has >= 8 digits
 * - otherwise "name:<normalized-accent-free-lowercase-name>"
 */
export function buildPracticeMemberKey(fullName?: string | null, phone?: string | null): string {
  const normPhone = normalizePracticePhone(phone);
  if (normPhone.length >= 8) {
    return `phone:${normPhone}`;
  }
  const normName = normalizePracticeName(fullName);
  return `name:${normName}`;
}

export function buildPracticeNameKey(fullName?: string | null): string {
  return `name:${normalizePracticeName(fullName)}`;
}

export const DEFAULT_COURT_HOURLY_RATE = 400000;

/** Computes estimated court rental cost from a timeSlot like "17:30 - 19:00" at 400,000 VND/hour (fallback 600,000). */
export function estimatePracticeCourtCost(timeSlot?: string | null, hourlyRate = DEFAULT_COURT_HOURLY_RATE): number {
  const m = String(timeSlot || '').match(/(\d{1,2}):(\d{2})\s*[-–—]\s*(\d{1,2}):(\d{2})/);
  if (!m) return 600000;
  const startMins = Number(m[1]) * 60 + Number(m[2]);
  const endMins = Number(m[3]) * 60 + Number(m[4]);
  const diffHours = (endMins - startMins) / 60;
  if (!Number.isFinite(diffHours) || diffHours <= 0 || diffHours > 12) return 600000;
  return Math.round(diffHours * hourlyRate);
}
