import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, BookOpen, Calendar, Check, Edit3, Plus, Wallet, X } from 'lucide-react';
import type {
  MemberApplication, Player, PracticeAttendee, PracticeAttendeePayload, PracticeDrillTemplate,
  PracticeDrillTemplatePayload, PracticeMemberWallet, PracticeSession, PracticeSessionPayload,
  PracticeSessionStatus, PracticeWalletCreatePayload,
} from '../../../types';
import { memberService, playerService, practiceService } from '../../../services/api';
import { buildPracticeMemberKey, buildPracticeNameKey, normalizePracticeName } from '../../../shared/practiceKey';
import { useAdminDashboard } from '../context/AdminDashboardContext';
import { PRACTICE_STATUS_LABEL, type SessionStats, computeSessionStats, formatPracticeDateVi, formatVnd } from '../components/practice/practiceExport';
import {
  MemberTechNotesModal, SessionFormModal, TeamSplitterModal, TemplateFormModal,
  WalletCreateModal, WalletLedgerModal, WalletTopupModal,
} from '../components/practice/PracticeModals';
import { PracticeSessionDetail, PracticeSessionRail } from '../components/practice/PracticeSessionDetail';
import { PracticeTemplatesView } from '../components/practice/PracticeTemplatesView';
import { PracticeStatsView } from '../components/practice/PracticeStatsView';
import { type PracticeSubTab, buildAutocompletePool, computeMemberStats } from '../components/practice/practiceUi';

const errMsg = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);

export const PracticeTab: React.FC = () => {
  const { isSuperAdmin, data: { players: ctxPlayers, applications: ctxApplications, courtsList }, notify } = useAdminDashboard();

  const [subTab, setSubTab] = useState<PracticeSubTab>('SESSIONS');
  const [sessions, setSessions] = useState<PracticeSession[]>([]);
  const [defaultPracticeFee, setDefaultPracticeFee] = useState(70000);
  const [editingDefaultFee, setEditingDefaultFee] = useState(false);
  const [draftDefaultFee, setDraftDefaultFee] = useState(70000);
  const [templates, setTemplates] = useState<PracticeDrillTemplate[]>([]);
  const [wallets, setWallets] = useState<PracticeMemberWallet[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyAttendeeId, setBusyAttendeeId] = useState<string | null>(null);
  const [duplicating, setDuplicating] = useState(false);
  const [markingAllAttended, setMarkingAllAttended] = useState(false);
  const [addingAttendee, setAddingAttendee] = useState(false);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [promoteSuggestion, setPromoteSuggestion] = useState<{ id: string; fullName: string } | null>(null);

  const [extraPlayers, setExtraPlayers] = useState<Player[]>([]);
  const [extraApps, setExtraApps] = useState<MemberApplication[]>([]);
  const hydratedRef = useRef(false);

  // Modals
  const [sessionModalOpen, setSessionModalOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<PracticeSession | null>(null);
  const [initialTemplate, setInitialTemplate] = useState<PracticeDrillTemplate | null>(null);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<PracticeDrillTemplate | null>(null);
  const [walletCreateOpen, setWalletCreateOpen] = useState(false);
  const [walletPrefill, setWalletPrefill] = useState<{ fullName?: string; phone?: string | null } | null>(null);
  const [topupWallet, setTopupWallet] = useState<PracticeMemberWallet | null>(null);
  const [teamSplitterOpen, setTeamSplitterOpen] = useState(false);
  const [ledgerWallet, setLedgerWallet] = useState<PracticeMemberWallet | null>(null);
  const [techNotesMember, setTechNotesMember] = useState<{ fullName: string; phone?: string; walletId?: string | null } | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.all([practiceService.getSessions(), practiceService.getTemplates(), practiceService.getWallets()])
      .then(([sessRes, tplRes, walletRes]) => {
        if (!alive) return;
        const list = Array.isArray(sessRes?.sessions) ? sessRes.sessions : [];
        const fee = typeof sessRes?.defaultPracticeFee === 'number' ? sessRes.defaultPracticeFee : 70000;
        setSessions(list); setDefaultPracticeFee(fee); setDraftDefaultFee(fee);
        setTemplates(Array.isArray(tplRes) ? tplRes : []);
        setWallets(Array.isArray(walletRes) ? walletRes : []);
        setSelectedSessionId((prev) => prev && list.some((s) => s.id === prev) ? prev : (list.find((s) => s.status === 'OPEN' || s.status === 'CONFIRMED') || list[0])?.id || null);
      })
      .catch((e: unknown) => { if (alive) notify(errMsg(e, 'Không thể tải dữ liệu Practice.'), 4000); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [notify]);

  useEffect(() => {
    if (ctxPlayers.length > 0 || extraPlayers.length > 0) return;
    void playerService.getPlayers().then((rows) => { if (Array.isArray(rows)) setExtraPlayers(rows); }).catch(() => {});
  }, [ctxPlayers.length, extraPlayers.length]);

  const ensureAutocompletePools = useCallback(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;
    if (ctxPlayers.length === 0) void playerService.getPlayers().then((r) => Array.isArray(r) && setExtraPlayers(r)).catch(() => {});
    if (ctxApplications.length === 0) void memberService.getApplications().then((r) => Array.isArray(r) && setExtraApps(r)).catch(() => {});
  }, [ctxPlayers.length, ctxApplications.length]);

  const allPlayers = ctxPlayers.length > 0 ? ctxPlayers : extraPlayers;
  const allApps = ctxApplications.length > 0 ? ctxApplications : extraApps;

  const { squadAvatarMap, squadNationalityMap } = useMemo(() => {
    const avatarMap = new Map<string, string>(), nationalityMap = new Map<string, string>();
    for (const p of allPlayers) {
      const key = normalizePracticeName(p.fullName);
      if (!key) continue;
      if (p.avatarUrl?.trim() && !avatarMap.has(key)) avatarMap.set(key, p.avatarUrl.trim());
      if (p.countryCode?.trim() && !nationalityMap.has(key)) nationalityMap.set(key, p.countryCode.trim().toUpperCase());
    }
    return { squadAvatarMap: avatarMap, squadNationalityMap: nationalityMap };
  }, [allPlayers]);

  const walletLookup = useMemo(() => {
    const byId = new Map<string, PracticeMemberWallet>(), byKey = new Map<string, PracticeMemberWallet>(), byName = new Map<string, PracticeMemberWallet>();
    for (const w of wallets) {
      byId.set(w.id, w); byKey.set(w.memberKey, w);
      const nk = buildPracticeNameKey(w.fullName);
      if (!byName.has(nk) || byName.get(nk)!.balance < w.balance) byName.set(nk, w);
    }
    return { byId, byKey, byName };
  }, [wallets]);

  const findWalletForMember = useCallback(
    (fullName?: string | null, phone?: string | null, walletId?: string | null): PracticeMemberWallet | null => {
      if (walletId && walletLookup.byId.has(walletId)) return walletLookup.byId.get(walletId)!;
      const pk = buildPracticeMemberKey(fullName, phone);
      if (walletLookup.byKey.has(pk)) return walletLookup.byKey.get(pk)!;
      const nk = buildPracticeNameKey(fullName);
      return walletLookup.byKey.get(nk) || walletLookup.byName.get(nk) || null;
    },
    [walletLookup]
  );

  const upsertWallet = useCallback((w: PracticeMemberWallet | null | undefined) => {
    if (!w) return;
    setWallets((prev) => (prev.some((x) => x.id === w.id) ? prev.map((x) => (x.id === w.id ? w : x)) : [w, ...prev]).sort((a, b) => b.balance - a.balance || a.fullName.localeCompare(b.fullName, 'vi')));
  }, []);

  const { upcomingSessions, historySessions, sessionStatsMap } = useMemo(() => {
    const upcoming: PracticeSession[] = [], history: PracticeSession[] = [], map = new Map<string, SessionStats>();
    for (const s of sessions) {
      map.set(s.id, computeSessionStats(s));
      (s.status === 'OPEN' || s.status === 'CONFIRMED' ? upcoming : history).push(s);
    }
    upcoming.sort((a, b) => a.date.localeCompare(b.date));
    history.sort((a, b) => b.date.localeCompare(a.date));
    return { upcomingSessions: upcoming, historySessions: history, sessionStatsMap: map };
  }, [sessions]);

  const selectedSession = useMemo(() => sessions.find((s) => s.id === selectedSessionId) || upcomingSessions[0] || historySessions[0] || null, [sessions, selectedSessionId, upcomingSessions, historySessions]);
  const selectedStats = selectedSession ? sessionStatsMap.get(selectedSession.id) ?? null : null;
  useEffect(() => { setPromoteSuggestion(null); }, [selectedSession?.id]);

  const autocompletePool = useMemo(() => buildAutocompletePool(wallets, sessions, allPlayers, allApps, findWalletForMember), [wallets, sessions, allPlayers, allApps, findWalletForMember]);
  const memberStats = useMemo(() => computeMemberStats(sessions, wallets, findWalletForMember), [sessions, wallets, findWalletForMember]);
  const totalWalletBalance = useMemo(() => wallets.reduce((s, w) => s + (Number(w.balance) || 0), 0), [wallets]);
  const totalUnpaidDebt = useMemo(() => memberStats.reduce((s, m) => s + m.unpaidAmount, 0), [memberStats]);
  const courtSuggestions = useMemo(() => courtsList.map((c) => (c.address ? `${c.name} - ${c.address}` : c.name)), [courtsList]);

  const patchAttendees = useCallback((sessionId: string, updater: (list: PracticeAttendee[]) => PracticeAttendee[]) => {
    setSessions((prev) => prev.map((s) => (s.id === sessionId ? { ...s, attendees: updater(s.attendees || []) } : s)));
  }, []);

  // Mutation handlers
  const handleSaveDefaultFee = async () => {
    setSaving(true);
    try {
      const res = await practiceService.updateSettings(Math.max(0, Math.round(Number(draftDefaultFee) || 0)));
      setDefaultPracticeFee(res.defaultPracticeFee); setDraftDefaultFee(res.defaultPracticeFee); setEditingDefaultFee(false);
      notify(`Đã cập nhật phí chuẩn thành ${formatVnd(res.defaultPracticeFee)}/buổi.`, 3500);
    } catch (e: unknown) { notify(errMsg(e, 'Không thể cập nhật phí chuẩn.'), 4000); }
    finally { setSaving(false); }
  };

  const handleSaveSession = useCallback(async (payload: PracticeSessionPayload) => {
    setSaving(true);
    try {
      if (editingSession) {
        const u = await practiceService.updateSession(editingSession.id, payload);
        setSessions((prev) => prev.map((s) => (s.id === u.id ? u : s)));
        notify(`Đã cập nhật buổi tập "${u.title}".`, 3000);
      } else {
        const c = await practiceService.createSession(payload);
        setSessions((prev) => [c, ...prev]); setSelectedSessionId(c.id); setSubTab('SESSIONS');
        notify(`Đã tạo buổi tập mới "${c.title}".`, 3000);
      }
      setSessionModalOpen(false); setEditingSession(null); setInitialTemplate(null);
    } catch (e: unknown) { notify(errMsg(e, 'Lỗi lưu buổi tập.'), 4500); }
    finally { setSaving(false); }
  }, [editingSession, notify]);

  const handleQuickStatusChange = useCallback(async (session: PracticeSession, nextStatus: PracticeSessionStatus) => {
    if (session.status === nextStatus) return;
    try {
      const u = await practiceService.updateSession(session.id, { status: nextStatus });
      setSessions((prev) => prev.map((s) => (s.id === u.id ? u : s)));
      notify(`Đã chuyển buổi "${session.title}" sang ${PRACTICE_STATUS_LABEL[nextStatus]}.`, 3000);
    } catch (e: unknown) { notify(errMsg(e, 'Không thể đổi trạng thái buổi tập.'), 4000); }
  }, [notify]);

  const handleDuplicateSession = useCallback(async (autoFillWalletMembers: boolean) => {
    if (!selectedSession) return false;
    setDuplicating(true);
    try {
      const res = await practiceService.duplicateSession(selectedSession.id, { autoFillWalletMembers });
      setSessions((prev) => [res.session, ...prev]);
      for (const w of res.wallets || []) upsertWallet(w);
      setSelectedSessionId(res.session.id);
      notify(res.autoFilledCount > 0 ? `Đã nhân bản buổi sang ${formatPracticeDateVi(res.session.date)} & tự điền ${res.autoFilledCount} học viên có ví tháng.` : `Đã nhân bản buổi sang ${formatPracticeDateVi(res.session.date)}.`, 4000);
      return true;
    } catch (e: unknown) { notify(errMsg(e, 'Không thể nhân bản buổi tập.'), 4500); return false; }
    finally { setDuplicating(false); }
  }, [selectedSession, upsertWallet, notify]);

  const handleMarkAllAttended = useCallback(async () => {
    if (!selectedSession || (selectedSession.status === 'COMPLETED' && !isSuperAdmin)) return;
    setMarkingAllAttended(true);
    try {
      const res = await practiceService.markAllAttended(selectedSession.id);
      setSessions((prev) => prev.map((s) => (s.id === res.session.id ? res.session : s)));
      notify(`Đã điểm danh có mặt cho ${res.updatedCount} học viên.`, 3000);
    } catch (e: unknown) { notify(errMsg(e, 'Không thể điểm danh hàng loạt.'), 4000); }
    finally { setMarkingAllAttended(false); }
  }, [selectedSession, isSuperAdmin, notify]);

  const handleDeleteSession = useCallback(async (session: PracticeSession) => {
    if (!isSuperAdmin || !window.confirm(`Xóa vĩnh viễn buổi tập "${session.title}" (${formatPracticeDateVi(session.date)}) cùng toàn bộ danh sách điểm danh?`)) return;
    try {
      await practiceService.deleteSession(session.id);
      setSessions((prev) => { const rem = prev.filter((s) => s.id !== session.id); setSelectedSessionId((c) => (c === session.id ? rem[0]?.id || null : c)); return rem; });
      void practiceService.getWallets().then((w) => Array.isArray(w) && setWallets(w)).catch(() => {});
      notify(`Đã xóa buổi tập "${session.title}".`, 3000);
    } catch (e: unknown) { notify(errMsg(e, 'Lỗi xóa buổi tập.'), 4000); }
  }, [isSuperAdmin, notify]);

  const handleAddAttendee = useCallback(async (payload: PracticeAttendeePayload & { fullName: string }) => {
    if (!selectedSession) return false;
    setAddingAttendee(true);
    try {
      const res = await practiceService.addAttendee(selectedSession.id, payload);
      patchAttendees(selectedSession.id, (list) => [...list, res.attendee]);
      upsertWallet(res.wallet);
      notify(res.autoWaitlisted ? `Lớp đã đủ ${selectedSession.maxPlayers ?? 14} người — đã xếp ${res.attendee.fullName} vào Danh sách Dự bị (WAITLIST).` : res.attendee.paymentStatus === 'PAID_WALLET' ? `Đã thêm ${res.attendee.fullName} & trừ ${formatVnd(res.attendee.walletChargedAmount)} từ ví tháng.` : `Đã thêm học viên ${res.attendee.fullName}.`, 3800);
      return true;
    } catch (e: unknown) { notify(errMsg(e, 'Không thể thêm học viên.'), 4500); return false; }
    finally { setAddingAttendee(false); }
  }, [selectedSession, patchAttendees, upsertWallet, notify]);

  const handleUpdateAttendee = useCallback(async (att: PracticeAttendee, patch: Partial<PracticeAttendeePayload>) => {
    setBusyAttendeeId(att.id);
    try {
      const mw = patch.paymentStatus === 'PAID_WALLET' ? findWalletForMember(patch.fullName ?? att.fullName, patch.phone ?? att.phone, att.walletId) : null;
      const res = await practiceService.updateAttendee(att.id, { ...patch, ...(patch.paymentStatus === 'PAID_WALLET' && mw ? { walletId: mw.id } : {}) });
      patchAttendees(att.sessionId, (list) => list.map((a) => (a.id === att.id ? res.attendee : a)));
      upsertWallet(res.wallet);
      if (res.suggestedWaitlist) setPromoteSuggestion(res.suggestedWaitlist);
      if (patch.paymentStatus === 'PAID_WALLET') notify(`Đã trừ ví tháng ${formatVnd(res.attendee.walletChargedAmount)} của ${att.fullName} (còn ${formatVnd(res.wallet?.balance ?? 0)}).`, 3500);
      else if (att.paymentStatus === 'PAID_WALLET' && res.attendee.paymentStatus !== 'PAID_WALLET') notify(`Đã hoàn ${formatVnd(att.walletChargedAmount)} về ví tháng của ${att.fullName}.`, 3500);
      return true;
    } catch (e: unknown) { notify(errMsg(e, 'Không thể cập nhật học viên.'), 4500); return false; }
    finally { setBusyAttendeeId(null); }
  }, [findWalletForMember, patchAttendees, upsertWallet, notify]);

  const handlePromoteAttendee = useCallback(async (attendeeId: string, fullName: string) => {
    setBusyAttendeeId(attendeeId);
    try {
      const res = await practiceService.promoteAttendee(attendeeId);
      patchAttendees(res.attendee.sessionId, (list) => list.map((a) => (a.id === attendeeId ? res.attendee : a)));
      setPromoteSuggestion(null);
      notify(`Đã đôn ${fullName} từ Dự bị lên danh sách chính thức!`, 3500);
    } catch (e: unknown) { notify(errMsg(e, 'Không thể đôn học viên dự bị.'), 4500); }
    finally { setBusyAttendeeId(null); }
  }, [patchAttendees, notify]);

  const handleDeleteAttendee = useCallback(async (att: PracticeAttendee) => {
    if (!isSuperAdmin || !window.confirm(`Xóa học viên "${att.fullName}" khỏi buổi tập này?`)) return;
    setBusyAttendeeId(att.id);
    try {
      const res = await practiceService.deleteAttendee(att.id);
      patchAttendees(att.sessionId, (list) => list.filter((a) => a.id !== att.id));
      upsertWallet(res.wallet);
      notify(res.wallet ? `Đã xóa ${att.fullName} & hoàn ${formatVnd(att.walletChargedAmount)} về ví tháng.` : `Đã xóa ${att.fullName} khỏi danh sách.`, 3000);
    } catch (e: unknown) { notify(errMsg(e, 'Lỗi xóa học viên.'), 4000); }
    finally { setBusyAttendeeId(null); }
  }, [isSuperAdmin, patchAttendees, upsertWallet, notify]);

  const handleSaveTemplate = useCallback(async (payload: PracticeDrillTemplatePayload) => {
    setSaving(true);
    try {
      if (editingTemplate) {
        const u = await practiceService.updateTemplate(editingTemplate.id, payload);
        setTemplates((prev) => prev.map((t) => (t.id === u.id ? u : t)));
        notify(`Đã cập nhật giáo án "${u.title}".`, 3000);
      } else {
        const c = await practiceService.createTemplate(payload);
        setTemplates((prev) => [...prev, c]);
        notify(`Đã thêm giáo án mẫu "${c.title}".`, 3000);
      }
      setTemplateModalOpen(false); setEditingTemplate(null);
    } catch (e: unknown) { notify(errMsg(e, 'Lỗi lưu giáo án mẫu.'), 4000); }
    finally { setSaving(false); }
  }, [editingTemplate, notify]);

  const handleDeleteTemplate = useCallback(async (tpl: PracticeDrillTemplate) => {
    if (!isSuperAdmin || !window.confirm(`Xóa giáo án mẫu "${tpl.title}"? (Các buổi tập đã tạo không bị ảnh hưởng)`)) return;
    try { await practiceService.deleteTemplate(tpl.id); setTemplates((p) => p.filter((t) => t.id !== tpl.id)); notify(`Đã xóa giáo án mẫu "${tpl.title}".`, 3000); }
    catch (e: unknown) { notify(errMsg(e, 'Lỗi xóa giáo án mẫu.'), 4000); }
  }, [isSuperAdmin, notify]);

  const handleCreateWallet = useCallback(async (payload: PracticeWalletCreatePayload) => {
    setSaving(true);
    try {
      const c = await practiceService.createWallet(payload);
      upsertWallet(c); setWalletCreateOpen(false); setWalletPrefill(null);
      notify(`Đã tạo ví tháng cho ${c.fullName} (số dư ${formatVnd(c.balance)}).`, 3500);
    } catch (e: unknown) { notify(errMsg(e, 'Không thể tạo ví học viên.'), 4500); }
    finally { setSaving(false); }
  }, [upsertWallet, notify]);

  const handleTopupWallet = useCallback(async (id: string, amount: number, notes?: string | null) => {
    setSaving(true);
    try {
      const u = await practiceService.topupWallet(id, { amount, notes });
      upsertWallet(u); setTopupWallet(null);
      notify(`Đã cập nhật ví ${u.fullName} (${amount > 0 ? `+${formatVnd(amount)}` : formatVnd(amount)}) · Số dư mới: ${formatVnd(u.balance)}.`, 4000);
    } catch (e: unknown) { notify(errMsg(e, 'Không thể nạp tiền vào ví.'), 4500); }
    finally { setSaving(false); }
  }, [upsertWallet, notify]);

  const handleDeleteWallet = useCallback(async (w: PracticeMemberWallet) => {
    if (!isSuperAdmin || !window.confirm(`Xóa ví tháng của "${w.fullName}"?`)) return;
    try { await practiceService.deleteWallet(w.id); setWallets((p) => p.filter((x) => x.id !== w.id)); notify(`Đã xóa ví của ${w.fullName}.`, 3000); }
    catch (e: unknown) { notify(errMsg(e, 'Không thể xóa ví.'), 4500); }
  }, [isSuperAdmin, notify]);

  const openNewSession = useCallback((tpl: PracticeDrillTemplate | null = null) => { setEditingSession(null); setInitialTemplate(tpl); setSessionModalOpen(true); }, []);
  const openEditSession = useCallback((sess: PracticeSession) => { setEditingSession(sess); setInitialTemplate(null); setSessionModalOpen(true); }, []);
  const openCreateWallet = useCallback((prefill: { fullName?: string; phone?: string | null } | null) => { setWalletPrefill(prefill); setWalletCreateOpen(true); }, []);

  if (loading) {
    return (
      <div className="dva-glass-panel rounded-3xl p-6 space-y-4">
        <div className="dva-skeleton-bar h-6 w-56" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">{[0, 1, 2].map((i) => <div key={i} className="dva-skeleton h-28 rounded-2xl" />)}</div>
      </div>
    );
  }

  return (
    <div className="space-y-5 dva-content-reveal">
      {/* TOP HEADER, 3 SUB-TABS & KPI STRIP */}
      <div className="dva-glass-panel rounded-3xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold tracking-wider uppercase bg-orange-500/20 text-orange-300 border border-orange-400/35">DVA PRACTICE</span>
              {editingDefaultFee && isSuperAdmin ? (
                <div className="flex items-center gap-1.5">
                  <input type="number" min={0} max={5000000} step={5000} aria-label="Phí chuẩn mới (VNĐ)" value={draftDefaultFee} onChange={(e) => setDraftDefaultFee(Number(e.target.value))} className="w-28 px-2.5 min-h-[36px] text-xs dva-glass-input" />
                  <button type="button" disabled={saving} onClick={handleSaveDefaultFee} aria-label="Lưu phí chuẩn" className="w-9 h-9 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 flex items-center justify-center cursor-pointer"><Check className="w-4 h-4" /></button>
                  <button type="button" onClick={() => { setEditingDefaultFee(false); setDraftDefaultFee(defaultPracticeFee); }} aria-label="Hủy đổi phí chuẩn" className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 flex items-center justify-center cursor-pointer"><X className="w-4 h-4" /></button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <span className="dva-glass-pill px-3 py-1 text-[11px] font-bold text-emerald-200">Phí chuẩn: {formatVnd(defaultPracticeFee)} / buổi</span>
                  {isSuperAdmin && <button type="button" onClick={() => { setDraftDefaultFee(defaultPracticeFee); setEditingDefaultFee(true); }} aria-label="Đổi phí mặc định mỗi buổi" className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-slate-200 flex items-center justify-center cursor-pointer"><Edit3 className="w-3.5 h-3.5" /></button>}
                </div>
              )}
              <span className="text-[11px] text-slate-400">17:30 – 19:00 · Tối thiểu 10 học viên/buổi</span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-white mt-1">Basic Training & Quản Lý Buổi Tập</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isSuperAdmin && <button type="button" onClick={() => openCreateWallet(null)} className="px-3.5 min-h-[38px] rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-xs font-bold text-emerald-200 flex items-center gap-1.5 cursor-pointer"><Wallet className="w-3.5 h-3.5" /> + Tạo ví tháng</button>}
            <button type="button" onClick={() => openNewSession(null)} className="px-4 min-h-[38px] rounded-full bg-gradient-to-r from-rose-600 to-orange-500 hover:brightness-110 text-xs font-bold text-white shadow-lg shadow-orange-950/50 flex items-center gap-1.5 cursor-pointer"><Plus className="w-4 h-4" /> Tạo buổi tập</button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/10">
          {([
            { id: 'SESSIONS', label: 'Lịch & Lịch sử buổi tập', count: sessions.length, icon: Calendar },
            { id: 'TEMPLATES', label: 'Kho giáo án mẫu', count: templates.length, icon: BookOpen },
            { id: 'STATS', label: 'Thống kê & Ví học viên', count: memberStats.length, icon: BarChart3 },
          ] as const).map(({ id, label, count, icon: Icon }) => {
            const active = subTab === id;
            return (
              <button key={id} type="button" onClick={() => setSubTab(id)} className={`px-3.5 min-h-[38px] rounded-full text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer ${active ? 'bg-white text-slate-950 shadow-md' : 'bg-white/[0.04] text-slate-300 border border-white/10 hover:bg-white/[0.08] hover:text-white'}`}>
                <Icon className="w-3.5 h-3.5" /><span>{label}</span>
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${active ? 'bg-slate-900/15 text-slate-900' : 'bg-white/10 text-slate-300'}`}>{count}</span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
          <div className="dva-glass-card rounded-2xl p-3.5"><div className="text-[11px] text-slate-400">Buổi sắp tới</div><div className="text-lg font-extrabold text-white mt-0.5">{upcomingSessions.length}</div><div className="text-[11px] text-slate-500 mt-0.5">{historySessions.length} buổi trong lịch sử</div></div>
          <div className="dva-glass-card rounded-2xl p-3.5">
            <div className="text-[11px] text-slate-400">Sĩ số buổi đang xem</div>
            <div className="text-lg font-extrabold text-white mt-0.5">{selectedStats ? `${selectedStats.activeCount} / ${selectedStats.maxPlayers}` : '—'}</div>
            <div className={`text-[11px] font-semibold mt-0.5 ${selectedStats?.isReady ? 'text-emerald-300' : 'text-amber-300'}`}>
              {selectedStats ? (selectedStats.isReady ? `Đủ mở lớp (Min ${selectedStats.minPlayers}) · Trống ${selectedStats.remainingSpots}` : `Tối thiểu ${selectedStats.minPlayers} · Thiếu ${selectedStats.missingCount}`) : 'Chưa có buổi tập'}
            </div>
          </div>
          <div className="dva-glass-card rounded-2xl p-3.5"><div className="text-[11px] text-slate-400">Thực thu buổi đang xem</div><div className="text-lg font-extrabold text-emerald-300 mt-0.5">{selectedStats ? formatVnd(selectedStats.collectedAmount) : '0đ'}</div><div className="text-[11px] text-slate-400 mt-0.5">Dự kiến {selectedStats ? formatVnd(selectedStats.expectedAmount) : '0đ'}</div></div>
          <div className="dva-glass-card rounded-2xl p-3.5"><div className="text-[11px] text-slate-400">Tổng quỹ Ví tháng</div><div className="text-lg font-extrabold text-purple-200 mt-0.5">{formatVnd(totalWalletBalance)}</div><div className="text-[11px] text-amber-300 mt-0.5">Đang nợ phí: {formatVnd(totalUnpaidDebt)}</div></div>
        </div>
      </div>

      {/* SUB-TAB 1: SESSIONS */}
      {subTab === 'SESSIONS' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <PracticeSessionRail
            upcomingSessions={upcomingSessions} historySessions={historySessions}
            sessionStatsMap={sessionStatsMap} selectedSessionId={selectedSession?.id ?? null}
            onSelectSession={setSelectedSessionId} onCreateSession={() => openNewSession(null)}
          />
          <div className="xl:col-span-8 space-y-4">
            <PracticeSessionDetail
              session={selectedSession} stats={selectedStats} isSuperAdmin={isSuperAdmin} busyAttendeeId={busyAttendeeId}
              duplicating={duplicating} markingAllAttended={markingAllAttended} addingAttendee={addingAttendee}
              promoteSuggestion={promoteSuggestion} autocompletePool={autocompletePool} squadAvatarMap={squadAvatarMap}
              squadNationalityMap={squadNationalityMap} findWalletForMember={findWalletForMember}
              onEnsureAutocomplete={ensureAutocompletePools} onQuickStatusChange={handleQuickStatusChange}
              onEditSession={openEditSession} onDeleteSession={handleDeleteSession} onDuplicateSession={handleDuplicateSession}
              onMarkAllAttended={handleMarkAllAttended} onOpenTeamSplitter={() => setTeamSplitterOpen(true)}
              onAddAttendee={handleAddAttendee} onUpdateAttendee={handleUpdateAttendee} onDeleteAttendee={handleDeleteAttendee}
              onPromoteAttendee={handlePromoteAttendee} onDismissPromote={() => setPromoteSuggestion(null)} onNotify={notify}
            />
          </div>
        </div>
      )}

      {subTab === 'TEMPLATES' && (
        <PracticeTemplatesView templates={templates} isSuperAdmin={isSuperAdmin} onAddTemplate={() => { setEditingTemplate(null); setTemplateModalOpen(true); }} onEditTemplate={(t) => { setEditingTemplate(t); setTemplateModalOpen(true); }} onDeleteTemplate={handleDeleteTemplate} onApplyTemplate={openNewSession} />
      )}

      {subTab === 'STATS' && (
        <PracticeStatsView sessions={sessions} memberStats={memberStats} defaultPracticeFee={defaultPracticeFee} isSuperAdmin={isSuperAdmin} onOpenCreateWallet={openCreateWallet} onOpenTopupWallet={setTopupWallet} onOpenLedgerWallet={setLedgerWallet} onOpenTechNotes={setTechNotesMember} onDeleteWallet={handleDeleteWallet} />
      )}

      {/* MODALS */}
      <SessionFormModal open={sessionModalOpen} editing={editingSession} initialTemplate={initialTemplate} templates={templates} courtSuggestions={courtSuggestions} defaultPracticeFee={defaultPracticeFee} isSuperAdmin={isSuperAdmin} saving={saving} onClose={() => { setSessionModalOpen(false); setEditingSession(null); setInitialTemplate(null); }} onSubmit={handleSaveSession} />
      {isSuperAdmin && (
        <>
          <TemplateFormModal open={templateModalOpen} editing={editingTemplate} saving={saving} onClose={() => { setTemplateModalOpen(false); setEditingTemplate(null); }} onSubmit={handleSaveTemplate} />
          <WalletCreateModal open={walletCreateOpen} prefill={walletPrefill} saving={saving} onClose={() => { setWalletCreateOpen(false); setWalletPrefill(null); }} onSubmit={handleCreateWallet} />
          <WalletTopupModal wallet={topupWallet} saving={saving} onClose={() => setTopupWallet(null)} onSubmit={handleTopupWallet} />
        </>
      )}
      <TeamSplitterModal open={teamSplitterOpen} session={selectedSession} onClose={() => setTeamSplitterOpen(false)} onNotify={notify} />
      <WalletLedgerModal wallet={ledgerWallet} onClose={() => setLedgerWallet(null)} onNotify={notify} />
      <MemberTechNotesModal member={techNotesMember} sessions={sessions} onClose={() => setTechNotesMember(null)} />
    </div>
  );
};
