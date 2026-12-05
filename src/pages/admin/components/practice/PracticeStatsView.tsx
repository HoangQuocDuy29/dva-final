import React, { useMemo, useState } from 'react';
import { FileText, Receipt, Search, Trash2, Wallet } from 'lucide-react';
import type { PracticeMemberWallet, PracticeSession } from '../../../../types';
import { normalizePracticeName, normalizePracticePhone } from '../../../../shared/practiceKey';
import { PRACTICE_POSITION_LABEL, PRACTICE_POSITION_SHORT, computeSessionStats, formatPracticeDateVi, formatVnd } from './practiceExport';
import type { MemberStatRow, MemberStatsFilter } from './practiceUi';

interface PracticeStatsViewProps {
  sessions: PracticeSession[];
  memberStats: MemberStatRow[];
  defaultPracticeFee: number;
  isSuperAdmin: boolean;
  onOpenCreateWallet: (prefill: { fullName?: string; phone?: string | null } | null) => void;
  onOpenTopupWallet: (wallet: PracticeMemberWallet) => void;
  onOpenLedgerWallet: (wallet: PracticeMemberWallet) => void;
  onOpenTechNotes: (member: { fullName: string; phone?: string; walletId?: string | null }) => void;
  onDeleteWallet: (wallet: PracticeMemberWallet) => void;
}

const getCancelBadge = (rate: number) =>
  rate >= 30 ? 'bg-rose-500/20 text-rose-300 border-rose-400/40' : rate >= 15 ? 'bg-amber-500/15 text-amber-300 border-amber-400/35' : 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30';

export const PracticeStatsView: React.FC<PracticeStatsViewProps> = React.memo(
  ({ sessions, memberStats, defaultPracticeFee, isSuperAdmin, onOpenCreateWallet, onOpenTopupWallet, onOpenLedgerWallet, onOpenTechNotes, onDeleteWallet }) => {
    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState<MemberStatsFilter>('ALL');

    const chartData = useMemo(() => {
      const completed = sessions.filter((s) => s.status === 'COMPLETED').sort((a, b) => a.date.localeCompare(b.date)).map((s) => ({ ...s, stats: computeSessionStats(s) }));
      let totalRev = 0, totalCost = 0, maxRev = 1;
      for (const r of completed) {
        totalRev += r.stats.collectedAmount;
        totalCost += Number(r.courtCost) || 0;
        if (r.stats.collectedAmount > maxRev) maxRev = r.stats.collectedAmount;
      }
      return { completed, recent: completed.slice(-10), totalRev, totalCost, netProfit: totalRev - totalCost, maxRev };
    }, [sessions]);

    const filterCounts = useMemo(() => {
      let unpaid = 0, hasWallet = 0, highCancel = 0;
      for (const r of memberStats) {
        if (r.unpaidAmount > 0) unpaid += 1;
        if ((r.wallet?.balance || 0) > 0) hasWallet += 1;
        if (r.cancelRate >= 30 && r.totalRegistrations > 0) highCancel += 1;
      }
      return { unpaid, hasWallet, highCancel };
    }, [memberStats]);

    const filteredRows = useMemo(() => {
      const q = normalizePracticeName(search), qDigits = normalizePracticePhone(search);
      return memberStats.filter((row) => {
        if (filter === 'UNPAID' && row.unpaidAmount <= 0) return false;
        if (filter === 'HAS_WALLET' && (!row.wallet || row.wallet.balance <= 0)) return false;
        if (filter === 'HIGH_CANCEL' && (row.cancelRate < 30 || row.totalRegistrations === 0)) return false;
        if (q || qDigits) {
          const matchName = q ? normalizePracticeName(row.fullName).includes(q) : false;
          const matchPhone = qDigits.length >= 3 && normalizePracticePhone(row.phone).includes(qDigits);
          if (!matchName && !matchPhone) return false;
        }
        return true;
      });
    }, [memberStats, filter, search]);

    const renderWalletActions = (row: MemberStatRow, mobile = false) =>
      isSuperAdmin && (row.wallet ? (
        <>
          <button type="button" onClick={() => onOpenTopupWallet(row.wallet!)} className={`${mobile ? 'px-3.5' : 'px-3'} min-h-[36px] rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-[11px] font-bold text-emerald-200 cursor-pointer`}>
            {mobile ? '+ Nạp tiền ví' : '+ Nạp ví'}
          </button>
          {!mobile && row.wallet.balance === 0 && (
            <button type="button" aria-label={`Xóa ví của ${row.fullName}`} onClick={() => onDeleteWallet(row.wallet!)} className="w-9 h-9 rounded-full bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 flex items-center justify-center cursor-pointer">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </>
      ) : (
        <button type="button" onClick={() => onOpenCreateWallet({ fullName: row.fullName, phone: row.phone })} className={`${mobile ? 'px-3.5' : 'px-3'} min-h-[36px] rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-[11px] font-semibold text-slate-200 cursor-pointer`}>
          Mở ví tháng
        </button>
      ));

    const filterTabs: Array<{ id: MemberStatsFilter; label: string }> = [
      { id: 'ALL', label: `Tất cả (${memberStats.length})` },
      { id: 'UNPAID', label: `Đang nợ phí (${filterCounts.unpaid})` },
      { id: 'HAS_WALLET', label: `Có ví tháng (${filterCounts.hasWallet})` },
      { id: 'HIGH_CANCEL', label: `Cancel cao ≥30% (${filterCounts.highCancel})` },
    ];

    return (
      <div className="dva-glass-panel rounded-3xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-white/10 pb-3.5">
          <div>
            <h3 className="text-base font-extrabold text-white">Thống Kê Học Viên, Tỉ Lệ Cancel, Công Nợ & Ví Tháng</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Chỉ thống kê doanh thu, chuyên cần & công nợ từ các buổi đã chốt <span className="text-emerald-300 font-semibold">Hoàn thành (COMPLETED)</span> (giữ nguyên số dư ví hiện tại).
            </p>
          </div>
          {isSuperAdmin && (
            <button type="button" onClick={() => onOpenCreateWallet(null)} className="px-4 min-h-[38px] rounded-full bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer self-start lg:self-auto">
              <Wallet className="w-3.5 h-3.5" /> + Tạo ví tháng mới
            </button>
          )}
        </div>

        {/* Revenue & Net Profit Chart */}
        <div className="dva-glass-card rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-extrabold uppercase tracking-wider text-slate-300">Biểu đồ Doanh thu {isSuperAdmin ? '& Lãi/Lỗ ròng ' : ''}từng buổi (Đã hoàn thành)</span>
            {chartData.completed.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 font-bold border border-emerald-400/30">Thực thu ({chartData.completed.length}b): {formatVnd(chartData.totalRev)}</span>
                {isSuperAdmin && (
                  <>
                    <span className="px-2.5 py-0.5 rounded-full bg-white/[0.06] text-slate-300 font-semibold border border-white/10">Chi sân: {formatVnd(chartData.totalCost)}</span>
                    <span className={`px-2.5 py-0.5 rounded-full font-extrabold border ${chartData.netProfit >= 0 ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40' : 'bg-rose-500/20 text-rose-300 border-rose-400/40'}`}>
                      Lãi ròng: {chartData.netProfit >= 0 ? `+${formatVnd(chartData.netProfit)}` : formatVnd(chartData.netProfit)}
                    </span>
                  </>
                )}
              </div>
            )}
          </div>
          {chartData.completed.length === 0 ? (
            <div className="p-3.5 rounded-xl bg-white/[0.025] border border-dashed border-white/12 text-center text-xs text-slate-400">
              Chưa có buổi tập nào hoàn thành — Chuyển buổi tập sang trạng thái Hoàn thành (Completed) để bắt đầu thống kê doanh thu.
            </div>
          ) : (
            <div className="space-y-2.5">
              {chartData.recent.map((r) => {
                const cost = Number(r.courtCost) || 0, net = r.stats.collectedAmount - cost;
                const rowTitle = isSuperAdmin
                  ? `${r.title} • Thu: ${formatVnd(r.stats.collectedAmount)} • Chi sân: ${formatVnd(cost)} • Lãi/Lỗ: ${net >= 0 ? `+${formatVnd(net)}` : formatVnd(net)}`
                  : `${r.title} • Thực thu: ${formatVnd(r.stats.collectedAmount)}`;
                return (
                  <div key={r.id} title={rowTitle} className="space-y-1 text-xs">
                    <div className="grid grid-cols-12 items-center gap-2">
                      <div className="col-span-4 sm:col-span-3 truncate text-slate-300 font-medium">{formatPracticeDateVi(r.date)}</div>
                      <div className="col-span-5 sm:col-span-6 h-2.5 rounded-full bg-white/[0.06] overflow-hidden">
                        <div className="h-full rounded-full bg-gradient-to-r from-orange-500 to-emerald-400" style={{ width: `${Math.max(4, Math.round((r.stats.collectedAmount / chartData.maxRev) * 100))}%` }} />
                      </div>
                      <div className="col-span-3 text-right font-bold text-emerald-300">
                        {formatVnd(r.stats.collectedAmount)}
                        {isSuperAdmin && <span className={`ml-1.5 text-[11px] font-extrabold ${net >= 0 ? 'text-emerald-200' : 'text-rose-300'}`}>({net >= 0 ? `+${formatVnd(net)}` : formatVnd(net)})</span>}
                      </div>
                    </div>
                    {isSuperAdmin && (
                      <div className="text-[10px] text-slate-500 flex items-center justify-between pl-0.5">
                        <span className="truncate">{r.title}</span>
                        <span className="shrink-0 ml-2">Chi sân: {formatVnd(cost)}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Search & Filter Pills */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm theo tên hoặc SĐT học viên..." className="w-full pl-9 pr-3.5 min-h-[38px] text-xs dva-glass-input" />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {filterTabs.map((f) => (
              <button key={f.id} type="button" onClick={() => setFilter(f.id)} className={`px-3 min-h-[36px] rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${filter === f.id ? 'bg-white text-slate-950 border-white' : 'bg-white/[0.04] text-slate-300 border-white/10 hover:bg-white/[0.08]'}`}>
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {filteredRows.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">Không tìm thấy học viên nào khớp bộ lọc hiện tại.</div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto rounded-2xl border border-white/10">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-white/[0.04] border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="py-2.5 px-3">Học viên</th><th className="py-2.5 px-3">Chuyên cần</th><th className="py-2.5 px-3">Tỉ lệ Cancel</th>
                    <th className="py-2.5 px-3">Đã thanh toán</th><th className="py-2.5 px-3">Số dư ví tháng</th><th className="py-2.5 px-3">Đang nợ phí</th>
                    {isSuperAdmin && <th className="py-2.5 px-3 text-right">Quản lý ví</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-xs">
                  {filteredRows.map((row) => (
                    <tr key={row.key} className="hover:bg-white/[0.03]">
                      <td className="py-3 px-3">
                        <button type="button" onClick={() => onOpenTechNotes({ fullName: row.fullName, phone: row.phone, walletId: row.wallet?.id ?? null })} className="font-bold text-white hover:text-orange-300 transition-colors flex items-center gap-1.5 text-left cursor-pointer" title="Xem nhật ký tiến bộ kỹ thuật">
                          <span>{row.fullName}</span><FileText className="w-3 h-3 text-slate-500 shrink-0" />
                        </button>
                        <div className="text-[11px] text-slate-400">{row.phone || 'Chưa có SĐT'} · {PRACTICE_POSITION_LABEL[row.primaryPosition]}</div>
                      </td>
                      <td className="py-3 px-3 text-slate-300">
                        <div className="font-semibold">{row.attendedCount} đi / {row.totalRegistrations} đăng ký</div>
                        <div className="text-[11px] text-slate-400">Nghỉ: {row.cancelledCount} · Bùng: {row.noShowCount}</div>
                      </td>
                      <td className="py-3 px-3"><span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${getCancelBadge(row.cancelRate)}`}>{row.cancelRate}% ({row.cancelledCount + row.noShowCount})</span></td>
                      <td className="py-3 px-3 font-bold text-slate-200">{formatVnd(row.totalPaidAmount)}</td>
                      <td className="py-3 px-3">
                        {row.wallet ? (
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`font-extrabold ${row.wallet.balance > 0 ? 'text-emerald-300' : 'text-slate-400'}`}>{formatVnd(row.wallet.balance)}</span>
                              {row.wallet.balance < defaultPracticeFee ? (
                                <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-rose-500/20 text-rose-300 border border-rose-400/35">Hết ví</span>
                              ) : row.wallet.balance <= defaultPracticeFee ? (
                                <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-amber-500/20 text-amber-200 border border-amber-400/35">Còn 1 buổi</span>
                              ) : null}
                              <button type="button" onClick={() => onOpenLedgerWallet(row.wallet!)} aria-label={`Xem sao kê ví của ${row.fullName}`} className="px-2 min-h-[26px] rounded-full bg-white/[0.06] hover:bg-white/[0.14] border border-white/12 text-[10px] font-semibold text-sky-300 inline-flex items-center gap-1 cursor-pointer">
                                <Receipt className="w-3 h-3" /> Sao kê
                              </button>
                            </div>
                            <div className="text-[10px] text-slate-500">Đã nạp: {formatVnd(row.wallet.totalDeposited)}</div>
                          </div>
                        ) : <span className="text-slate-500 text-[11px]">Chưa mở ví</span>}
                      </td>
                      <td className="py-3 px-3">
                        {row.unpaidAmount > 0 ? <span className="px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-rose-500/20 text-rose-300 border border-rose-400/40">{formatVnd(row.unpaidAmount)} ({row.unpaidSessionsCount}b)</span> : <span className="text-emerald-400 font-semibold text-[11px]">0đ</span>}
                      </td>
                      {isSuperAdmin && <td className="py-3 px-3"><div className="flex items-center justify-end gap-1.5">{renderWalletActions(row)}</div></td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden space-y-2.5">
              {filteredRows.map((row) => (
                <div key={row.key} className="dva-glass-card rounded-2xl p-3.5 space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <button type="button" onClick={() => onOpenTechNotes({ fullName: row.fullName, phone: row.phone, walletId: row.wallet?.id ?? null })} className="font-bold text-white hover:text-orange-300 truncate flex items-center gap-1.5 text-left cursor-pointer">
                        <span className="truncate">{row.fullName}</span><FileText className="w-3 h-3 text-slate-500 shrink-0" />
                      </button>
                      <div className="text-[11px] text-slate-400">{row.phone || 'Chưa có SĐT'} · {PRACTICE_POSITION_SHORT[row.primaryPosition]}</div>
                    </div>
                    <span className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold border ${getCancelBadge(row.cancelRate)}`}>Cancel {row.cancelRate}%</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] bg-white/[0.025] rounded-xl p-2.5 border border-white/[0.07]">
                    <div><span className="text-slate-400">Chuyên cần: </span><span className="text-white font-semibold">{row.attendedCount}/{row.totalRegistrations} (Hủy {row.cancelledCount + row.noShowCount})</span></div>
                    <div><span className="text-slate-400">Đã đóng: </span><span className="text-slate-200 font-bold">{formatVnd(row.totalPaidAmount)}</span></div>
                    <div><span className="text-slate-400">Ví tháng: </span><span className={row.wallet && row.wallet.balance > 0 ? 'text-emerald-300 font-bold' : 'text-slate-400'}>{row.wallet ? formatVnd(row.wallet.balance) : 'Chưa mở'}</span></div>
                    <div><span className="text-slate-400">Đang nợ: </span><span className={row.unpaidAmount > 0 ? 'text-rose-300 font-extrabold' : 'text-emerald-400'}>{formatVnd(row.unpaidAmount)}</span></div>
                  </div>
                  <div className="flex flex-wrap justify-end gap-2">
                    {row.wallet && (
                      <button type="button" onClick={() => onOpenLedgerWallet(row.wallet!)} className="px-3.5 min-h-[36px] rounded-full bg-white/[0.06] border border-white/12 text-[11px] font-semibold text-sky-300 flex items-center gap-1 cursor-pointer">
                        <Receipt className="w-3.5 h-3.5" /> Sao kê ví
                      </button>
                    )}
                    {renderWalletActions(row, true)}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    );
  }
);
