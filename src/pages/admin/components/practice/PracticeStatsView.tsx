import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FileText, Receipt, Search, Trash2, Wallet } from 'lucide-react';
import type { PracticeMemberWallet, PracticeSession } from '../../../../types';
import { matchAndScorePlayer } from '../../../../utils/vietnameseSearch';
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

const compactK = (v: number) => {
  const a = Math.abs(v), s = v < 0 ? '-' : '';
  return a === 0 ? '0đ' : a >= 1e6 ? `${s}${+(a / 1e6).toFixed(2)}M` : a >= 1e3 ? `${s}${Math.round(a / 1e3)}k` : `${s}${Math.round(a)}đ`;
};
const shortDate = (d: string) => formatPracticeDateVi(d).replace(',', '').replace(/\/\d{4}$/, '');

type ChartRange = '7' | '15' | 'ALL';

export const PracticeStatsView: React.FC<PracticeStatsViewProps> = React.memo(
  ({ sessions, memberStats, defaultPracticeFee, isSuperAdmin, onOpenCreateWallet, onOpenTopupWallet, onOpenLedgerWallet, onOpenTechNotes, onDeleteWallet }) => {
    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState<MemberStatsFilter>('ALL');
    const [chartRange, setChartRange] = useState<ChartRange>('15');
    const [activeIdx, setActiveIdx] = useState<number | null>(null);
    const chartScrollRef = useRef<HTMLDivElement | null>(null);

    const chartData = useMemo(() => {
      const completed = sessions.filter((s) => s.status === 'COMPLETED').sort((a, b) => a.date.localeCompare(b.date)).map((s) => ({ ...s, stats: computeSessionStats(s) }));
      const visible = chartRange === '7' ? completed.slice(-7) : chartRange === '15' ? completed.slice(-15) : completed;
      let totalRev = 0, totalCost = 0, maxVal = 1;
      for (const r of visible) {
        const cost = Number(r.courtCost) || 0;
        totalRev += r.stats.collectedAmount;
        totalCost += cost;
        maxVal = Math.max(maxVal, r.stats.collectedAmount, isSuperAdmin ? cost : 0);
      }
      const step = maxVal >= 500_000 ? 100_000 : maxVal >= 100_000 ? 50_000 : 10_000;
      const niceMax = Math.max(step * 2, Math.ceil((maxVal * 1.1) / step) * step);
      return { completed, visible, totalRev, totalCost, netProfit: totalRev - totalCost, niceMax };
    }, [sessions, isSuperAdmin, chartRange]);

    useEffect(() => {
      setActiveIdx(null);
      const el = chartScrollRef.current;
      if (el) el.scrollLeft = el.scrollWidth;
    }, [chartRange, chartData.visible.length]);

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
      const q = search.trim();
      const base = memberStats.filter((row) =>
        (filter !== 'UNPAID' || row.unpaidAmount > 0) &&
        (filter !== 'HAS_WALLET' || (Boolean(row.wallet) && row.wallet!.balance > 0)) &&
        (filter !== 'HIGH_CANCEL' || (row.cancelRate >= 30 && row.totalRegistrations > 0))
      );
      if (!q) return base;
      return base
        .map((row) => ({ row, score: matchAndScorePlayer(q, row.fullName, row.phone) }))
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .map((x) => x.row);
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

        {/* Revenue & Net Profit Horizontal SVG Line Chart */}
        <div className="dva-glass-card rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-extrabold uppercase tracking-wider text-slate-300">Biểu đồ Doanh thu {isSuperAdmin ? '& Lãi/Lỗ ròng ' : ''}từng buổi (Đã hoàn thành)</span>
            {chartData.completed.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 font-bold border border-emerald-400/30">Thực thu ({chartData.visible.length}b): {formatVnd(chartData.totalRev)}</span>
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
          ) : (() => {
            const n = chartData.visible.length, H = 190, PL = 48, PR = 36, PT = 40, PB = 34;
            const pH = H - PT - PB, baseY = PT + pH;
            const isOverview = chartRange === 'ALL';
            const stepX = isOverview ? Math.max(42, Math.min(68, Math.round(720 / Math.max(1, n - 1)))) : 76;
            const isDense = isOverview && n > 10;
            const firstX = PL + 28;
            const W = Math.max(350, firstX + Math.max(0, n - 1) * stepX + 28 + PR);
            const toY = (v: number) => baseY - (Math.max(0, v) / chartData.niceMax) * pH;
            const pts = chartData.visible.map((r, i) => {
              const rev = r.stats.collectedAmount, cost = Number(r.courtCost) || 0;
              return { r, i, x: firstX + i * stepX, rev, cost, net: rev - cost, yRev: toY(rev), yCost: toY(cost) };
            });
            const revLine = pts.map((p) => `${p.x},${p.yRev}`).join(' ');
            const costLine = pts.map((p) => `${p.x},${p.yCost}`).join(' ');
            const areaPath = n >= 2 ? `M ${pts[0].x},${baseY} L ${revLine.replace(/ /g, ' L ')} L ${pts[n - 1].x},${baseY} Z` : '';
            const activePt = activeIdx !== null ? pts[activeIdx] ?? null : null;
            const hitW = Math.max(36, stepX);
            const el = chartScrollRef.current;
            const relX = activePt ? activePt.x - (el?.scrollLeft ?? 0) : 0;
            const placeRight = activePt ? relX <= (el?.clientWidth || W) / 2 : true;
            return (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#10B981]" />Thực thu từng buổi</span>
                    {isSuperAdmin && <span className="inline-flex items-center gap-1.5"><span className="w-4 border-t-2 border-dashed border-[#F59E0B]" />Chi phí sân (mốc hòa vốn)</span>}
                  </div>
                  <div className="inline-flex items-center gap-1">
                    {(['7', '15', 'ALL'] as const).map((r) => (
                      <button key={r} type="button" onClick={() => setChartRange(r)} className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border transition-colors cursor-pointer ${chartRange === r ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40' : 'bg-white/[0.04] text-slate-400 border-white/10 hover:text-slate-200 hover:bg-white/[0.08]'}`}>
                        {r === 'ALL' ? 'Tất cả' : `${r} buổi`}
                      </button>
                    ))}
                  </div>
                </div>
                <div ref={chartScrollRef} className="overflow-x-auto no-scrollbar" onMouseLeave={() => setActiveIdx(null)}>
                  <div className="relative h-[190px]" style={{ width: `${W}px`, minWidth: '100%' }}>
                    {[0, 0.5, 1].map((t) => (
                      <div key={t} className="pointer-events-none absolute right-0 border-t border-white/[0.06]" style={{ left: `${PL}px`, top: `${baseY - t * pH}px` }} />
                    ))}
                    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="block select-none relative z-10" role="img" aria-label="Biểu đồ đường doanh thu và lãi lỗ ròng từng buổi">
                      <defs>
                        <linearGradient id="practiceRevArea" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#10B981" stopOpacity="0.22" />
                          <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
                        </linearGradient>
                      </defs>
                      {[0, 0.5, 1].map((t) => (
                        <text key={t} x={PL - 8} y={baseY - t * pH + 3.5} textAnchor="end" fontSize="10" fill="#64748B" fontFamily="ui-monospace, monospace">{compactK(chartData.niceMax * t)}</text>
                      ))}
                      {areaPath && <path d={areaPath} fill="url(#practiceRevArea)" />}
                      {isSuperAdmin && (n >= 2
                        ? <polyline points={costLine} fill="none" stroke="#F59E0B" strokeWidth="1.75" strokeDasharray="4 4" strokeOpacity="0.85" />
                        : <line x1={PL} x2={W - PR} y1={pts[0].yCost} y2={pts[0].yCost} stroke="#F59E0B" strokeWidth="1.75" strokeDasharray="4 4" strokeOpacity="0.85" />
                      )}
                      {n >= 2 && <polyline points={revLine} fill="none" stroke="#10B981" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />}
                      {pts.map((p) => {
                        const on = activeIdx === p.i, showDate = !isDense || p.i % 2 === 0 || p.i === 0 || p.i === n - 1 || on;
                        const label = p.r.title.length > 12 ? `${p.r.title.slice(0, 11)}…` : p.r.title;
                        return (
                          <g key={p.r.id} className="cursor-pointer" onMouseEnter={() => setActiveIdx(p.i)} onClick={() => setActiveIdx((prev) => (prev === p.i ? null : p.i))}>
                            <rect x={p.x - hitW / 2} y={PT - 20} width={hitW} height={pH + 52} fill="transparent" />
                            {on && <line x1={p.x} x2={p.x} y1={PT - 4} y2={baseY} stroke="rgba(255,255,255,0.14)" strokeDasharray="2 3" />}
                            {isSuperAdmin && <circle cx={p.x} cy={p.yCost} r={on ? 3.5 : 2.5} fill="#F59E0B" />}
                            <circle cx={p.x} cy={p.yRev} r={on ? 5.5 : 4.5} fill="#0B0F19" stroke="#10B981" strokeWidth="2" />
                            {(!isDense || on) && (
                              <>
                                <text x={p.x} y={p.yRev - (isSuperAdmin ? 21 : 10)} textAnchor="middle" fontSize="11" fontWeight="700" fill="#F1F5F9" fontFamily="ui-monospace, monospace">{compactK(p.rev)}</text>
                                {isSuperAdmin && <text x={p.x} y={p.yRev - 9} textAnchor="middle" fontSize="9.5" fontWeight="700" fill={p.net >= 0 ? '#34D399' : '#FB7185'} fontFamily="ui-monospace, monospace">{p.net >= 0 ? `+${compactK(p.net)}` : compactK(p.net)}</text>}
                              </>
                            )}
                            {showDate && <text x={p.x} y={baseY + 14} textAnchor="middle" fontSize="10" fontWeight="600" fill={on ? '#FFFFFF' : '#CBD5E1'}>{shortDate(p.r.date)}</text>}
                            {!isDense && <text x={p.x} y={baseY + 26} textAnchor="middle" fontSize="9" fill="#64748B">{label}</text>}
                          </g>
                        );
                      })}
                    </svg>
                    {activePt && (
                      <div
                        className="absolute pointer-events-none z-20 rounded-xl bg-[#11151E]/95 border border-white/15 shadow-xl px-3 py-2 text-[11px] min-w-[172px] space-y-0.5"
                        style={{
                          top: `${Math.max(4, Math.min(H - 96, activePt.yRev - 28))}px`,
                          left: `${placeRight ? activePt.x + 14 : activePt.x - 14}px`,
                          transform: placeRight ? 'none' : 'translateX(-100%)',
                        }}
                      >
                        <div className="font-bold text-white truncate">{formatPracticeDateVi(activePt.r.date)}</div>
                        <div className="text-[10px] text-slate-400 truncate pb-1 border-b border-white/10">{activePt.r.title}</div>
                        <div className="flex justify-between gap-3 pt-0.5"><span className="text-slate-400">Thực thu:</span><span className="font-mono font-bold text-emerald-300">{formatVnd(activePt.rev)}</span></div>
                        {isSuperAdmin && (<>
                          <div className="flex justify-between gap-3"><span className="text-slate-400">Chi phí sân:</span><span className="font-mono font-semibold text-amber-300">{formatVnd(activePt.cost)}</span></div>
                          <div className="flex justify-between gap-3"><span className="text-slate-400">Lãi/Lỗ ròng:</span><span className={`font-mono font-extrabold ${activePt.net >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>{activePt.net >= 0 ? `+${formatVnd(activePt.net)}` : formatVnd(activePt.net)}</span></div>
                        </>)}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}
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
