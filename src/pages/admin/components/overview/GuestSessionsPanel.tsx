import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  Mail,
  MailPlus,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  Sparkles,
  Ticket,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  getGuestCreditBalance,
  GuestSessionPaymentStatus,
  GuestSessionRecord,
  isGuestRevenueSession,
  isSameGuestIdentity,
  PaymentStatus,
} from '../../../../types';
import { adminService } from '../../../../services/api';
import { Pagination } from '../../../../components/common/Pagination';
import { ReceiptModal, mapGuestSessionToReceipt } from '../../../../components/common/ReceiptModal';
import { useAdminDashboard } from '../../context/AdminDashboardContext';
import { useAdminMetrics } from '../../hooks/useAdminMetrics';

const GUEST_PAGE_SIZE = 8;
type StatusFilter = 'ALL' | GuestSessionPaymentStatus;

const CREDIT_REASON_PRESETS = [
  'Bận đột xuất, bảo lưu đi bù buổi sau',
  'Xin hoãn lịch, bảo lưu sang tuần tới',
];

/** Accent-insensitive Vietnamese normalizer (đ → d, strip diacritics, lowercase). */
const normVi = (s?: string) =>
  (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .trim();

interface GuestSessionsPanelProps {
  panelRef?: React.RefObject<HTMLDivElement | null>;
}

export const GuestSessionsPanel: React.FC<GuestSessionsPanelProps> = ({ panelRef }) => {
  const {
    isSuperAdmin,
    openGuestModal,
    openGuestModalFromSession,
    notify,
    data: { guestSessions },
    setData: { setGuestSessions },
  } = useAdminDashboard();
  const { guestSessionRevenue, paidGuestSessionsCount, pendingGuestSessionsCount } =
    useAdminMetrics();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [receiptSession, setReceiptSession] = useState<GuestSessionRecord | null>(null);

  // Compact credit modal state (SUPERADMIN only)
  const [creditTarget, setCreditTarget] = useState<GuestSessionRecord | null>(null);
  const [creditNoteInput, setCreditNoteInput] = useState('');
  const [creditSubmitting, setCreditSubmitting] = useState(false);

  const counts = useMemo(() => {
    let pending = 0;
    let paid = 0;
    let credited = 0;
    let usedCredit = 0;
    let cancelled = 0;
    let pendingAmount = 0;
    let creditedAmount = 0;

    for (const g of guestSessions) {
      if (g.paymentStatus === 'PAID') {
        paid += 1;
      } else if (g.paymentStatus === 'CREDITED') {
        credited += 1;
        creditedAmount += getGuestCreditBalance(g);
      } else if (g.paymentStatus === 'USED_CREDIT') {
        usedCredit += 1;
      } else if (g.paymentStatus === 'CANCELLED') {
        cancelled += 1;
      } else {
        pending += 1;
        pendingAmount += Number(g.amount) || 0;
      }
    }

    return {
      ALL: guestSessions.length,
      PENDING: pending,
      PAID: paid,
      CREDITED: credited,
      USED_CREDIT: usedCredit,
      CANCELLED: cancelled,
      pendingAmount,
      creditedAmount,
    };
  }, [guestSessions]);

  // Active CREDITED pool sorted oldest-first (FIFO) for auto-matching against PENDING sessions
  const activeCreditedSessions = useMemo(() => {
    return guestSessions
      .filter((g) => g.paymentStatus === 'CREDITED' && getGuestCreditBalance(g) > 0)
      .sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
  }, [guestSessions]);

  const matchedCreditByPendingId = useMemo(() => {
    const map = new Map<string, GuestSessionRecord>();
    if (activeCreditedSessions.length === 0) return map;
    for (const g of guestSessions) {
      if (g.paymentStatus !== 'PENDING' || (Number(g.amount) || 0) <= 0) continue;
      const match = activeCreditedSessions.find(
        (c) => c.id !== g.id && isSameGuestIdentity(g, c)
      );
      if (match) map.set(g.id, match);
    }
    return map;
  }, [guestSessions, activeCreditedSessions]);

  const filteredSessions = useMemo(() => {
    const byStatus =
      statusFilter === 'ALL'
        ? guestSessions
        : guestSessions.filter((g) => g.paymentStatus === statusFilter);
    const tokens = normVi(searchQuery).split(/\s+/).filter(Boolean);
    if (tokens.length === 0) return byStatus;
    return byStatus.filter((g) => {
      const haystack = normVi(
        [
          g.guestName,
          g.guestEmail,
          g.phone,
          (g.phone || '').replace(/\D/g, ''),
          g.transferContent,
          g.position,
          g.creditNote,
        ].join(' ')
      );
      return tokens.every((t) => haystack.includes(t));
    });
  }, [guestSessions, statusFilter, searchQuery]);

  const hasSearch = searchQuery.trim().length > 0;
  const clearSearch = () => {
    setSearchQuery('');
    setCurrentPage(1);
  };

  const safePage = Math.min(
    Math.max(1, currentPage),
    Math.max(1, Math.ceil(filteredSessions.length / GUEST_PAGE_SIZE))
  );
  const paginatedSessions = filteredSessions.slice(
    (safePage - 1) * GUEST_PAGE_SIZE,
    safePage * GUEST_PAGE_SIZE
  );

  const handleUpdateStatus = async (session: GuestSessionRecord, nextStatus: PaymentStatus) => {
    setBusyId(session.id);
    try {
      const updated = await adminService.updateGuestSessionStatus(session.id, nextStatus);
      setGuestSessions((prev) =>
        prev.map((item) => (item.id === session.id ? { ...item, ...updated } : item))
      );
      notify(
        nextStatus === 'PAID'
          ? `Confirmed ${session.guestName} (${session.amount.toLocaleString('vi-VN')} đ) as PAID.`
          : `Updated ${session.guestName} status to ${nextStatus}.`,
        3000
      );
    } catch (err: any) {
      alert(err?.message || 'Failed to update guest session status');
    } finally {
      setBusyId(null);
    }
  };

  const openCreditModal = (session: GuestSessionRecord) => {
    if (!isSuperAdmin) return;
    setCreditTarget(session);
    setCreditNoteInput('');
  };

  const closeCreditModal = () => {
    if (creditSubmitting) return;
    setCreditTarget(null);
    setCreditNoteInput('');
  };

  const handleConfirmCredit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin || !creditTarget) return;
    setCreditSubmitting(true);
    setBusyId(creditTarget.id);
    try {
      const updated = await adminService.creditGuestSession(
        creditTarget.id,
        creditNoteInput.trim() || undefined
      );
      setGuestSessions((prev) =>
        prev.map((item) => (item.id === creditTarget.id ? { ...item, ...updated } : item))
      );
      notify(
        `Đã chuyển bảo lưu ${creditTarget.amount.toLocaleString('vi-VN')}đ cho ${creditTarget.guestName}.`,
        3500
      );
      setCreditTarget(null);
      setCreditNoteInput('');
    } catch (err: any) {
      alert(err?.message || 'Không thể chuyển trạng thái bảo lưu');
    } finally {
      setCreditSubmitting(false);
      setBusyId(null);
    }
  };

  const handleApplyCredit = async (
    targetSession: GuestSessionRecord,
    sourceSession: GuestSessionRecord
  ) => {
    if (!isSuperAdmin) return;
    setBusyId(targetSession.id);
    try {
      const res = await adminService.applyGuestSessionCredit(targetSession.id, sourceSession.id);
      setGuestSessions((prev) =>
        prev.map((item) => {
          if (item.id === res.sourceSession.id) return { ...item, ...res.sourceSession };
          if (item.id === res.targetSession.id) return { ...item, ...res.targetSession };
          return item;
        })
      );

      if (res.outcome === 'FULL_EXACT') {
        notify(
          `Đã cấn trừ ${res.appliedAmount.toLocaleString('vi-VN')}đ bảo lưu cho ${targetSession.guestName} → Chuyển PAID (không cộng trùng doanh thu).`,
          4000
        );
      } else if (res.outcome === 'PARTIAL_TOPUP') {
        notify(
          `Đã cấn trừ ${res.appliedAmount.toLocaleString('vi-VN')}đ bảo lưu cho ${targetSession.guestName}. Còn thu thêm ${res.remainingFee.toLocaleString('vi-VN')}đ trước khi Mark Paid.`,
          4500
        );
      } else {
        notify(
          `Đã cấn trừ ${res.appliedAmount.toLocaleString('vi-VN')}đ → Chuyển PAID cho ${targetSession.guestName}. Còn bảo lưu ${res.remainingCredit.toLocaleString('vi-VN')}đ cho lần sau.`,
          4500
        );
      }
    } catch (err: any) {
      alert(err?.message || 'Không thể áp dụng cấn trừ bảo lưu');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (session: GuestSessionRecord) => {
    const impactsRevenue = isGuestRevenueSession(session);
    const warnPaid = impactsRevenue
      ? `\n\n⚠️ Note: This session is ${session.paymentStatus} (${session.amount.toLocaleString('vi-VN')} đ). Deleting it will deduct ${session.amount.toLocaleString('vi-VN')} đ from Guest Sessions revenue.`
      : '';
    if (
      !window.confirm(
        `Delete guest session record for ${session.guestName} (${session.sessionDate})?${warnPaid}`
      )
    ) {
      return;
    }

    setBusyId(session.id);
    try {
      await adminService.deleteGuestSession(session.id);
      setGuestSessions((prev) => prev.filter((item) => item.id !== session.id));
      notify(`Deleted guest session record for ${session.guestName}.`, 3000);
    } catch (err: any) {
      alert(err?.message || 'Failed to delete guest session');
    } finally {
      setBusyId(null);
    }
  };

  const filterTabs = useMemo(() => {
    const tabs: { id: StatusFilter; label: string; count: number; accent?: 'purple' }[] = [
      { id: 'ALL', label: 'Tất cả', count: counts.ALL },
      { id: 'PENDING', label: 'Pending', count: counts.PENDING },
      { id: 'PAID', label: 'Paid', count: counts.PAID },
      { id: 'CREDITED', label: 'Đang bảo lưu (Credited)', count: counts.CREDITED, accent: 'purple' },
    ];
    if (counts.USED_CREDIT > 0 || statusFilter === 'USED_CREDIT') {
      tabs.push({ id: 'USED_CREDIT', label: 'Đã dùng BL', count: counts.USED_CREDIT });
    }
    if (counts.CANCELLED > 0 || statusFilter === 'CANCELLED') {
      tabs.push({ id: 'CANCELLED', label: 'Cancelled', count: counts.CANCELLED });
    }
    return tabs;
  }, [counts, statusFilter]);

  return (
    <section
      id="guest-sessions-panel"
      ref={panelRef}
      className="dva-glass-panel rounded-3xl p-4 sm:p-6 pb-24 md:pb-6 space-y-4 scroll-mt-20"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="font-bold text-sm text-white flex items-center gap-2">
              <Ticket className="w-4 h-4 text-[#A855F7]" />
              Guest Sessions &amp; Drop-in Pass
            </h3>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#A855F7]/15 text-[#C084FC] border border-[#A855F7]/30 tabular-nums">
              Verified: {guestSessionRevenue.toLocaleString('vi-VN')} đ ({paidGuestSessionsCount} paid)
            </span>
            {counts.CREDITED > 0 && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-purple-500/20 text-purple-200 border border-purple-400/40 tabular-nums">
                Bảo lưu: {counts.creditedAmount.toLocaleString('vi-VN')} đ ({counts.CREDITED})
              </span>
            )}
            {pendingGuestSessionsCount > 0 && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/15 text-amber-300 border border-amber-500/35 tabular-nums">
                Pending: {counts.pendingAmount.toLocaleString('vi-VN')} đ ({pendingGuestSessionsCount})
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-400">
            Persistent drop-in scrimmage passes issued via Guest Session Email. Auto-reconciles on MB Bank webhook, 1-click Mark Paid, or Credit Offset.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => openGuestModal()}
              className="h-9 px-4 rounded-full text-xs font-bold bg-gradient-to-r from-purple-600 to-indigo-600 hover:brightness-110 text-white inline-flex items-center gap-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_8px_20px_rgba(168,85,247,0.3)] cursor-pointer transition-colors duration-150"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Guest Email</span>
            </button>
          )}
        </div>
      </div>

      {/* Search Bar & Quick Status Filter Pills (Single-Layer, No Per-Pill Backdrop-Blur) */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 flex-1 min-w-0">
          <div className="relative w-full sm:max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') clearSearch();
              }}
              placeholder="Tìm theo tên khách, email, SĐT hoặc mã VietQR..."
              aria-label="Tìm kiếm guest sessions"
              className="dva-glass-input w-full h-10 pl-10 pr-9 text-sm [&::-webkit-search-cancel-button]:appearance-none"
            />
            {hasSearch && (
              <button
                type="button"
                onClick={clearSearch}
                title="Xóa từ khóa"
                aria-label="Xóa từ khóa"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-slate-400 hover:text-white flex items-center justify-center cursor-pointer transition-colors duration-150"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          {hasSearch && (
            <p className="text-[11px] text-slate-400 tabular-nums shrink-0">
              Tìm thấy <strong className="text-white">{filteredSessions.length}</strong> kết quả
            </p>
          )}
        </div>

        <div className="flex flex-nowrap overflow-x-auto no-scrollbar items-center gap-2 pb-1 lg:pb-0 lg:p-1 lg:rounded-full lg:bg-white/[0.04] lg:border lg:border-white/10 lg:gap-1 max-w-full">
          {filterTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setStatusFilter(tab.id);
                setCurrentPage(1);
              }}
              className={`shrink-0 whitespace-nowrap h-8 lg:h-7 px-3.5 lg:px-3 rounded-full text-[11px] font-semibold transition-colors duration-150 cursor-pointer border ${
                statusFilter === tab.id
                  ? tab.accent === 'purple'
                    ? 'bg-purple-500/30 border-purple-400/60 text-purple-100'
                    : 'bg-purple-500/25 border-purple-400/50 text-purple-200'
                  : 'bg-white/[0.04] border-white/10 lg:bg-transparent lg:border-transparent text-slate-400 hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              {tab.label} ({tab.count})
            </button>
          ))}
        </div>
      </div>

      {/* Mobile Vertical Cards (< md) */}
      <div className="md:hidden space-y-2.5">
        {paginatedSessions.length === 0 ? (
          <div className="py-8 px-4 rounded-2xl bg-white/[0.02] border border-white/10 text-center text-xs text-slate-500">
            {hasSearch ? (
              <div className="flex flex-col items-center gap-3">
                <span>
                  Không tìm thấy khách nào khớp với <strong className="text-slate-300">“{searchQuery.trim()}”</strong>.
                </span>
                <button
                  type="button"
                  onClick={clearSearch}
                  className="h-8 px-4 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/12 text-slate-200 text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Xóa tìm kiếm
                </button>
              </div>
            ) : (
              <>
                No guest sessions found. Tap <strong className="text-purple-300">+ New Guest Email</strong> to issue a drop-in pass.
              </>
            )}
          </div>
        ) : (
          paginatedSessions.map((g) => {
            const isBusy = busyId === g.id;
            const matchedCredit = g.paymentStatus === 'PENDING' ? matchedCreditByPendingId.get(g.id) : undefined;
            const matchedCreditBalance = matchedCredit ? getGuestCreditBalance(matchedCredit) : 0;
            const creditBalance = getGuestCreditBalance(g);

            return (
              <div key={g.id} className="rounded-2xl bg-white/[0.03] border border-white/10 p-3.5 space-y-2.5 text-xs">
                {/* Hàng 1: Tên khách + badge trạng thái + mức phí */}
                <div className="flex items-start justify-between gap-2">
                  <span className="font-bold text-white text-sm leading-snug truncate">{g.guestName}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="font-mono font-bold text-white tabular-nums">
                      {g.amount.toLocaleString('vi-VN')} đ
                    </span>
                    {g.paymentStatus === 'CREDITED' ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold border bg-purple-500/20 text-purple-200 border-purple-400/45 whitespace-nowrap">
                        CREDITED • {creditBalance.toLocaleString('vi-VN')}đ
                      </span>
                    ) : g.paymentStatus === 'USED_CREDIT' ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold border bg-slate-500/15 text-slate-300 border-slate-400/30 whitespace-nowrap">
                        Đã dùng BL
                      </span>
                    ) : g.paymentStatus === 'PAID' ? (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold border bg-emerald-500/15 text-emerald-300 border-emerald-500/35">
                        PAID
                      </span>
                    ) : g.paymentStatus === 'CANCELLED' ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold border bg-white/[0.05] text-slate-400 border-white/10">
                        CANCELLED
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold border bg-amber-500/15 text-amber-300 border-amber-500/35">
                        PENDING
                      </span>
                    )}
                  </div>
                </div>

                {/* Hàng 2: Email & SĐT */}
                <div className="text-[11px] text-slate-400 flex items-center gap-1.5 min-w-0">
                  <Mail className="w-3 h-3 text-slate-500 shrink-0" />
                  <span className="truncate">{g.guestEmail}</span>
                  {g.phone && <span className="font-mono text-slate-400 tabular-nums shrink-0">· {g.phone}</span>}
                </div>

                {matchedCredit && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-purple-500/15 to-teal-500/15 border border-purple-400/35 text-[11px] text-purple-100">
                    <span>
                      💡 Bảo lưu <strong className="font-mono text-teal-300">{matchedCreditBalance.toLocaleString('vi-VN')}đ</strong> ({matchedCredit.sessionDate})
                    </span>
                    {isSuperAdmin && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleApplyCredit(g, matchedCredit)}
                        className="h-6 px-2.5 rounded-full bg-teal-500/25 hover:bg-teal-500/35 border border-teal-400/50 text-teal-200 font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        {isBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                        <span>Áp dụng</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Hàng 3: Khung ngày giờ + vị trí/level + nút thao tác */}
                <div className="bg-white/[0.03] border border-white/[0.07] rounded-lg px-2.5 py-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <div className="font-mono font-semibold text-white tabular-nums text-[11.5px]">
                      {g.sessionDate} · <span className="text-[#C084FC]">{g.sessionTime}</span>
                    </div>
                    <div className="text-[10.5px] text-slate-400">
                      {g.position} ({g.positionPrivilege}) · {g.level}
                    </div>
                  </div>

                  {isSuperAdmin && (
                    <div className="flex items-center gap-1.5 ml-auto shrink-0">
                      {g.paymentStatus === 'PENDING' && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleUpdateStatus(g, 'PAID')}
                            className="h-7 px-2.5 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 font-bold text-[10.5px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Paid</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleUpdateStatus(g, 'CANCELLED')}
                            className="h-7 px-2.5 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/12 text-slate-300 text-[10.5px] font-semibold cursor-pointer disabled:opacity-50"
                          >
                            Cancel
                          </button>
                        </>
                      )}
                      {g.paymentStatus === 'PAID' && g.amount > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={() => setReceiptSession(g)}
                            title="Xem & in biên nhận thanh toán"
                            className="h-7 px-2.5 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-300 font-bold text-[10.5px] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Receipt className="w-3 h-3" />
                            <span>Receipt</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => openCreditModal(g)}
                            className="h-7 px-2.5 rounded-full bg-purple-500/15 hover:bg-purple-500/25 border border-purple-400/40 text-purple-200 font-bold text-[10.5px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Bảo lưu</span>
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => openGuestModalFromSession(g)}
                        title="Tạo mail buổi mới cho khách này"
                        className="w-7 h-7 rounded-full bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/35 text-violet-300 flex items-center justify-center cursor-pointer disabled:opacity-50"
                      >
                        <MailPlus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDelete(g)}
                        title="Xóa bản ghi"
                        className="w-7 h-7 rounded-full bg-white/[0.05] hover:bg-rose-500/15 border border-white/12 text-slate-300 hover:text-rose-300 flex items-center justify-center cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Table (>= md) */}
      <div className="hidden md:block overflow-x-auto no-scrollbar">
        <table className="w-full min-w-[820px] text-xs text-left border-collapse">
          <thead>
            <tr className="bg-white/[0.04] text-slate-300 font-bold border-b border-white/10">
              <th className="py-3 px-3 rounded-tl-xl">Guest &amp; Contact</th>
              <th className="py-3 px-3">Session Schedule</th>
              <th className="py-3 px-3">VietQR Memo</th>
              <th className="py-3 px-3 text-right">Fee</th>
              <th className="py-3 px-3">Status</th>
              <th className="py-3 px-3 text-right rounded-tr-xl">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.07] text-slate-300">
            {paginatedSessions.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-500">
                  {hasSearch ? (
                    <div className="flex flex-col items-center gap-3">
                      <span>
                        Không tìm thấy khách nào khớp với{' '}
                        <strong className="text-slate-300">“{searchQuery.trim()}”</strong>.
                      </span>
                      <button
                        type="button"
                        onClick={clearSearch}
                        className="h-8 px-4 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/12 text-slate-200 text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors duration-150"
                      >
                        <X className="w-3.5 h-3.5" />
                        Xóa tìm kiếm
                      </button>
                    </div>
                  ) : (
                    <>
                      No guest sessions found for the selected filter. Click{' '}
                      <strong className="text-purple-300">+ New Guest Email</strong> to issue a drop-in pass.
                    </>
                  )}
                </td>
              </tr>
            ) : (
              paginatedSessions.map((g) => {
                const isBusy = busyId === g.id;
                const matchedCredit =
                  g.paymentStatus === 'PENDING' ? matchedCreditByPendingId.get(g.id) : undefined;
                const matchedCreditBalance = matchedCredit
                  ? getGuestCreditBalance(matchedCredit)
                  : 0;
                const creditBalance = getGuestCreditBalance(g);

                const applyPreviewTooltip = matchedCredit
                  ? matchedCreditBalance === g.amount
                    ? `Cấn trừ ${matchedCreditBalance.toLocaleString('vi-VN')}đ → Tự động chuyển PAID`
                    : matchedCreditBalance < g.amount
                      ? `Cấn trừ ${matchedCreditBalance.toLocaleString('vi-VN')}đ → Còn thu thêm ${(g.amount - matchedCreditBalance).toLocaleString('vi-VN')}đ`
                      : `Cấn trừ ${g.amount.toLocaleString('vi-VN')}đ → Chuyển PAID, còn dư bảo lưu ${(matchedCreditBalance - g.amount).toLocaleString('vi-VN')}đ`
                  : '';

                return (
                  <tr key={g.id} className="hover:bg-white/[0.035] transition-colors duration-150">
                    <td className="py-3 px-3 align-top">
                      <div className="font-bold text-white">{g.guestName}</div>
                      <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                        <Mail className="w-3 h-3 text-slate-500 shrink-0" />
                        <span className="truncate max-w-[200px]">{g.guestEmail}</span>
                        {g.phone && <span className="font-mono text-slate-500 tabular-nums">· {g.phone}</span>}
                      </div>

                      {matchedCredit && (
                        <div className="mt-1.5 inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-xl bg-gradient-to-r from-purple-500/15 to-teal-500/15 border border-purple-400/35 text-[11px] text-purple-100">
                          <span className="leading-snug">
                            💡 Đang có bảo lưu{' '}
                            <strong className="font-mono text-teal-300 tabular-nums">
                              {matchedCreditBalance.toLocaleString('vi-VN')}đ
                            </strong>{' '}
                            <span className="text-slate-300">(từ buổi {matchedCredit.sessionDate})</span>
                          </span>
                          {isSuperAdmin && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleApplyCredit(g, matchedCredit)}
                              title={applyPreviewTooltip}
                              className="h-6 px-2.5 rounded-full bg-teal-500/25 hover:bg-teal-500/35 border border-teal-400/50 text-teal-200 font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 transition-colors duration-150"
                            >
                              {isBusy ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Sparkles className="w-3 h-3" />
                              )}
                              <span>Áp dụng cấn trừ</span>
                            </button>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-3 align-top">
                      <div className="font-mono font-semibold text-white tabular-nums">
                        {g.sessionDate} · <span className="text-[#C084FC]">{g.sessionTime}</span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {g.position} ({g.positionPrivilege}) · {g.level}
                      </div>
                    </td>

                    <td className="py-3 px-3 align-top">
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-white/[0.04] border border-white/10 font-mono text-[11px] text-amber-300">
                        {g.transferContent}
                      </span>
                    </td>

                    <td className="py-3 px-3 text-right font-mono font-bold text-white tabular-nums align-top">
                      {g.amount.toLocaleString('vi-VN')} đ
                    </td>

                    <td className="py-3 px-3 align-top">
                      <div className="flex flex-col items-start gap-1">
                        {g.paymentStatus === 'CREDITED' ? (
                          <span
                            title={g.creditNote || 'Đang bảo lưu phí sang buổi sau'}
                            className="px-2.5 py-0.5 rounded-full text-[10px] font-bold border inline-flex items-center gap-1 bg-purple-500/20 text-purple-200 border-purple-400/45 tabular-nums whitespace-nowrap"
                          >
                            Bảo lưu • {creditBalance.toLocaleString('vi-VN')}đ
                          </span>
                        ) : g.paymentStatus === 'USED_CREDIT' ? (
                          <span
                            title={g.creditNote || 'Đã sử dụng khoản bảo lưu'}
                            className="px-2.5 py-0.5 rounded-full text-[10px] font-bold border inline-flex items-center bg-slate-500/15 text-slate-300 border-slate-400/30 whitespace-nowrap"
                          >
                            Đã dùng bảo lưu
                          </span>
                        ) : g.paymentStatus === 'PAID' ? (
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold border inline-flex items-center bg-emerald-500/15 text-emerald-300 border-emerald-500/35">
                              PAID
                            </span>
                            {g.appliedFromBookingId && (
                              <span
                                title={g.creditNote || 'Thanh toán bằng cấn trừ bảo lưu'}
                                className="px-2 py-0.5 rounded-full text-[9px] font-bold border inline-flex items-center bg-teal-500/15 text-teal-300 border-teal-400/35 whitespace-nowrap"
                              >
                                Cấn trừ bảo lưu
                              </span>
                            )}
                          </div>
                        ) : g.paymentStatus === 'CANCELLED' ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold border inline-flex items-center bg-white/[0.05] text-slate-400 border-white/10">
                            CANCELLED
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold border inline-flex items-center bg-amber-500/15 text-amber-300 border-amber-500/35">
                            PENDING
                          </span>
                        )}

                        {g.creditNote && (
                          <span
                            title={g.creditNote}
                            className="text-[10px] text-slate-400 max-w-[210px] line-clamp-2 leading-snug"
                          >
                            {g.creditNote}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3 px-3 text-right align-top">
                      <div className="inline-flex items-center justify-end gap-2 shrink-0 whitespace-nowrap">
                        {g.paymentStatus === 'PENDING' && isSuperAdmin && (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleUpdateStatus(g, 'PAID')}
                              className="h-8 px-3 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 transition-colors duration-150"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Mark Paid</span>
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleUpdateStatus(g, 'CANCELLED')}
                              className="h-8 px-3 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/12 text-slate-300 hover:text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 transition-colors duration-150"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Cancel</span>
                            </button>
                          </>
                        )}
                        {g.paymentStatus === 'PAID' && isSuperAdmin && g.amount > 0 && (
                          <>
                            <button
                              type="button"
                              onClick={() => setReceiptSession(g)}
                              title="Xem & in biên nhận thanh toán"
                              className="h-8 px-2.5 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-300 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors duration-150"
                            >
                              <Receipt className="w-3.5 h-3.5" />
                              <span>Receipt</span>
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => openCreditModal(g)}
                              title="Chuyển phí sang trạng thái Bảo lưu (CREDITED)"
                              className="h-8 px-3 rounded-full bg-purple-500/15 hover:bg-purple-500/25 border border-purple-400/40 text-purple-200 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 transition-colors duration-150"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Bảo lưu</span>
                            </button>
                          </>
                        )}
                        {isSuperAdmin && (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => openGuestModalFromSession(g)}
                              title="Tạo mail buổi mới cho khách này"
                              aria-label={`Tạo mail buổi mới cho ${g.guestName}`}
                              className="w-8 h-8 shrink-0 rounded-full bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/35 text-violet-300 flex items-center justify-center cursor-pointer disabled:opacity-50 transition-colors duration-150 active:scale-95"
                            >
                              <MailPlus className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDelete(g)}
                              title="Delete guest session record"
                              className="w-8 h-8 rounded-full bg-white/[0.05] hover:bg-rose-500/15 border border-white/12 hover:border-rose-500/35 text-slate-300 hover:text-rose-300 inline-flex items-center justify-center cursor-pointer disabled:opacity-50 transition-colors duration-150"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <Pagination
        currentPage={safePage}
        totalItems={filteredSessions.length}
        pageSize={GUEST_PAGE_SIZE}
        onPageChange={setCurrentPage}
        itemLabel="guest sessions"
      />

      {/* Compact Modal: Chuyển sang Bảo lưu (PAID -> CREDITED, SUPERADMIN Only) */}
      {isSuperAdmin && creditTarget && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in"
          onClick={closeCreditModal}
        >
          <div
            className="dva-glass-modal w-full max-w-md p-5 shadow-2xl text-white space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-purple-500/20 border border-purple-400/40 flex items-center justify-center text-purple-200 shrink-0">
                  <RotateCcw className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-white">Chuyển Bảo Lưu Phí</h4>
                  <p className="text-[11px] text-slate-400">
                    {creditTarget.guestName} · {creditTarget.sessionDate}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeCreditModal}
                disabled={creditSubmitting}
                className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-white/[0.06] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-purple-500/10 border border-purple-400/30 px-3.5 py-2.5 flex items-center justify-between text-xs">
              <span className="text-purple-200">Số tiền sẽ bảo lưu:</span>
              <span className="font-mono font-black text-purple-100 text-sm tabular-nums">
                {creditTarget.amount.toLocaleString('vi-VN')} đ
              </span>
            </div>

            <form onSubmit={handleConfirmCredit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Lý do bảo lưu (hiển thị trên badge &amp; đối soát)
                </label>
                <textarea
                  rows={2}
                  autoFocus
                  maxLength={400}
                  placeholder="VD: Bận đột xuất 06/12, bảo lưu đi bù sau"
                  value={creditNoteInput}
                  onChange={(e) => setCreditNoteInput(e.target.value)}
                  className="w-full dva-glass-input px-3.5 py-2 text-xs resize-none"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {CREDIT_REASON_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setCreditNoteInput(preset)}
                      className="text-[10px] px-2.5 py-1 rounded-full bg-white/[0.05] hover:bg-purple-500/20 border border-white/10 hover:border-purple-400/40 text-slate-300 hover:text-purple-100 cursor-pointer transition-colors"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
                <button
                  type="button"
                  disabled={creditSubmitting}
                  onClick={closeCreditModal}
                  className="h-9 px-4 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer disabled:opacity-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={creditSubmitting}
                  className="h-9 px-4 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:brightness-110 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-lg shadow-purple-950/40"
                >
                  {creditSubmitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Đang lưu...</span>
                    </>
                  ) : (
                    <>
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Xác nhận bảo lưu</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <ReceiptModal
        receipt={receiptSession ? mapGuestSessionToReceipt(receiptSession) : null}
        onClose={() => setReceiptSession(null)}
      />
    </section>
  );
};
