import React from 'react';
import { Loader2, X } from 'lucide-react';
import type {
  MemberApplication,
  Player,
  PracticeAttendanceStatus,
  PracticeMemberWallet,
  PracticePaymentStatus,
  PracticePosition,
  PracticeSession,
  PracticeSessionStatus,
} from '../../../../types';
import { ALL_COUNTRIES, getCountryByCode, getFlagImageUrl } from '../../../../data/countries';
import { buildPracticeMemberKey, normalizePracticeName } from '../../../../shared/practiceKey';
import { PRACTICE_ATTENDANCE_LABEL, PRACTICE_PAYMENT_LABEL, PRACTICE_POSITION_SHORT, formatVnd } from './practiceExport';

export type PracticeSubTab = 'SESSIONS' | 'TEMPLATES' | 'STATS';
export type MemberStatsFilter = 'ALL' | 'UNPAID' | 'HAS_WALLET' | 'HIGH_CANCEL';

export interface AutocompleteCandidate {
  key: string; fullName: string; phone: string; position: PracticePosition; note: string;
  source: 'WALLET' | 'PRACTICE' | 'SQUAD' | 'TRYOUT'; walletBalance?: number;
}
export interface MemberStatRow {
  key: string; fullName: string; phone: string; primaryPosition: PracticePosition;
  totalRegistrations: number; attendedCount: number; cancelledCount: number; noShowCount: number;
  cancelRate: number; totalPaidAmount: number; unpaidAmount: number; unpaidSessionsCount: number;
  wallet: PracticeMemberWallet | null;
}

export const INP = 'w-full px-3.5 py-2.5 text-xs dva-glass-input';

export const SESSION_STATUS_BADGE: Record<PracticeSessionStatus, string> = {
  OPEN: 'bg-sky-500/15 text-sky-300 border-sky-400/35',
  CONFIRMED: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35',
  COMPLETED: 'bg-slate-500/20 text-slate-300 border-white/15',
  CANCELLED: 'bg-rose-500/15 text-rose-300 border-rose-400/35',
};
export const PAYMENT_BADGE: Record<PracticePaymentStatus, string> = {
  UNPAID: 'bg-amber-500/15 text-amber-300 border-amber-400/35',
  PAID_TRANSFER: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35',
  PAID_CASH: 'bg-teal-500/15 text-teal-300 border-teal-400/35',
  PAID_WALLET: 'bg-purple-500/20 text-purple-200 border-purple-400/40',
};
export const ATTENDANCE_BADGE: Record<PracticeAttendanceStatus, string> = {
  REGISTERED: 'bg-white/[0.06] text-slate-200 border-white/15',
  ATTENDED: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35',
  WAITLIST: 'bg-amber-500/15 text-amber-300 border-amber-400/35',
  CANCELLED: 'bg-slate-500/20 text-slate-400 border-white/10',
  NO_SHOW: 'bg-rose-500/15 text-rose-300 border-rose-400/35',
};

export const POSITION_OPTIONS = (Object.keys(PRACTICE_POSITION_SHORT) as PracticePosition[]).map((p) => ({ value: p, label: PRACTICE_POSITION_SHORT[p] }));
export const PAYMENT_OPTIONS: Array<{ value: PracticePaymentStatus; label: string; dotClass: string }> = [
  { value: 'UNPAID', label: PRACTICE_PAYMENT_LABEL.UNPAID, dotClass: 'bg-amber-400' },
  { value: 'PAID_TRANSFER', label: PRACTICE_PAYMENT_LABEL.PAID_TRANSFER, dotClass: 'bg-emerald-400' },
  { value: 'PAID_CASH', label: PRACTICE_PAYMENT_LABEL.PAID_CASH, dotClass: 'bg-teal-400' },
  { value: 'PAID_WALLET', label: PRACTICE_PAYMENT_LABEL.PAID_WALLET, dotClass: 'bg-purple-400' },
];
export const ATTENDANCE_OPTIONS: Array<{ value: PracticeAttendanceStatus; label: string; dotClass: string }> = [
  { value: 'REGISTERED', label: PRACTICE_ATTENDANCE_LABEL.REGISTERED, dotClass: 'bg-slate-300' },
  { value: 'ATTENDED', label: PRACTICE_ATTENDANCE_LABEL.ATTENDED, dotClass: 'bg-emerald-400' },
  { value: 'WAITLIST', label: PRACTICE_ATTENDANCE_LABEL.WAITLIST, dotClass: 'bg-amber-400' },
  { value: 'CANCELLED', label: PRACTICE_ATTENDANCE_LABEL.CANCELLED, dotClass: 'bg-slate-500' },
  { value: 'NO_SHOW', label: PRACTICE_ATTENDANCE_LABEL.NO_SHOW, dotClass: 'bg-rose-400' },
];

const PRIORITY_FLAGS = ['VN', 'TR', 'KZ', 'TM', 'KR', 'JP', 'US', 'RU', 'DE', 'FR', 'TH', 'PH', 'GB', 'AU', 'CN'];
const ORDERED_COUNTRIES = [...PRIORITY_FLAGS.map((c) => getCountryByCode(c)), ...ALL_COUNTRIES.filter((c) => !PRIORITY_FLAGS.includes(c.code))];
export const FLAG_SELECT_OPTIONS = [
  { value: '', label: '— Tự động' },
  ...ORDERED_COUNTRIES.map((c) => ({ value: c.code, label: `${c.code} · ${c.nameVi || c.name}`, iconUrl: getFlagImageUrl(c.code) })),
];
export const FLAG_COMPACT_OPTIONS = [
  { value: '', label: '—' },
  ...ORDERED_COUNTRIES.map((c) => ({ value: c.code, label: c.code, iconUrl: getFlagImageUrl(c.code) })),
];

const VALID_POSITIONS = new Set<string>(['OH', 'MB', 'OP', 'S', 'L', 'ALL_ROUND']);
export const toPracticePosition = (raw?: string | null): PracticePosition => {
  const up = String(raw || '').trim().toUpperCase();
  return VALID_POSITIONS.has(up) ? (up as PracticePosition) : 'ALL_ROUND';
};

export function formatDateTimeVi(iso?: string): string {
  if (!iso) return '';
  const dt = new Date(iso);
  return Number.isNaN(dt.getTime()) ? iso : dt.toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

type WalletFinder = (fullName?: string | null, phone?: string | null, walletId?: string | null) => PracticeMemberWallet | null;

export function buildAutocompletePool(
  wallets: PracticeMemberWallet[],
  sessions: PracticeSession[],
  players: Player[],
  apps: MemberApplication[],
  findWallet: WalletFinder
): AutocompleteCandidate[] {
  const map = new Map<string, AutocompleteCandidate>();
  const add = (c: AutocompleteCandidate) => {
    const key = normalizePracticeName(c.fullName);
    if (!key) return;
    const ex = map.get(key);
    if (!ex) { map.set(key, c); return; }
    if (!ex.phone && c.phone) ex.phone = c.phone;
    if (ex.position === 'ALL_ROUND' && c.position !== 'ALL_ROUND') ex.position = c.position;
    if (!ex.note && c.note) ex.note = c.note;
    if (c.walletBalance !== undefined) ex.walletBalance = c.walletBalance;
  };
  for (const w of wallets) add({ key: `w:${w.id}`, fullName: w.fullName, phone: w.phone || '', position: 'ALL_ROUND', note: '', source: 'WALLET', walletBalance: w.balance });
  for (const s of sessions) {
    for (const att of s.attendees || []) {
      add({ key: `att:${att.id}`, fullName: att.fullName, phone: att.phone || '', position: att.desiredPosition, note: att.note || '', source: 'PRACTICE', walletBalance: findWallet(att.fullName, att.phone, att.walletId)?.balance });
    }
  }
  for (const p of players) add({ key: `p:${p.id}`, fullName: p.fullName, phone: '', position: toPracticePosition(p.position), note: '', source: 'SQUAD', walletBalance: findWallet(p.fullName)?.balance });
  for (const a of apps) add({ key: `app:${a.id}`, fullName: a.fullName, phone: a.zalo || '', position: toPracticePosition(a.position), note: '', source: 'TRYOUT', walletBalance: findWallet(a.fullName, a.zalo)?.balance });
  return Array.from(map.values()).sort((a, b) => a.fullName.localeCompare(b.fullName, 'vi'));
}

export function computeMemberStats(
  sessions: PracticeSession[],
  wallets: PracticeMemberWallet[],
  findWallet: WalletFinder
): MemberStatRow[] {
  const map = new Map<string, Omit<MemberStatRow, 'primaryPosition' | 'cancelRate'> & { posCounts: Record<string, number> }>();
  const getOrCreate = (key: string, fullName: string, phone: string, wallet: PracticeMemberWallet | null) => {
    let acc = map.get(key);
    if (!acc) {
      acc = { key, fullName, phone, posCounts: {}, totalRegistrations: 0, attendedCount: 0, cancelledCount: 0, noShowCount: 0, totalPaidAmount: 0, unpaidAmount: 0, unpaidSessionsCount: 0, wallet };
      map.set(key, acc);
    } else {
      if (!acc.phone && phone) acc.phone = phone;
      if (!acc.wallet && wallet) acc.wallet = wallet;
    }
    return acc;
  };
  for (const w of wallets) getOrCreate(`w:${w.id}`, w.fullName, w.phone || '', w);
  for (const s of sessions) {
    if (s.status !== 'COMPLETED') continue;
    const fee = Number(s.feePerPerson) || 0;
    for (const att of s.attendees || []) {
      const w = findWallet(att.fullName, att.phone, att.walletId);
      const acc = getOrCreate(w ? `w:${w.id}` : buildPracticeMemberKey(att.fullName, att.phone), att.fullName, att.phone || '', w);
      acc.totalRegistrations += 1;
      acc.posCounts[att.desiredPosition] = (acc.posCounts[att.desiredPosition] || 0) + 1;
      if (att.attendanceStatus === 'ATTENDED') acc.attendedCount += 1;
      else if (att.attendanceStatus === 'CANCELLED') acc.cancelledCount += 1;
      else if (att.attendanceStatus === 'NO_SHOW') acc.noShowCount += 1;
      if (att.paymentStatus === 'PAID_WALLET') acc.totalPaidAmount += att.walletChargedAmount > 0 ? att.walletChargedAmount : fee;
      else if (att.paymentStatus === 'PAID_TRANSFER' || att.paymentStatus === 'PAID_CASH') acc.totalPaidAmount += fee;
      else if (att.attendanceStatus !== 'CANCELLED') { acc.unpaidAmount += fee; acc.unpaidSessionsCount += 1; }
    }
  }
  return Array.from(map.values())
    .map(({ posCounts, ...acc }) => ({
      ...acc,
      primaryPosition: (Object.entries(posCounts).sort((a, b) => b[1] - a[1])[0]?.[0] as PracticePosition) || 'ALL_ROUND',
      cancelRate: acc.totalRegistrations > 0 ? Math.round(((acc.cancelledCount + acc.noShowCount) / acc.totalRegistrations) * 100) : 0,
    }))
    .sort((a, b) => b.unpaidAmount - a.unpaidAmount || (b.wallet?.balance || 0) - (a.wallet?.balance || 0) || b.totalRegistrations - a.totalRegistrations);
}

// ============================================================================
// SHARED UI PRIMITIVES
// ============================================================================

export const ModalShell: React.FC<{
  open: boolean; ariaLabel: string; title: React.ReactNode; subtitle?: React.ReactNode;
  maxWidthClass?: string; onClose: () => void; children: React.ReactNode;
}> = ({ open, ariaLabel, title, subtitle, maxWidthClass = 'max-w-xl', onClose, children }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-black/75 overflow-y-auto" role="dialog" aria-modal="true" aria-label={ariaLabel}>
      <div className={`dva-glass-modal w-full ${maxWidthClass} my-auto max-h-[90dvh] overflow-y-auto p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4`}>
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3.5">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-white flex items-center gap-2">{title}</h3>
            {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Đóng cửa sổ" className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center text-slate-300 cursor-pointer shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

export const ModalFooter: React.FC<{
  onClose: () => void; submitLabel: string; saving?: boolean; disabled?: boolean; submitClassName?: string;
}> = ({ onClose, submitLabel, saving = false, disabled = false, submitClassName = 'bg-gradient-to-r from-rose-600 to-orange-500 hover:brightness-110 shadow-lg shadow-orange-950/50' }) => (
  <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/10">
    <button type="button" onClick={onClose} className="px-4 min-h-[38px] rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-slate-200 cursor-pointer">Hủy</button>
    <button type="submit" disabled={saving || disabled} className={`px-5 min-h-[38px] rounded-full text-xs font-bold text-white flex items-center gap-2 cursor-pointer disabled:opacity-55 ${submitClassName}`}>
      {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />} {submitLabel}
    </button>
  </div>
);

export const Field: React.FC<{ label: string; labelClassName?: string; className?: string; children: React.ReactNode }> = ({ label, labelClassName = 'text-slate-300', className, children }) => (
  <div className={className}>
    <label className={`block text-[11px] font-semibold mb-1 ${labelClassName}`}>{label}</label>
    {children}
  </div>
);

export const LowWalletBadge: React.FC<{ balance: number; sessionFee: number }> = ({ balance, sessionFee }) => {
  const fee = Math.max(1, Number(sessionFee) || 70000);
  const cls = balance < fee
    ? 'bg-rose-500/20 text-rose-300 border-rose-400/35'
    : balance <= fee
      ? 'bg-amber-500/20 text-amber-200 border-amber-400/40'
      : 'bg-purple-500/15 text-purple-200 border-purple-400/30';
  const label = balance < fee ? `Hết ví (${formatVnd(balance)})` : balance <= fee ? `Còn 1 buổi (${formatVnd(balance)})` : `Ví: ${formatVnd(balance)}`;
  return <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${cls}`}>{label}</span>;
};

export const FlagChip: React.FC<{ code: string; compact?: boolean }> = ({ code, compact = false }) => {
  if (!code) return null;
  const flagUrl = getFlagImageUrl(code);
  return (
    <span className={`inline-flex items-center gap-1 rounded-full bg-white/[0.06] border border-white/10 font-bold text-slate-200 ${compact ? 'px-1.5 py-0.5 text-[10px]' : 'gap-1.5 px-2 py-0.5 text-[11px]'}`} title={getCountryByCode(code).name}>
      {flagUrl && <img src={flagUrl} alt={code} loading="lazy" className={compact ? 'w-4 h-2.5 rounded-[2px] object-cover' : 'w-4 h-3 rounded-[2px] object-cover border border-white/20'} />}
      <span>{code}</span>
    </span>
  );
};

export const ZaloIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
    <path d="M12 2C6.48 2 2 6.03 2 11c0 2.77 1.4 5.25 3.6 6.9L4.6 22l4.4-1.75c.96.26 1.97.4 3 .4 5.52 0 10-4.03 10-9.65S17.52 2 12 2z" fill="#FFFFFF" />
    <path d="M8.4 7.7h7.3v1.75l-4.55 4.95h4.7v1.85H8.15v-1.75l4.6-4.95H8.4V7.7z" fill="#0068FF" />
  </svg>
);
