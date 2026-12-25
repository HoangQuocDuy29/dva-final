import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, ArrowUpCircle, BookOpen, Calendar, Check, CheckCheck, CheckCircle2, ClipboardCopy,
  Clock, CopyPlus, Edit3, History, Loader2, Lock, MapPin, Plus, Shuffle, Trash2, UserPlus, Users, X,
} from 'lucide-react';
import type {
  PracticeAttendee, PracticeAttendeePayload, PracticeMemberWallet, PracticePaymentStatus,
  PracticePosition, PracticeSession, PracticeSessionStatus,
} from '../../../../types';
import { normalizePracticeName } from '../../../../shared/practiceKey';
import { matchAndScorePlayer } from '../../../../utils/vietnameseSearch';
import { optimizeCloudinaryUrl } from '../../../../utils/cloudinary';
import {
  PRACTICE_POSITION_SHORT, PRACTICE_STATUS_LABEL, type SessionStats, formatDateDdMmYyyy,
  formatPracticeDateVi, formatPracticeRosterZaloText, formatVnd, renderPracticeRosterToClipboardPng,
} from './practiceExport';
import { GlassSelect } from './GlassSelect';
import {
  ATTENDANCE_BADGE, ATTENDANCE_OPTIONS, type AutocompleteCandidate, FLAG_COMPACT_OPTIONS,
  FLAG_SELECT_OPTIONS, FlagChip, LowWalletBadge, PAYMENT_BADGE, PAYMENT_OPTIONS,
  POSITION_OPTIONS, SESSION_STATUS_BADGE, ZaloIcon,
} from './practiceUi';

const EMPTY_DRAFT = { fullName: '', phone: '', nationality: '', position: 'ALL_ROUND' as PracticePosition, payment: 'UNPAID' as PracticePaymentStatus, note: '' };

export const PracticeSessionRail: React.FC<{
  upcomingSessions: PracticeSession[];
  historySessions: PracticeSession[];
  sessionStatsMap: ReadonlyMap<string, SessionStats>;
  selectedSessionId: string | null;
  onSelectSession: (id: string) => void;
  onCreateSession: () => void;
}> = React.memo(({ upcomingSessions, historySessions, sessionStatsMap, selectedSessionId, onSelectSession, onCreateSession }) => (
  <div className="xl:col-span-4 space-y-4">
    <div className="dva-glass-panel rounded-3xl p-4 space-y-3">
      <h3 className="text-xs font-extrabold uppercase tracking-wider text-orange-300 flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> Buổi sắp tới cần chuẩn bị ({upcomingSessions.length})</h3>
      {upcomingSessions.length === 0 ? (
        <div className="p-4 rounded-2xl bg-white/[0.02] border border-dashed border-white/10 text-center space-y-2">
          <p className="text-xs text-slate-400">Chưa có buổi Basic Practice nào sắp diễn ra.</p>
          <button type="button" onClick={onCreateSession} className="px-3.5 min-h-[36px] rounded-full bg-orange-500/20 hover:bg-orange-500/30 text-orange-200 text-xs font-bold cursor-pointer">+ Lên lịch buổi đầu tiên</button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {upcomingSessions.map((sess) => {
            const st = sessionStatsMap.get(sess.id)!;
            return (
              <button key={sess.id} type="button" onClick={() => onSelectSession(sess.id)} className={`w-full text-left p-3.5 rounded-2xl border transition-colors cursor-pointer space-y-2 ${selectedSessionId === sess.id ? 'bg-white/[0.09] border-orange-400/60 shadow-lg shadow-orange-950/30' : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.06]'}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="font-bold text-xs text-white line-clamp-2">{sess.title}</div>
                  <span className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold border ${SESSION_STATUS_BADGE[sess.status]}`}>{PRACTICE_STATUS_LABEL[sess.status]}</span>
                </div>
                <div className="text-[11px] text-slate-400 flex items-center gap-1"><Clock className="w-3 h-3 text-orange-300" /> {formatPracticeDateVi(sess.date)} · {sess.timeSlot}</div>
                <div className="text-[11px] text-slate-400 truncate flex items-center gap-1"><MapPin className="w-3 h-3 text-slate-500 shrink-0" /> {sess.courtName}</div>
                <div className="space-y-1 pt-0.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className={st.isReady ? 'text-emerald-300 font-bold' : 'text-amber-300 font-bold'}>{st.activeCount} / {st.maxPlayers} học viên · Min {st.minPlayers}</span>
                    <span className="text-slate-400">{formatVnd(st.collectedAmount)}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/[0.08] overflow-hidden"><div className={`h-full rounded-full transition-all ${st.isReady ? 'bg-emerald-400' : 'bg-amber-400'}`} style={{ width: `${Math.min(100, Math.round((st.activeCount / st.maxPlayers) * 100))}%` }} /></div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>

    <div className="dva-glass-panel rounded-3xl p-4 space-y-3">
      <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-300 flex items-center gap-1.5"><History className="w-3.5 h-3.5 text-slate-400" /> Lịch sử buổi đã tập / Đã hủy ({historySessions.length})</h3>
      {historySessions.length === 0 ? <p className="text-xs text-slate-500">Chưa có buổi tập nào trong lịch sử.</p> : (
        <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
          {historySessions.map((sess) => {
            const st = sessionStatsMap.get(sess.id)!;
            return (
              <button key={sess.id} type="button" onClick={() => onSelectSession(sess.id)} className={`w-full text-left p-3 rounded-2xl border transition-colors cursor-pointer ${selectedSessionId === sess.id ? 'bg-white/[0.09] border-white/30' : 'bg-white/[0.025] border-white/10 hover:bg-white/[0.05]'}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-200 truncate">{sess.title}</span>
                  <span className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold border ${SESSION_STATUS_BADGE[sess.status]}`}>{sess.status === 'COMPLETED' ? 'Đã tập' : 'Đã hủy'}</span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1"><span>{formatPracticeDateVi(sess.date)}</span><span>{st.attendedCount}/{st.activeCount} đi · {formatVnd(st.collectedAmount)}</span></div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  </div>
));

interface PracticeSessionDetailProps {
  session: PracticeSession | null;
  stats: SessionStats | null;
  isSuperAdmin: boolean;
  busyAttendeeId: string | null;
  duplicating: boolean;
  markingAllAttended: boolean;
  addingAttendee: boolean;
  promoteSuggestion: { id: string; fullName: string } | null;
  autocompletePool: AutocompleteCandidate[];
  squadAvatarMap: ReadonlyMap<string, string>;
  squadNationalityMap: ReadonlyMap<string, string>;
  findWalletForMember: (fullName?: string | null, phone?: string | null, walletId?: string | null) => PracticeMemberWallet | null;
  onEnsureAutocomplete: () => void;
  onQuickStatusChange: (session: PracticeSession, nextStatus: PracticeSessionStatus) => void;
  onEditSession: (session: PracticeSession) => void;
  onDeleteSession: (session: PracticeSession) => void;
  onDuplicateSession: (autoFillWalletMembers: boolean) => Promise<boolean>;
  onMarkAllAttended: () => void;
  onOpenTeamSplitter: () => void;
  onAddAttendee: (payload: PracticeAttendeePayload & { fullName: string }) => Promise<boolean>;
  onUpdateAttendee: (att: PracticeAttendee, patch: Partial<PracticeAttendeePayload>) => Promise<boolean>;
  onDeleteAttendee: (att: PracticeAttendee) => void;
  onPromoteAttendee: (attendeeId: string, fullName: string) => void;
  onDismissPromote: () => void;
  onNotify: (msg: string, ms?: number) => void;
}

export const PracticeSessionDetail: React.FC<PracticeSessionDetailProps> = React.memo(
  ({
    session, stats, isSuperAdmin, busyAttendeeId, duplicating, markingAllAttended, addingAttendee,
    promoteSuggestion, autocompletePool, squadAvatarMap, squadNationalityMap, findWalletForMember,
    onEnsureAutocomplete, onQuickStatusChange, onEditSession, onDeleteSession, onDuplicateSession,
    onMarkAllAttended, onOpenTeamSplitter, onAddAttendee, onUpdateAttendee, onDeleteAttendee,
    onPromoteAttendee, onDismissPromote, onNotify,
  }) => {
    const [showLessonPlan, setShowLessonPlan] = useState(false);
    const [dupOpen, setDupOpen] = useState(false);
    const [dupAutoFill, setDupAutoFill] = useState(true);
    const [copyingPng, setCopyingPng] = useState(false);
    const [exp, setExp] = useState({ lang: 'vi' as 'vi' | 'en', isFinal: false, time: '15:00', date: '' });
    const [draft, setDraft] = useState(EMPTY_DRAFT);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editForm, setEditForm] = useState({ fullName: '', phone: '', desiredPosition: 'ALL_ROUND' as PracticePosition, note: '' });

    useEffect(() => {
      if (!session) return;
      setExp((e) => ({ ...e, isFinal: false, time: '15:00', date: formatDateDdMmYyyy(session.date) }));
      setDupOpen(false);
      setEditingId(null);
    }, [session?.id, session?.date]);

    const statusOptions = useMemo(() => (isSuperAdmin ? (['OPEN', 'CONFIRMED', 'COMPLETED', 'CANCELLED'] as const) : (['OPEN', 'CONFIRMED'] as const)).map((st) => ({ value: st, label: PRACTICE_STATUS_LABEL[st] })), [isSuperAdmin]);

    const filteredSuggestions = useMemo(() => {
      const q = draft.fullName.trim() || draft.phone.trim();
      if (!q) return autocompletePool.slice(0, 6);
      return autocompletePool
        .map((c) => ({ c, score: matchAndScorePlayer(q, c.fullName, c.phone) }))
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 10)
        .map((x) => x.c);
    }, [draft.fullName, draft.phone, autocompletePool]);

    const matchedDraftWallet = useMemo(() => (draft.fullName.trim() ? findWalletForMember(draft.fullName, draft.phone, null) : null), [draft.fullName, draft.phone, findWalletForMember]);
    const nonWaitlist = useMemo(() => (session?.attendees || []).filter((a) => a.attendanceStatus !== 'WAITLIST'), [session?.attendees]);
    const hasRegistered = useMemo(() => (session?.attendees || []).some((a) => a.attendanceStatus === 'REGISTERED'), [session?.attendees]);

    if (!session || !stats) {
      return (
        <div className="dva-glass-panel rounded-3xl p-8 text-center space-y-3">
          <Users className="w-10 h-10 text-slate-500 mx-auto" />
          <h3 className="text-base font-bold text-white">Chọn hoặc tạo một buổi Basic Practice</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">Quản lý danh sách học viên, tiến độ mở lớp 10 người, thu phí 70k / trừ ví tháng và copy ảnh bảng gửi thẳng vào nhóm Zalo.</p>
        </div>
      );
    }

    const isLocked = session.status === 'COMPLETED' && !isSuperAdmin;
    const resolveMeta = (att: PracticeAttendee) => {
      const norm = normalizePracticeName(att.fullName);
      return {
        matchedW: findWalletForMember(att.fullName, att.phone, att.walletId),
        avatarUrl: squadAvatarMap.get(norm),
        flagCode: att.nationality?.trim().toUpperCase() || squadNationalityMap.get(norm) || '',
        isBusy: busyAttendeeId === att.id,
        isDropped: att.attendanceStatus === 'CANCELLED' || att.attendanceStatus === 'NO_SHOW',
      };
    };

    const handleSubmitQuickAdd = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!draft.fullName.trim() || isLocked) return;
      const ok = await onAddAttendee({
        fullName: draft.fullName.trim(), phone: draft.phone.trim() || null,
        ...(isSuperAdmin && draft.nationality ? { nationality: draft.nationality } : {}),
        desiredPosition: draft.position, paymentStatus: draft.payment, note: draft.note.trim() || null,
        walletId: draft.payment === 'PAID_WALLET' ? matchedDraftWallet?.id || null : null,
      });
      if (ok) { setDraft(EMPTY_DRAFT); setShowSuggestions(false); }
    };

    const handleCopyPng = async () => {
      setCopyingPng(true);
      try {
        const res = await renderPracticeRosterToClipboardPng(session, { lang: exp.lang, isFinalList: exp.isFinal, cutoffTime: exp.time, cutoffDate: exp.date, avatarMap: squadAvatarMap, nationalityMap: squadNationalityMap });
        onNotify(res.mode === 'clipboard' ? 'Đã copy ảnh bảng danh sách! Mở Zalo và nhấn Ctrl+V / Cmd+V để dán ngay.' : `Trình duyệt chặn Clipboard ảnh — đã tự tải file ${res.filename} để gửi Zalo.`, res.mode === 'clipboard' ? 4000 : 4500);
      } catch (e: unknown) { onNotify(e instanceof Error ? e.message : 'Không thể tạo ảnh bảng Zalo.', 4000); }
      finally { setCopyingPng(false); }
    };

    const handleCopyText = async () => {
      try {
        await navigator.clipboard.writeText(formatPracticeRosterZaloText(session, { lang: exp.lang, isFinalList: exp.isFinal, cutoffTime: exp.time, cutoffDate: exp.date }));
        onNotify('Đã copy danh sách dạng văn bản chuẩn Zalo!', 3000);
      } catch { onNotify('Không thể truy cập Clipboard của trình duyệt.', 3500); }
    };

    return (
      <div className="dva-glass-panel rounded-3xl p-4 sm:p-5 space-y-4">
        {/* Session Header & Action Bar */}
        <div className="flex flex-col gap-3 border-b border-white/10 pb-4">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${SESSION_STATUS_BADGE[session.status]}`}>{PRACTICE_STATUS_LABEL[session.status]}</span>
                {isLocked && <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-400/35 flex items-center gap-1"><Lock className="w-3 h-3" /> Buổi đã chốt — Chỉ đọc (ADMIN)</span>}
              </div>
              <h3 className="text-lg sm:text-xl font-bold text-white mt-1.5 break-words">{session.title}</h3>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300 mt-1.5">
                <span className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5 text-orange-400" /> {formatPracticeDateVi(session.date)} ({session.timeSlot})</span>
                <span className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-rose-400" /> {session.courtName}</span>
                {session.coachName && <span className="text-slate-400">Support: {session.coachName}</span>}
                <span className="text-emerald-300 font-semibold">Phí: {formatVnd(session.feePerPerson)}/người</span>
              </div>
            </div>

            <div className="shrink-0 flex flex-wrap items-center gap-2 relative">
              <div className="relative">
                <button type="button" onClick={() => setDupOpen((v) => !v)} aria-label="Nhân bản buổi tập sang tuần sau (+7 ngày)" className="px-3 min-h-[38px] rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-xs font-semibold text-slate-200 whitespace-nowrap flex items-center gap-1.5 cursor-pointer">
                  <CopyPlus className="w-3.5 h-3.5 text-orange-300" /> Nhân bản +7 ngày
                </button>
                {dupOpen && (
                  <div className="absolute right-0 top-full mt-2 z-30 w-72 p-3.5 rounded-2xl bg-[#111520] border border-white/15 shadow-2xl space-y-3">
                    <div className="text-xs font-bold text-white">Nhân bản buổi sang tuần sau (+7 ngày)</div>
                    <label className="flex items-start gap-2 text-[11px] text-slate-300 cursor-pointer">
                      <input type="checkbox" checked={dupAutoFill} onChange={(e) => setDupAutoFill(e.target.checked)} className="mt-0.5 accent-orange-500" />
                      <span>Tự điền sẵn học viên có Ví tháng đủ tiền (tự trừ ví theo giá chuẩn hiện hành)</span>
                    </label>
                    <div className="flex items-center justify-end gap-1.5">
                      <button type="button" onClick={() => setDupOpen(false)} className="px-3 min-h-[36px] rounded-full bg-white/[0.06] text-[11px] font-semibold text-slate-300 cursor-pointer">Hủy</button>
                      <button type="button" disabled={duplicating} onClick={async () => { if (await onDuplicateSession(dupAutoFill)) setDupOpen(false); }} className="px-3.5 min-h-[36px] rounded-full bg-gradient-to-r from-rose-600 to-orange-500 text-[11px] font-bold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-60">
                        {duplicating && <Loader2 className="w-3 h-3 animate-spin" />} Xác nhận tạo
                      </button>
                    </div>
                  </div>
                )}
              </div>
              {!isLocked && (
                <>
                  <GlassSelect ariaLabel="Trạng thái buổi tập" value={session.status} options={statusOptions} onChange={(st) => onQuickStatusChange(session, st)} className="w-40" triggerClassName="text-xs font-semibold" />
                  <button type="button" onClick={() => onEditSession(session)} aria-label="Chỉnh sửa buổi tập" className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 flex items-center justify-center text-slate-200 cursor-pointer"><Edit3 className="w-4 h-4" /></button>
                </>
              )}
              {isSuperAdmin && <button type="button" onClick={() => onDeleteSession(session)} aria-label="Xóa buổi tập" className="w-9 h-9 rounded-full bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 flex items-center justify-center text-rose-300 cursor-pointer"><Trash2 className="w-4 h-4" /></button>}
            </div>
          </div>

          {/* Tier 2: Zalo Export Toolbar */}
          <div className="pt-3.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center p-0.5 rounded-full bg-white/[0.05] border border-white/12 shrink-0" role="group" aria-label="Ngôn ngữ xuất ảnh Zalo">
                {(['vi', 'en'] as const).map((lang) => (
                  <button key={lang} type="button" onClick={() => setExp((e) => ({ ...e, lang }))} aria-pressed={exp.lang === lang} className={`px-2.5 min-h-[36px] rounded-full text-[11px] font-extrabold uppercase whitespace-nowrap shrink-0 transition-colors cursor-pointer ${exp.lang === lang ? 'bg-white text-slate-950' : 'text-slate-400 hover:text-white'}`}>{lang}</button>
                ))}
              </div>
              <div className="inline-flex items-center p-0.5 rounded-full bg-white/[0.05] border border-white/12 shrink-0">
                <button type="button" onClick={() => setExp((e) => ({ ...e, isFinal: false }))} aria-pressed={!exp.isFinal} className={`px-3 min-h-[36px] rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${!exp.isFinal ? 'bg-amber-500/25 text-amber-200 border border-amber-400/40' : 'text-slate-400 hover:text-white'}`}>Đang cập nhật</button>
                <button type="button" onClick={() => setExp((e) => ({ ...e, isFinal: true }))} aria-pressed={exp.isFinal} className={`px-3 min-h-[36px] rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${exp.isFinal ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40' : 'text-slate-400 hover:text-white'}`}>List Final</button>
              </div>
              {!exp.isFinal && (
                <div className="inline-flex items-center gap-1.5">
                  <input type="text" value={exp.time} onChange={(e) => setExp((p) => ({ ...p, time: e.target.value }))} placeholder="15:00" aria-label="Giờ chốt danh sách" className="w-20 px-2.5 min-h-[36px] text-xs text-center dva-glass-input" />
                  <input type="text" value={exp.date} onChange={(e) => setExp((p) => ({ ...p, date: e.target.value }))} placeholder="DD/MM/YYYY" aria-label="Ngày chốt danh sách" className="w-28 px-2.5 min-h-[36px] text-xs text-center dva-glass-input" />
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!isLocked && hasRegistered && (
                <button type="button" disabled={markingAllAttended} onClick={onMarkAllAttended} aria-label="Điểm danh có mặt tất cả học viên đang đăng ký" className="px-3 min-h-[38px] rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-xs font-bold text-emerald-200 whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer disabled:opacity-60">
                  {markingAllAttended ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCheck className="w-3.5 h-3.5" />} Có mặt tất cả
                </button>
              )}
              <button type="button" onClick={onOpenTeamSplitter} aria-label="Chia 2 đội đấu tập cân bằng vị trí" className="px-3 min-h-[38px] rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-xs font-semibold text-slate-200 whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer">
                <Shuffle className="w-3.5 h-3.5 text-orange-300" /> Chia 2 đội
              </button>
              <button type="button" onClick={handleCopyPng} disabled={copyingPng} aria-label="Copy ảnh bảng danh sách gửi Zalo" className="px-3.5 min-h-[38px] rounded-full bg-[#0068FF] hover:bg-[#0057D9] active:bg-[#004BBF] text-white border border-sky-400/35 shadow-[0_6px_18px_rgba(0,104,255,0.35)] transition-colors duration-150 text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-2 cursor-pointer disabled:opacity-60">
                {copyingPng ? <Loader2 className="w-4 h-4 animate-spin" /> : <ZaloIcon />} Copy Ảnh Zalo
              </button>
              <button type="button" onClick={handleCopyText} aria-label="Copy danh sách dạng text gửi Zalo" className="px-3 min-h-[38px] rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-xs font-semibold text-slate-200 whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer">
                <ClipboardCopy className="w-3.5 h-3.5" /> Copy Text
              </button>
            </div>
          </div>

          {/* Class-Opening Progress Bar */}
          <div className={`p-3.5 rounded-2xl border space-y-2 ${stats.isReady ? 'bg-emerald-500/[0.08] border-emerald-400/30' : 'bg-amber-500/[0.08] border-amber-400/30'}`}>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-bold">
                {stats.isReady ? <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" /> : <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />}
                <span className={stats.isReady ? 'text-emerald-200' : 'text-amber-200'}>
                  {stats.activeCount} / {stats.maxPlayers} học viên • Tối thiểu {stats.minPlayers} để mở lớp ({stats.isReady ? `Đủ mở lớp · Còn ${stats.remainingSpots} slot` : `Thiếu ${stats.missingCount} người`})
                </span>
              </div>
              <div className="text-[11px] text-slate-300 font-semibold">
                Đã đóng: {stats.paidCount}/{stats.activeCount} · Thực thu <span className="text-emerald-300">{formatVnd(stats.collectedAmount)}</span> / Dự kiến <span className="text-white">{formatVnd(stats.expectedAmount)}</span>
              </div>
            </div>
            <div className="h-2 rounded-full bg-black/40 overflow-hidden">
              <div className={`h-full rounded-full transition-all duration-300 ${stats.isReady ? 'bg-emerald-400' : 'bg-gradient-to-r from-amber-500 to-orange-400'}`} style={{ width: `${Math.min(100, Math.round((stats.activeCount / stats.minPlayers) * 100))}%` }} />
            </div>
          </div>

          {/* Collapsible Lesson Plan & Equipment */}
          {(session.lessonPlanContent || session.equipmentList || session.notes) && (
            <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-slate-200 flex items-center gap-1.5"><BookOpen className="w-3.5 h-3.5 text-orange-400" /> Giáo án & Dụng cụ chuẩn bị</div>
                <button type="button" onClick={() => setShowLessonPlan((v) => !v)} aria-label={showLessonPlan ? 'Thu gọn chi tiết giáo án' : 'Xem chi tiết giáo án'} className="px-3 min-h-[36px] rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-[11px] font-semibold text-slate-300 cursor-pointer">
                  {showLessonPlan ? 'Thu gọn' : 'Xem chi tiết'}
                </button>
              </div>
              {session.equipmentList && <div className="text-[11px] text-orange-200/90"><span className="font-bold text-slate-400">Dụng cụ: </span>{session.equipmentList}</div>}
              {showLessonPlan && session.lessonPlanContent && <pre className="text-xs text-slate-300 whitespace-pre-wrap font-sans leading-relaxed pt-1 border-t border-white/10">{session.lessonPlanContent}</pre>}
              {showLessonPlan && session.notes && <div className="text-[11px] text-slate-400 pt-1">Ghi chú: {session.notes}</div>}
            </div>
          )}
        </div>

        {/* QUICK-ADD ATTENDEE FORM */}
        {!isLocked && (
          <form onSubmit={handleSubmitQuickAdd} className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-white flex items-center gap-1.5"><UserPlus className="w-3.5 h-3.5 text-orange-400" /> Thêm nhanh học viên vào buổi tập</div>
              {matchedDraftWallet && <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-500/20 text-purple-200 border border-purple-400/35">Ví tháng: {formatVnd(matchedDraftWallet.balance)}</span>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-4 relative">
                <input
                  type="text" required value={draft.fullName}
                  onFocus={() => { onEnsureAutocomplete(); setShowSuggestions(true); }}
                  onBlur={() => setTimeout(() => setShowSuggestions(false), 160)}
                  onChange={(e) => { setDraft((d) => ({ ...d, fullName: e.target.value })); setShowSuggestions(true); }}
                  placeholder="Họ tên / SĐT (gõ không dấu để gợi ý) *" className="w-full px-3 min-h-[38px] text-xs dva-glass-input"
                />
                {showSuggestions && filteredSuggestions.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1 z-30 rounded-2xl bg-[#111520] border border-white/15 shadow-2xl overflow-hidden max-h-56 overflow-y-auto">
                    {filteredSuggestions.map((cand) => (
                      <button
                        key={cand.key} type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          const sqFlag = squadNationalityMap.get(normalizePracticeName(cand.fullName));
                          setDraft((d) => ({
                            ...d, fullName: cand.fullName, phone: cand.phone || d.phone,
                            nationality: sqFlag || d.nationality, position: cand.position, note: cand.note || d.note,
                            payment: cand.walletBalance !== undefined && cand.walletBalance >= session.feePerPerson ? 'PAID_WALLET' : d.payment,
                          }));
                          setShowSuggestions(false);
                        }}
                        className="w-full text-left px-3 py-2 hover:bg-white/[0.08] flex items-center justify-between gap-2 border-b border-white/[0.06] last:border-b-0 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">{cand.fullName}</div>
                          <div className="text-[10px] text-slate-400 truncate">{cand.phone || 'Chưa có SĐT'} · {PRACTICE_POSITION_SHORT[cand.position]} · {cand.source}</div>
                        </div>
                        {cand.walletBalance !== undefined && <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/20 text-purple-200">{formatVnd(cand.walletBalance)}</span>}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="sm:col-span-3"><input type="text" value={draft.phone} onChange={(e) => setDraft((d) => ({ ...d, phone: e.target.value }))} placeholder="SĐT / Zalo" className="w-full px-3 min-h-[38px] text-xs dva-glass-input" /></div>
              <div className="sm:col-span-2"><GlassSelect variant="input" ariaLabel="Vị trí muốn tập" value={draft.position} options={POSITION_OPTIONS} onChange={(position) => setDraft((d) => ({ ...d, position }))} triggerClassName="min-h-[38px] rounded-2xl" /></div>
              <div className="sm:col-span-3"><GlassSelect variant="input" ariaLabel="Trạng thái đóng phí" value={draft.payment} options={PAYMENT_OPTIONS} onChange={(payment) => setDraft((d) => ({ ...d, payment }))} triggerClassName="min-h-[38px] rounded-2xl" /></div>
              <div className={isSuperAdmin ? 'sm:col-span-6' : 'sm:col-span-9'}><input type="text" value={draft.note} onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))} placeholder="Ghi chú kỹ thuật / điểm yếu cần Support kèm (VD: hay lỏng cổ tay khi đệm bước 1)" className="w-full px-3 min-h-[38px] text-xs dva-glass-input" /></div>
              {isSuperAdmin && <div className="sm:col-span-3"><GlassSelect variant="input" ariaLabel="Chọn quốc kỳ học viên" value={draft.nationality} options={FLAG_SELECT_OPTIONS} onChange={(nationality) => setDraft((d) => ({ ...d, nationality }))} triggerClassName="min-h-[38px] rounded-2xl" /></div>}
              <div className="sm:col-span-3">
                <button type="submit" disabled={addingAttendee} className="w-full min-h-[38px] rounded-2xl bg-white text-slate-950 hover:bg-orange-100 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60">
                  {addingAttendee ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-4 h-4" />} Thêm học viên
                </button>
              </div>
            </div>
          </form>
        )}

        {/* 1-TAP WAITLIST PROMOTE BANNER */}
        {promoteSuggestion && !isLocked && (
          <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-400/40 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="text-amber-100 font-semibold">Có 1 suất trống! Đôn học viên dự bị đầu hàng chờ <span className="font-extrabold text-white">{promoteSuggestion.fullName}</span> lên danh sách chính thức?</div>
            <div className="flex items-center gap-1.5">
              <button type="button" disabled={busyAttendeeId === promoteSuggestion.id} onClick={() => onPromoteAttendee(promoteSuggestion.id, promoteSuggestion.fullName)} className="px-3.5 min-h-[36px] rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer">
                <ArrowUpCircle className="w-3.5 h-3.5" /> Đôn lên lớp ngay
              </button>
              <button type="button" onClick={onDismissPromote} aria-label="Ẩn gợi ý đôn dự bị" className="w-9 h-9 rounded-full bg-white/10 text-amber-200 flex items-center justify-center cursor-pointer"><X className="w-3.5 h-3.5" /></button>
            </div>
          </div>
        )}

        {/* ATTENDEES ROSTER LIST */}
        {(session.attendees || []).length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">Chưa có học viên nào đăng ký cho buổi này. Dùng ô phía trên để thêm nhanh.</div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto rounded-2xl border border-white/10">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-white/[0.04] border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="py-2.5 px-3 w-10">#</th><th className="py-2.5 px-2 w-11 text-center">AVT</th><th className="py-2.5 px-2 w-24 text-center">FLAG</th>
                    <th className="py-2.5 px-3">Học viên & Ghi chú kỹ thuật</th><th className="py-2.5 px-3 w-24">Vị trí</th>
                    <th className="py-2.5 px-3 w-40">Phí ({Math.round(session.feePerPerson / 1000)}k)</th><th className="py-2.5 px-3 w-36">Điểm danh</th><th className="py-2.5 px-3 w-24 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-xs">
                  {nonWaitlist.map((att, idx) => {
                    const nearBot = nonWaitlist.length >= 3 && idx >= nonWaitlist.length - 2;
                    const { matchedW, avatarUrl, flagCode, isBusy, isDropped } = resolveMeta(att);
                    const isEditing = editingId === att.id;
                    return (
                      <tr key={att.id} className={`transition-colors ${isDropped ? 'bg-white/[0.015] opacity-70' : 'hover:bg-white/[0.03]'}`}>
                        <td className="py-2.5 px-3 font-bold text-slate-400">{idx + 1}</td>
                        <td className="py-2.5 px-2 text-center">
                          {avatarUrl ? <img src={optimizeCloudinaryUrl(avatarUrl, 'thumb')} alt={att.fullName} loading="lazy" decoding="async" className="w-8 h-8 rounded-full object-cover border border-white/15 mx-auto" /> : <span className="inline-block w-8 h-8 rounded-full border border-dashed border-white/10 mx-auto align-middle" title="Chưa có trong Squad" />}
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          {isSuperAdmin ? (
                            <GlassSelect ariaLabel={`Chọn quốc kỳ cho ${att.fullName}`} disabled={isBusy} value={flagCode} options={FLAG_COMPACT_OPTIONS} dropUp={nearBot} onChange={(val) => onUpdateAttendee(att, { nationality: val || null })} className="w-[88px] mx-auto" triggerClassName="px-2.5 text-[11px] font-bold bg-white/[0.04]" />
                          ) : <FlagChip code={flagCode} />}
                        </td>
                        <td className="py-2.5 px-3">
                          {isEditing ? (
                            <div className="space-y-1.5">
                              <div className="flex gap-1.5">
                                <input type="text" value={editForm.fullName} onChange={(e) => setEditForm((p) => ({ ...p, fullName: e.target.value }))} className="flex-1 px-2.5 py-1.5 text-xs dva-glass-input" placeholder="Họ tên" />
                                <input type="text" value={editForm.phone} onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))} className="w-32 px-2.5 py-1.5 text-xs dva-glass-input" placeholder="SĐT/Zalo" />
                              </div>
                              <input type="text" value={editForm.note} onChange={(e) => setEditForm((p) => ({ ...p, note: e.target.value }))} className="w-full px-2.5 py-1.5 text-xs dva-glass-input" placeholder="Ghi chú kỹ thuật..." />
                            </div>
                          ) : (
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className={`font-bold ${isDropped ? 'line-through text-slate-400' : 'text-white'}`}>{att.fullName}</span>
                                {att.phone && <span className="text-[11px] text-slate-400">{att.phone}</span>}
                                {matchedW && <LowWalletBadge balance={matchedW.balance} sessionFee={session.feePerPerson} />}
                              </div>
                              {att.note && <div className="text-[11px] text-slate-400 mt-0.5">{att.note}</div>}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          {isEditing ? (
                            <GlassSelect variant="input" ariaLabel="Chọn vị trí" value={editForm.desiredPosition} options={POSITION_OPTIONS} dropUp={nearBot} onChange={(desiredPosition) => setEditForm((p) => ({ ...p, desiredPosition }))} />
                          ) : <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-sky-500/15 text-sky-300 border border-sky-400/30">{PRACTICE_POSITION_SHORT[att.desiredPosition]}</span>}
                        </td>
                        <td className="py-2.5 px-3"><GlassSelect ariaLabel={`Trạng thái đóng phí của ${att.fullName}`} disabled={isBusy || isLocked} value={att.paymentStatus} options={PAYMENT_OPTIONS} dropUp={nearBot} onChange={(pm) => onUpdateAttendee(att, { paymentStatus: pm })} triggerClassName={PAYMENT_BADGE[att.paymentStatus]} /></td>
                        <td className="py-2.5 px-3"><GlassSelect ariaLabel={`Điểm danh của ${att.fullName}`} disabled={isBusy || isLocked} value={att.attendanceStatus} options={ATTENDANCE_OPTIONS} dropUp={nearBot} onChange={(st) => onUpdateAttendee(att, { attendanceStatus: st })} triggerClassName={ATTENDANCE_BADGE[att.attendanceStatus]} /></td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center justify-end gap-1.5">
                            {isEditing ? (
                              <>
                                <button type="button" disabled={isBusy} aria-label="Lưu thông tin học viên" onClick={async () => { if (await onUpdateAttendee(att, { fullName: editForm.fullName.trim() || att.fullName, phone: editForm.phone.trim() || null, desiredPosition: editForm.desiredPosition, note: editForm.note.trim() || null })) setEditingId(null); }} className="w-9 h-9 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 flex items-center justify-center cursor-pointer"><Check className="w-4 h-4" /></button>
                                <button type="button" aria-label="Hủy sửa học viên" onClick={() => setEditingId(null)} className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 flex items-center justify-center cursor-pointer"><X className="w-4 h-4" /></button>
                              </>
                            ) : (
                              <>
                                {!isLocked && <button type="button" aria-label={`Sửa thông tin ${att.fullName}`} onClick={() => { setEditingId(att.id); setEditForm({ fullName: att.fullName, phone: att.phone || '', desiredPosition: att.desiredPosition, note: att.note || '' }); }} className="w-9 h-9 rounded-full bg-white/[0.05] hover:bg-white/[0.12] text-slate-300 flex items-center justify-center cursor-pointer"><Edit3 className="w-3.5 h-3.5" /></button>}
                                {isSuperAdmin && <button type="button" disabled={isBusy} aria-label={`Xóa ${att.fullName}`} onClick={() => onDeleteAttendee(att)} className="w-9 h-9 rounded-full bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 flex items-center justify-center cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="md:hidden space-y-2.5">
              {nonWaitlist.map((att, idx) => {
                const { matchedW, avatarUrl, flagCode, isBusy, isDropped } = resolveMeta(att);
                return (
                  <div key={att.id} className={`dva-glass-card rounded-2xl p-3.5 space-y-2.5 ${isDropped ? 'opacity-70' : ''}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[11px] font-bold text-slate-500">#{idx + 1}</span>
                          {avatarUrl && <img src={optimizeCloudinaryUrl(avatarUrl, 'thumb')} alt={att.fullName} loading="lazy" decoding="async" className="w-7 h-7 rounded-full object-cover border border-white/15 shrink-0" />}
                          <FlagChip code={flagCode} compact />
                          <span className={`text-xs font-bold ${isDropped ? 'line-through text-slate-400' : 'text-white'}`}>{att.fullName}</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/15 text-sky-300">{PRACTICE_POSITION_SHORT[att.desiredPosition]}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-slate-400">
                          {att.phone && <span>{att.phone}</span>}
                          {matchedW && <LowWalletBadge balance={matchedW.balance} sessionFee={session.feePerPerson} />}
                        </div>
                        {att.note && <div className="text-[11px] text-slate-400 mt-1">{att.note}</div>}
                      </div>
                      {isSuperAdmin && <button type="button" disabled={isBusy} aria-label={`Xóa ${att.fullName}`} onClick={() => onDeleteAttendee(att)} className="w-9 h-9 shrink-0 rounded-full bg-rose-500/15 text-rose-300 flex items-center justify-center cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <GlassSelect ariaLabel={`Thu phí ${att.fullName}`} disabled={isBusy || isLocked} value={att.paymentStatus} options={PAYMENT_OPTIONS} onChange={(pm) => onUpdateAttendee(att, { paymentStatus: pm })} triggerClassName={PAYMENT_BADGE[att.paymentStatus]} />
                      <GlassSelect ariaLabel={`Điểm danh ${att.fullName}`} disabled={isBusy || isLocked} value={att.attendanceStatus} options={ATTENDANCE_OPTIONS} onChange={(st) => onUpdateAttendee(att, { attendanceStatus: st })} triggerClassName={ATTENDANCE_BADGE[att.attendanceStatus]} />
                    </div>
                  </div>
                );
              })}
            </div>

            {stats.waitlistAttendees.length > 0 && (
              <div className="pt-3 border-t border-white/10 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-amber-300">Danh sách Dự bị / Waitlist ({stats.waitlistAttendees.length})</span>
                  <span className="text-[11px] text-slate-400">Chưa tính vào sĩ số chính thức & chưa trừ ví</span>
                </div>
                <div className="space-y-2">
                  {stats.waitlistAttendees.map((att, wIdx) => {
                    const { matchedW, avatarUrl, isBusy } = resolveMeta(att);
                    return (
                      <div key={att.id} className="dva-glass-card rounded-2xl px-3.5 py-2.5 border-amber-400/25 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/20 text-amber-200 border border-amber-400/40 shrink-0">DỰ BỊ #{wIdx + 1}</span>
                          {avatarUrl && <img src={optimizeCloudinaryUrl(avatarUrl, 'thumb')} alt={att.fullName} loading="lazy" decoding="async" className="w-7 h-7 rounded-full object-cover border border-white/15 shrink-0" />}
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-white truncate">{att.fullName}</span>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/15 text-sky-300">{PRACTICE_POSITION_SHORT[att.desiredPosition]}</span>
                              {matchedW && <LowWalletBadge balance={matchedW.balance} sessionFee={session.feePerPerson} />}
                            </div>
                            {(att.phone || att.note) && <div className="text-[11px] text-slate-400 truncate">{[att.phone, att.note].filter(Boolean).join(' · ')}</div>}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {!isLocked && <button type="button" disabled={isBusy} onClick={() => onPromoteAttendee(att.id, att.fullName)} className="px-3 min-h-[36px] rounded-full bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-[11px] font-bold text-amber-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-60"><ArrowUpCircle className="w-3.5 h-3.5" /> Đôn lên lớp</button>}
                          {isSuperAdmin && <button type="button" disabled={isBusy} aria-label={`Xóa dự bị ${att.fullName}`} onClick={() => onDeleteAttendee(att)} className="w-9 h-9 rounded-full bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 flex items-center justify-center cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    );
  }
);
