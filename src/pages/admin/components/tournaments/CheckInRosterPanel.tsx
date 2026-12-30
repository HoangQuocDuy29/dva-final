import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Check,
  CheckCheck,
  CheckCircle2,
  ClipboardCopy,
  Copy,
  Download,
  Eye,
  Image as ImageIcon,
  Link2,
  Loader2,
  Lock,
  Mail,
  Pencil,
  QrCode,
  RefreshCw,
  Send,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  PlayerGender,
  SkillRank,
  Tournament,
  TournamentCheckIn,
  TournamentCheckInAdminResponse,
  TournamentCheckInStatus,
  VolleyballPosition,
} from '../../../../types';
import { SKILL_RANKS } from '../../../../shared/skillRanks';
import { tournamentService } from '../../../../services/api';
import {
  POSITION_QUOTA_ORDER,
  buildCheckInVietQrUrl,
  buildTournamentAlertEmail,
  buildTournamentCheckInVietQrMemo,
  escEmailHtml,
  formatBtcRosterText,
  formatCheckInDeadlineDisplay,
  sortCheckInsByStrength,
  type TournamentMailTemplate,
} from '../../../../shared/tournaments';
import {
  copyLineupPosterToClipboard,
  downloadLineupPosterPng,
  resolveDvaTeamInfoForTournament,
  type LineupPosterPlayer,
} from '../../../../utils/generateLineupPoster';

interface CheckInRosterPanelProps {
  tournament: Tournament;
  notify: (msg: string, durationMs?: number) => void;
  readOnly?: boolean;
}

const POS_META: Record<VolleyballPosition, { vi: string; badge: string }> = {
  OH: { vi: 'Chủ công', badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  MB: { vi: 'Phụ công', badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  OP: { vi: 'Đối chuyền', badge: 'bg-orange-500/15 text-orange-300 border-orange-500/30' },
  S: { vi: 'Chuyền hai', badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  L: { vi: 'Libero', badge: 'bg-purple-500/15 text-purple-300 border-purple-500/30' },
};

const STATUS_BADGE: Record<TournamentCheckInStatus, { label: string; cls: string }> = {
  PENDING: { label: 'Chờ duyệt', cls: 'bg-white/[0.06] text-slate-300 border-white/[0.12]' },
  SELECTED: { label: 'Được chọn', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40' },
  RESERVE: { label: 'Dự bị', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/40' },
  REJECTED: { label: 'Không phù hợp', cls: 'bg-red-500/15 text-red-300 border-red-500/40' },
};

type ListFilter = 'ALL' | 'PENDING' | 'SELECTED' | 'RESERVE' | 'REJECTED' | 'NEED_MAIL' | 'UNPAID' | 'GUEST';
type SortMode = 'STRENGTH' | 'STATUS';

const STATUS_SORT_WEIGHT: Record<TournamentCheckInStatus, number> = {
  SELECTED: 0,
  RESERVE: 1,
  PENDING: 2,
  REJECTED: 3,
};

export const CheckInRosterPanel: React.FC<CheckInRosterPanelProps> = ({
  tournament,
  notify,
  readOnly = false,
}) => {
  const [data, setData] = useState<TournamentCheckInAdminResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [posterBusy, setPosterBusy] = useState<'copy' | 'download' | null>(null);
  const [filter, setFilter] = useState<ListFilter>('ALL');
  const [posFilter, setPosFilter] = useState<VolleyballPosition | 'ALL'>('ALL');
  const [sortMode, setSortMode] = useState<SortMode>('STRENGTH');

  // Inline VietQR Modal state
  const [qrTarget, setQrTarget] = useState<{ title: string; memo: string; amount: number } | null>(null);
  const [editTarget, setEditTarget] = useState<TournamentCheckIn | null>(null);
  const [editForm, setEditForm] = useState({ fullName: '', jerseyNumber: '', birthYear: '', gender: 'FEMALE' as PlayerGender, phone: '', email: '', position: 'OH' as VolleyballPosition, skillRank: 'B' as SkillRank, spikeTouch: '', blockTouch: '', note: '' });
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Manual Email Dispatch Modal (single or batch — NEVER auto-sends on status change!)
  const [mailModal, setMailModal] = useState<
    { mode: 'SINGLE'; item: TournamentCheckIn } | { mode: 'BATCH' } | null
  >(null);
  const [mailTab, setMailTab] = useState<'EDIT' | 'PREVIEW'>('EDIT');
  const [mailTemplate, setMailTemplate] = useState<TournamentMailTemplate>('PRACTICE');
  const [practiceDate, setPracticeDate] = useState(tournament.startDate || '');
  const [practiceTime, setPracticeTime] = useState('18:00 – 20:00');
  const [callTime, setCallTime] = useState('07:30');
  const [tournamentHours, setTournamentHours] = useState(
    tournament.startTime && tournament.endTime ? `${tournament.startTime} – ${tournament.endTime}` : '08:00 – 17:00'
  );
  const [overrideToEmail, setOverrideToEmail] = useState('');
  const [gatheringNote, setGatheringNote] = useState('');
  const [forceResend, setForceResend] = useState(false);
  const [sendingMail, setSendingMail] = useState(false);
  const resolvedTeamName = useMemo(() => resolveDvaTeamInfoForTournament(tournament).teamName, [tournament]);

  const openMailModal = (next: { mode: 'SINGLE'; item: TournamentCheckIn } | { mode: 'BATCH' }) => {
    setMailTab('EDIT'); setOverrideToEmail(''); setForceResend(false);
    setPracticeDate(tournament.startDate || '');
    setTournamentHours(tournament.startTime && tournament.endTime ? `${tournament.startTime} – ${tournament.endTime}` : '08:00 – 17:00');
    setMailTemplate(next.mode === 'SINGLE' && next.item.status !== 'SELECTED' ? 'RESULT' : 'PRACTICE');
    setMailModal(next);
  };

  const loadCheckIns = useCallback(async () => {
    if (readOnly) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await tournamentService.getAdminCheckIns(tournament.id);
      setData(res);
    } catch (err: any) {
      notify(err?.message || 'Không thể tải danh sách ứng tuyển giải mời.');
    } finally {
      setLoading(false);
    }
  }, [tournament.id, readOnly, notify]);

  useEffect(() => {
    void loadCheckIns();
  }, [loadCheckIns]);

  const openEditModal = (item: TournamentCheckIn) => {
    setEditError(null);
    setEditForm({ fullName: item.fullName, jerseyNumber: item.jerseyNumber != null ? String(item.jerseyNumber) : '', birthYear: String(item.birthYear), gender: item.gender, phone: item.phone, email: item.email, position: item.position, skillRank: item.skillRank, spikeTouch: item.spikeTouch != null ? String(item.spikeTouch) : '', blockTouch: item.blockTouch != null ? String(item.blockTouch) : '', note: item.note || '' });
    setEditTarget(item);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget || savingEdit) return;
    setEditError(null);
    setSavingEdit(true);
    try {
      const numOrNull = (v: string) => (v.trim() === '' ? null : Number(v));
      await tournamentService.updateAdminCheckIn(editTarget.id, {
        fullName: editForm.fullName.trim(), birthYear: Number(editForm.birthYear), gender: editForm.gender,
        jerseyNumber: numOrNull(editForm.jerseyNumber), phone: editForm.phone.trim(), email: editForm.email.trim().toLowerCase(),
        position: editForm.position, skillRank: editForm.skillRank, spikeTouch: numOrNull(editForm.spikeTouch),
        blockTouch: numOrNull(editForm.blockTouch), note: editForm.note.trim() || null,
      });
      await loadCheckIns();
      notify(`Đã cập nhật thông tin VĐV ${editForm.fullName.trim()}.`);
      setEditTarget(null);
    } catch (err: any) {
      setEditError(err?.message || 'Không thể lưu thay đổi. Vui lòng kiểm tra lại thông tin.');
    } finally {
      setSavingEdit(false);
    }
  };

  const copyText = (key: string, text: string, toastMsg: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
    notify(toastMsg);
  };

  const handleLineupPoster = async (downloadOnly = false) => {
    if (!data) return;
    const byId = new Map((tournament.players || []).filter((p) => p.linkedPlayerId).map((p) => [p.linkedPlayerId!, p]));
    const selected: LineupPosterPlayer[] = data.checkIns.filter((c) => c.status === 'SELECTED').map((c) => {
      const fb = c.playerId ? byId.get(c.playerId) : undefined;
      return { fullName: c.fullName, position: c.position, jerseyNumber: c.jerseyNumber, avatarUrl: c.avatarUrl || fb?.avatarUrl, skillRank: c.skillRank, countryCode: c.countryCode || fb?.countryCode, isCaptain: Boolean(c.isCaptain ?? fb?.isCaptain) };
    });
    if (!selected.length) return notify('Chưa có VĐV ở trạng thái Được chọn (SELECTED) để xuất poster.');
    const { teamName, teamLogoUrl } = resolveDvaTeamInfoForTournament(tournament);
    setPosterBusy(downloadOnly ? 'download' : 'copy');
    try {
      if (downloadOnly) {
        const res = await downloadLineupPosterPng(tournament, teamName, selected, { teamLogoUrl });
        notify(`Đã tải file Poster Lineup 2x (${res.filename}).`, 3500);
      } else {
        const res = await copyLineupPosterToClipboard(tournament, teamName, selected, { teamLogoUrl });
        setCopiedKey('lineup-poster');
        window.setTimeout(() => setCopiedKey((p) => (p === 'lineup-poster' ? null : p)), 2400);
        notify(res.mode === 'copied'
          ? 'Đã copy ảnh Poster Lineup 2x (2160×2700)! Dán thẳng vào Zalo/Facebook để gửi BTC.'
          : `Trình duyệt không hỗ trợ copy ảnh — đã tự động tải ${res.filename}.`, 4500);
      }
    } catch (err: any) {
      notify(err?.message || 'Không thể tạo ảnh Poster Lineup.');
    } finally {
      setPosterBusy(null);
    }
  };

  const handleSetStatus = async (item: TournamentCheckIn, nextStatus: TournamentCheckInStatus) => {
    // Clicking an already-selected status toggles back to PENDING
    const targetStatus: TournamentCheckInStatus = item.status === nextStatus ? 'PENDING' : nextStatus;
    setBusyId(item.id);
    try {
      await tournamentService.updateAdminCheckIn(item.id, { status: targetStatus });
      await loadCheckIns();
      notify(`Đã cập nhật ${item.fullName} → ${STATUS_BADGE[targetStatus].label} (chưa gửi mail).`);
    } catch (err: any) {
      notify(err?.message || 'Không thể cập nhật trạng thái.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSelectAllPending = async () => {
    if (!data) return;
    const pendings = data.checkIns.filter((c) => c.status === 'PENDING');
    if (pendings.length === 0) return;
    if (!window.confirm(`Chọn tất cả ${pendings.length} ứng viên đang Chờ duyệt vào đội hình (SELECTED)?`)) {
      return;
    }
    setBulkBusy(true);
    try {
      for (const p of pendings) {
        await tournamentService.updateAdminCheckIn(p.id, { status: 'SELECTED' });
      }
      await loadCheckIns();
      notify(`Đã chọn ${pendings.length} VĐV vào đội hình (SELECTED). Bạn có thể bấm Gửi Mail khi sẵn sàng.`);
    } catch (err: any) {
      notify(err?.message || 'Không thể cập nhật hàng loạt.');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleTogglePaid = async (item: TournamentCheckIn) => {
    const nextPaid = !item.isPaid;
    setBusyId(item.id);
    try {
      await tournamentService.updateAdminCheckIn(item.id, { isPaid: nextPaid });
      await loadCheckIns();
      notify(
        nextPaid
          ? `Đã xác nhận ${item.fullName} đóng lệ phí giải.`
          : `Đã bỏ đánh dấu đóng lệ phí cho ${item.fullName}.`
      );
    } catch (err: any) {
      notify(err?.message || 'Không thể cập nhật trạng thái lệ phí.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: TournamentCheckIn) => {
    if (!window.confirm(`Xóa đơn đăng ký của "${item.fullName}" khỏi giải này?`)) return;
    setBusyId(item.id);
    try {
      await tournamentService.deleteAdminCheckIn(item.id);
      await loadCheckIns();
      notify(`Đã xóa ${item.fullName} khỏi danh sách đăng ký.`);
    } catch (err: any) {
      notify(err?.message || 'Không thể xóa đơn đăng ký.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmSendMail = async () => {
    if (!mailModal || sendingMail) return;
    setSendingMail(true);
    const commonPayload = {
      gatheringNote: gatheringNote.trim() || undefined,
      templateType: mailTemplate,
      teamName: resolvedTeamName,
      practiceDate: practiceDate.trim() || undefined,
      practiceTime: practiceTime.trim() || undefined,
      callTime: callTime.trim() || undefined,
      tournamentHours: tournamentHours.trim() || undefined,
    };
    try {
      if (mailModal.mode === 'SINGLE') {
        const testTo = overrideToEmail.trim().toLowerCase() || undefined;
        const res = await tournamentService.notifyAdminCheckIn(mailModal.item.id, { ...commonPayload, overrideToEmail: testTo });
        await loadCheckIns();
        if (res.sent) {
          notify(`✅ Đã gửi email (${mailTemplate}) tới ${testTo || mailModal.item.email}.`);
          setMailModal(null);
        } else {
          notify(`❌ Gửi mail thất bại: ${res.error || 'Lỗi Resend'}`);
        }
      } else {
        const res = await tournamentService.notifyBatchAdminCheckIns(tournament.id, { ...commonPayload, forceResend });
        await loadCheckIns();
        if (res.totalTargeted === 0) notify('Không có VĐV nào cần gửi mail.');
        else if (res.failedCount === 0) notify(`✅ Đã gửi thành công ${res.sentCount}/${res.totalTargeted} email!`);
        else notify(`Đã gửi ${res.sentCount}/${res.totalTargeted} email (${res.failedCount} lỗi).`, 6000);
        setMailModal(null);
      }
    } catch (err: any) {
      notify(err?.message || 'Không thể gửi email.');
    } finally {
      setSendingMail(false);
    }
  };

  const filteredList = useMemo(() => {
    const list = data?.checkIns || [];
    return list.filter((item) => {
      if (posFilter !== 'ALL' && item.position !== posFilter) return false;
      if (filter === 'PENDING') return item.status === 'PENDING';
      if (filter === 'SELECTED') return item.status === 'SELECTED';
      if (filter === 'RESERVE') return item.status === 'RESERVE';
      if (filter === 'REJECTED') return item.status === 'REJECTED';
      if (filter === 'NEED_MAIL') return item.status !== 'PENDING' && item.notifiedStatus !== item.status;
      if (filter === 'UNPAID') return !item.isPaid && item.status === 'SELECTED';
      if (filter === 'GUEST') return item.isGuest;
      return true;
    });
  }, [data, filter, posFilter]);

  const groupedByPosition = useMemo(() => {
    const map = new Map<VolleyballPosition, TournamentCheckIn[]>();
    for (const pos of POSITION_QUOTA_ORDER) {
      const items = filteredList.filter((i) => i.position === pos);
      if (items.length === 0) continue;
      const sorted =
        sortMode === 'STRENGTH'
          ? sortCheckInsByStrength(items)
          : sortCheckInsByStrength(items).sort(
              (a, b) => STATUS_SORT_WEIGHT[a.status] - STATUS_SORT_WEIGHT[b.status]
            );
      map.set(pos, sorted);
    }
    return map;
  }, [filteredList, sortMode]);

  const batchPreviewTargets = useMemo(() => {
    if (!data) return [];
    if (mailTemplate === 'PRACTICE' || mailTemplate === 'MATCH_DAY') {
      return data.checkIns.filter((c) => c.status === 'SELECTED');
    }
    const decided = data.checkIns.filter((c) => c.status !== 'PENDING');
    return forceResend ? decided : decided.filter((c) => c.notifiedStatus !== c.status);
  }, [data, forceResend, mailTemplate]);

  const mailPreview = useMemo(() => {
    if (!mailModal) return null;
    const sample = mailModal.mode === 'SINGLE' ? mailModal.item : batchPreviewTargets[0] || data?.checkIns[0];
    if (!sample) return { to: '—', subject: tournament.name, html: '<body style="background:#0B0D12;color:#94a3b8;font-family:sans-serif;padding:24px;text-align:center;">Chưa có VĐV để xem trước.</body>' };
    const to = mailModal.mode === 'SINGLE' ? (overrideToEmail.trim() || sample.email) : `${sample.fullName} <${sample.email}> (+${Math.max(0, batchPreviewTargets.length - 1)} VĐV)`;
    if (mailTemplate === 'PRACTICE' || mailTemplate === 'MATCH_DAY') {
      return { to, ...buildTournamentAlertEmail({ templateType: mailTemplate, fullName: sample.fullName, teamName: resolvedTeamName, jerseyNumber: sample.jerseyNumber, position: sample.position, tournamentName: tournament.name, tournamentSlug: tournament.slug, practiceDate, practiceTime, callTime, tournamentHours, note: gatheringNote }) };
    }
    return {
      to,
      subject: `[DVA Volleyball Club] Thông báo kết quả (${STATUS_BADGE[sample.status].label}) — ${tournament.name}`,
      html: `<body style="margin:0;padding:20px;background:#0B0D12;color:#e2e8f0;font-family:sans-serif;"><div style="max-width:560px;margin:0 auto;background:#11151E;border:1px solid #1E2533;border-radius:14px;padding:20px;"><div style="color:#f97316;font-size:11px;font-weight:800;letter-spacing:1.4px;">DVA VOLLEYBALL CLUB</div><h3 style="margin:8px 0;color:#4ade80;">${escEmailHtml(STATUS_BADGE[sample.status].label)} · ${escEmailHtml(tournament.name)}</h3><p style="font-size:13px;color:#cbd5e1;">VĐV: <strong>${escEmailHtml(sample.fullName)}</strong> · #${escEmailHtml(sample.jerseyNumber ?? 'TBD')} · ${escEmailHtml(sample.position)}</p>${gatheringNote.trim() ? `<p style="font-size:13px;color:#93c5fd;">Ghi chú: ${escEmailHtml(gatheringNote.trim())}</p>` : ''}</div></body>`,
    };
  }, [mailModal, batchPreviewTargets, data, overrideToEmail, mailTemplate, resolvedTeamName, tournament.name, tournament.slug, practiceDate, practiceTime, callTime, tournamentHours, gatheringNote]);

  if (readOnly) {
    return (
      <div className="rounded-2xl bg-white/[0.03] backdrop-blur-md border border-white/[0.08] p-8 text-center space-y-2">
        <Lock className="w-7 h-7 text-amber-400 mx-auto" />
        <p className="text-sm font-bold text-white">Quyền Chọn Đội Hình &amp; Gửi Mail thuộc SUPERADMIN</p>
        <p className="text-xs text-slate-400">
          Danh sách ứng viên, Email/SĐT, duyệt đội hình và gửi email kết quả chỉ hiển thị với tài khoản SUPERADMIN.
        </p>
      </div>
    );
  }

  if (loading && !data) {
    return (
      <div className="rounded-2xl bg-white/[0.03] backdrop-blur-md border border-white/[0.08] p-10 text-center space-y-3">
        <Loader2 className="w-6 h-6 text-[#F97316] animate-spin mx-auto" />
        <p className="text-xs text-slate-400">Đang tổng hợp danh sách ứng tuyển &amp; ma trận vị trí...</p>
      </div>
    );
  }

  if (!data) return null;

  const squadCheckInUrl = `${window.location.origin}/tournaments/${tournament.slug}/checkin?type=squad`;
  const guestCheckInUrl = `${window.location.origin}/tournaments/${tournament.slug}/checkin?type=guest`;
  const deadlineText = formatCheckInDeadlineDisplay(
    data.registrationDeadline,
    data.registrationDeadlineTime
  );
  const qrPayload = qrTarget ? buildCheckInVietQrUrl(qrTarget.amount, qrTarget.memo) : null;

  return (
    <div className="space-y-5">
      {/* Position Matrix & Action Bar (Single-layer backdrop-blur-md container) */}
      <div className="rounded-2xl bg-white/[0.03] backdrop-blur-md border border-white/[0.08] p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              {data.positionQuotas ? (
                data.summary.isReadyToAccept ? (
                  <span className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-black inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      ĐỦ QUÂN ĐÃ CHỌN ({data.summary.totalSelected}/{data.summary.totalQuota} SELECTED)
                    </span>
                  </span>
                ) : (
                  <span className="px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-200 text-xs font-black inline-flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-amber-400" />
                    <span>
                      CHƯA CHỌN ĐỦ VỊ TRÍ:{' '}
                      {data.summary.missingPositions.map((m) => `${m.position} ×${m.missing}`).join(', ')}
                    </span>
                  </span>
                )
              ) : (
                <span className="px-3 py-1 rounded-full bg-white/[0.05] border border-white/[0.10] text-slate-300 text-xs font-bold">
                  Chưa bật cấu hình vị trí (bấm Edit giải đấu để thiết lập)
                </span>
              )}

              {data.summary.pendingNotifyCount > 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-sky-500/15 border border-sky-500/35 text-sky-300 text-[11px] font-bold">
                  ✉ {data.summary.pendingNotifyCount} kết quả chờ gửi mail
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
              <span className="font-mono tabular-nums">
                Đã ĐK: <strong className="text-white">{data.summary.totalRegistered}</strong> (
                <strong className="text-emerald-400">{data.summary.totalSelected}</strong>/{tournament.maxSquadSize || 14} tối đa ·{' '}
                <strong className="text-slate-300">{data.summary.totalPending}</strong> chờ ·{' '}
                <strong className="text-amber-300">{data.summary.totalReserve}</strong> dự bị ·{' '}
                <strong className="text-red-300">{data.summary.totalRejected}</strong> loại)
              </span>
              {deadlineText && (
                <span className="font-mono text-sky-300 tabular-nums">Hạn chốt: {deadlineText}</span>
              )}
              <span className="font-mono text-[#FACC15] tabular-nums inline-flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <Wallet className="w-3.5 h-3.5 shrink-0" />
                {data.feeSplit.isFree ? (
                  <span className="text-slate-400">Lệ phí: Đang cập nhật (chưa nhập tổng lệ phí đội)</span>
                ) : (
                  <>
                    {data.feeSplit.totalTeamFee > 0 && (
                      <span>
                        Tổng lệ phí đội: <strong>{data.feeSplit.totalTeamFee.toLocaleString('vi-VN')} đ</strong> ·
                      </span>
                    )}
                    <span>
                      Mức đóng / VĐV:{' '}
                      <strong className="text-white">
                        {data.feeSplit.perPlayerFee.toLocaleString('vi-VN')} đ
                      </strong>
                      {data.feeSplit.totalTeamFee > 0 && (
                        <span className="text-slate-400">
                          {' '}
                          ({data.feeSplit.isFinalized ? `chia ${data.feeSplit.divisor} SELECTED` : `dự kiến chia ${data.feeSplit.divisor}`})
                        </span>
                      )}{' '}
                      ·
                    </span>
                    <span className="text-emerald-300">
                      Đã thu: {data.summary.paidCount}/{data.summary.totalSelected} VĐV (
                      {data.summary.collectedAmount.toLocaleString('vi-VN')} đ)
                    </span>
                  </>
                )}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() =>
                copyText('checkin-squad', squadCheckInUrl, 'Đã copy link điểm danh dành cho Squad DVA')
              }
              className="h-9 px-3.5 rounded-xl bg-orange-500/[0.10] hover:bg-orange-500/[0.18] border border-orange-400/30 text-orange-200 font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              title={squadCheckInUrl}
            >
              {copiedKey === 'checkin-squad' ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Link2 className="w-3.5 h-3.5" />
              )}
              <span>Copy Link Squad</span>
            </button>

            <button
              type="button"
              onClick={() =>
                copyText('checkin-guest', guestCheckInUrl, 'Đã copy link đăng ký dành cho Khách mời')
              }
              className="h-9 px-3.5 rounded-xl bg-sky-500/[0.10] hover:bg-sky-500/[0.18] border border-sky-400/30 text-sky-200 font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              title={guestCheckInUrl}
            >
              {copiedKey === 'checkin-guest' ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Link2 className="w-3.5 h-3.5" />
              )}
              <span>Copy Link Khách Mời</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const text = formatBtcRosterText(tournament.name, data.checkIns);
                copyText(
                  'btc-roster',
                  text,
                  `Đã sao chép danh sách ${data.summary.totalSelected} VĐV ĐƯỢC CHỌN gửi BTC!`
                );
              }}
              className="h-9 px-3.5 rounded-xl bg-gradient-to-r from-red-600/90 to-orange-500/90 border border-orange-300/30 hover:brightness-110 text-white font-bold inline-flex items-center gap-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] cursor-pointer transition-all"
            >
              {copiedKey === 'btc-roster' ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <ClipboardCopy className="w-3.5 h-3.5" />
              )}
              <span>Copy Danh Sách BTC ({data.summary.totalSelected})</span>
            </button>

            <div className="inline-flex items-center gap-1">
              <button type="button" disabled={posterBusy !== null || data.summary.totalSelected === 0} onClick={() => void handleLineupPoster(false)} title="Copy Poster Lineup 2x (2160×2700px) vào Clipboard" className="h-9 px-3.5 rounded-xl bg-orange-500/[0.10] hover:bg-orange-500/[0.18] border border-orange-400/35 text-orange-200 font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 transition-colors">
                {posterBusy === 'copy' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : copiedKey === 'lineup-poster' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <ImageIcon className="w-3.5 h-3.5" />}
                <span>Copy Poster</span>
              </button>
              <button type="button" disabled={posterBusy !== null || data.summary.totalSelected === 0} onClick={() => void handleLineupPoster(true)} title="Tải file PNG gốc 2x (2160×2700px)" aria-label="Tải file PNG Poster Lineup" className="h-9 w-9 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.12] text-slate-300 hover:text-white inline-flex items-center justify-center cursor-pointer disabled:opacity-40 transition-colors">
                {posterBusy === 'download' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              </button>
            </div>

            <button
              type="button"
              onClick={() => openMailModal({ mode: 'BATCH' })}
              className="h-9 px-3.5 rounded-xl bg-sky-500/[0.12] hover:bg-sky-500/[0.20] border border-sky-400/30 text-sky-200 font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              title="Chỉ gửi mail khi bạn bấm xác nhận (Resend)"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>
                Gửi Mail Kết Quả
                {data.summary.pendingNotifyCount > 0 ? ` (${data.summary.pendingNotifyCount})` : ''}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                setQrTarget({
                  title: `VietQR Thu Lệ Phí · ${tournament.name}`,
                  memo: buildTournamentCheckInVietQrMemo(tournament.slug, 'lephi', ''),
                  amount: data.feeSplit.perPlayerFee,
                })
              }
              className="h-9 px-3.5 rounded-xl bg-emerald-500/[0.10] hover:bg-emerald-500/[0.18] border border-emerald-400/30 text-emerald-200 font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>VietQR</span>
            </button>

            <button
              type="button"
              onClick={() => void loadCheckIns()}
              title="Làm mới danh sách"
              className="h-9 w-9 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.12] text-slate-300 inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* 5-Position Selection Matrix (Counts SELECTED / Target Quota, solid tiles — ZERO blur) */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {POSITION_QUOTA_ORDER.map((pos) => {
            const c = data.counts[pos];
            const meta = POS_META[pos];
            const met = c.quota > 0 && c.remaining === 0;
            const missing = c.remaining > 0;

            return (
              <button
                key={pos}
                type="button"
                onClick={() => setPosFilter((prev) => (prev === pos ? 'ALL' : pos))}
                className={`text-left rounded-xl p-3 border transition-colors cursor-pointer ${
                  posFilter === pos
                    ? 'bg-orange-500/[0.12] border-orange-500/60'
                    : met
                      ? 'bg-emerald-500/[0.06] border-emerald-500/35 hover:bg-emerald-500/[0.10]'
                      : missing
                        ? 'bg-white/[0.025] border-amber-500/25 hover:bg-white/[0.05]'
                        : 'bg-white/[0.025] border-white/[0.08] hover:bg-white/[0.05]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-black border ${meta.badge}`}>
                    {pos}
                  </span>
                  <span className="font-mono font-black text-lg text-white tabular-nums">
                    {c.selected}
                    <span className="text-slate-500 text-xs">/{c.quota}</span>
                  </span>
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">{meta.vi}</span>
                  {c.overflow > 0 ? (
                    <span className="text-sky-300 font-bold tabular-nums">+{c.overflow}</span>
                  ) : met ? (
                    <span className="text-emerald-400 font-bold">✓ Đủ</span>
                  ) : missing ? (
                    <span className="text-amber-300 font-bold tabular-nums">Thiếu {c.remaining}</span>
                  ) : (
                    <span className="text-slate-500">0</span>
                  )}
                </div>
                <div className="mt-0.5 text-[10px] font-mono text-slate-400 tabular-nums">
                  Đã ĐK: {c.registered} {c.reserve > 0 ? `· DB: ${c.reserve}` : ''}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Applicant Selection List Panel (Single-layer backdrop-blur-md outer container; translucent inner rows) */}
      <div className="rounded-2xl bg-white/[0.03] backdrop-blur-md border border-white/[0.08] p-4 sm:p-5 space-y-4">
        {/* Filter & Sort Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'ALL', label: `Tất cả (${data.summary.totalRegistered})` },
                { id: 'PENDING', label: `Chờ duyệt (${data.summary.totalPending})` },
                { id: 'SELECTED', label: `Được chọn (${data.summary.totalSelected})` },
                { id: 'RESERVE', label: `Dự bị (${data.summary.totalReserve})` },
                { id: 'REJECTED', label: `Loại (${data.summary.totalRejected})` },
                { id: 'NEED_MAIL', label: `Chưa gửi mail (${data.summary.pendingNotifyCount})` },
                {
                  id: 'UNPAID',
                  label: `Chưa đóng phí (${data.checkIns.filter((c) => c.status === 'SELECTED' && !c.isPaid).length})`,
                },
                {
                  id: 'GUEST',
                  label: `Ngoài Squad (${data.checkIns.filter((c) => c.isGuest).length})`,
                },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                  filter === f.id
                    ? 'border-orange-500/60 bg-orange-500/[0.10] text-orange-300'
                    : 'bg-white/[0.03] border-white/[0.09] text-slate-300 hover:text-white hover:bg-white/[0.07]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {data.summary.totalPending > 0 && (
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => void handleSelectAllPending()}
                className="px-3 py-1.5 rounded-xl bg-emerald-500/[0.12] hover:bg-emerald-500/[0.20] border border-emerald-400/30 text-emerald-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Chọn tất cả chờ duyệt ({data.summary.totalPending})</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setSortMode((prev) => (prev === 'STRENGTH' ? 'STATUS' : 'STRENGTH'))}
              className="px-3 py-1.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.09] text-xs font-bold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>
                {sortMode === 'STRENGTH' ? 'Xếp: Mạnh nhất (USAV → Bật đà)' : 'Xếp: Theo trạng thái duyệt'}
              </span>
            </button>

            {posFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => setPosFilter('ALL')}
                className="px-2.5 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.10] text-xs font-bold text-slate-200 cursor-pointer transition-colors"
              >
                Vị trí: {posFilter} ×
              </button>
            )}
          </div>
        </div>

        {filteredList.length === 0 ? (
          <div className="rounded-xl bg-white/[0.02] border border-white/[0.07] p-8 text-center space-y-2">
            <Users className="w-7 h-7 text-slate-600 mx-auto" />
            <p className="text-xs text-slate-400">
              {data.checkIns.length === 0
                ? 'Chưa có VĐV nào đăng ký. Hãy bấm "Copy Link Đăng Ký" để gửi vào nhóm Zalo đội.'
                : 'Không có ứng viên nào khớp bộ lọc hiện tại.'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {Array.from(groupedByPosition.entries()).map(([pos, items]) => {
              const posCount = data.counts[pos];
              return (
                <div
                  key={pos}
                  className="rounded-xl bg-white/[0.02] border border-white/[0.07] overflow-hidden"
                >
                  <div className="px-4 py-2.5 bg-white/[0.03] border-b border-white/[0.07] flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-black border ${POS_META[pos].badge}`}>
                        {pos}
                      </span>
                      <span className="font-bold text-white">{POS_META[pos].vi}</span>
                      <span className="text-[11px] font-mono text-emerald-400 font-bold tabular-nums">
                        · Đã chọn {posCount.selected}/{posCount.quota}
                      </span>
                    </div>
                    <span className="font-mono text-slate-400 tabular-nums">
                      {items.length} ứng viên
                    </span>
                  </div>

                  <div className="divide-y divide-white/[0.06]">
                    {items.map((item, idx) => {
                      const isBusy = busyId === item.id;
                      const needsMail = item.status !== 'PENDING' && item.notifiedStatus !== item.status;
                      const alreadyNotifiedCurrent =
                        item.status !== 'PENDING' &&
                        Boolean(item.notifiedAt) &&
                        item.notifiedStatus === item.status;

                      return (
                        <div
                          key={item.id}
                          className="px-4 py-3 flex flex-col xl:flex-row xl:items-center justify-between gap-3 bg-white/[0.02] hover:bg-white/[0.05] transition-colors"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                                {idx + 1}.
                              </span>
                              <span className="text-sm font-bold text-white">{item.fullName}</span>
                              {item.jerseyNumber != null && (
                                <span className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/[0.08] font-mono text-[11px] font-bold text-[#FACC15] tabular-nums">
                                  #{item.jerseyNumber}
                                </span>
                              )}
                              <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-amber-300 font-mono text-[10px] font-black">
                                USAV {item.skillRank}
                              </span>
                              {item.isGuest ? (
                                <span className="px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-300 border border-purple-500/30 text-[10px] font-bold">
                                  Ngoài Squad
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30 text-[10px] font-bold">
                                  Squad DVA
                                </span>
                              )}
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                  STATUS_BADGE[item.status].cls
                                }`}
                              >
                                {STATUS_BADGE[item.status].label}
                              </span>
                              {alreadyNotifiedCurrent && (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-950/70 text-emerald-300 border border-emerald-700/50 text-[10px] font-bold">
                                  ✉ Đã gửi mail
                                </span>
                              )}
                              {needsMail && item.notifiedAt && (
                                <span className="px-2 py-0.5 rounded-full bg-amber-950/70 text-amber-300 border border-amber-700/50 text-[10px] font-bold">
                                  ✉ Đổi trạng thái — chưa gửi lại
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400 font-mono tabular-nums">
                              <span>NS: {item.birthYear}</span>
                              <span>{item.gender === 'FEMALE' ? '♀ Nữ' : '♂ Nam'}</span>
                              {item.spikeTouch != null && (
                                <span className="text-orange-300 font-bold">Đà: {item.spikeTouch}cm</span>
                              )}
                              {item.blockTouch != null && <span>Chắn: {item.blockTouch}cm</span>}
                              <span className="text-sky-300">{item.phone}</span>
                              <span className="text-slate-300">{item.email}</span>
                            </div>

                            {item.note && (
                              <p className="text-[11px] text-slate-400 italic">Ghi chú: {item.note}</p>
                            )}
                          </div>

                          {/* 1-Click Selection + Manual Mail + Fee + Delete Actions */}
                          <div className="flex flex-wrap items-center gap-1.5 shrink-0 text-xs">
                            {/* 1-click Status Segmented Selector */}
                            <div className="inline-flex items-center rounded-lg bg-white/[0.04] border border-white/[0.10] overflow-hidden p-0.5">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleSetStatus(item, 'SELECTED')}
                                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                                  item.status === 'SELECTED'
                                    ? 'bg-emerald-500/90 text-white'
                                    : 'text-slate-400 hover:text-emerald-300'
                                }`}
                              >
                                Chọn
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleSetStatus(item, 'RESERVE')}
                                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                                  item.status === 'RESERVE'
                                    ? 'bg-amber-500/90 text-white'
                                    : 'text-slate-400 hover:text-amber-300'
                                }`}
                              >
                                Dự bị
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleSetStatus(item, 'REJECTED')}
                                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                                  item.status === 'REJECTED'
                                    ? 'bg-rose-500/90 text-white'
                                    : 'text-slate-400 hover:text-rose-300'
                                }`}
                              >
                                Loại
                              </button>
                            </div>

                            {/* Manual Single Send Mail Button */}
                            {item.status !== 'PENDING' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => openMailModal({ mode: 'SINGLE', item })}
                                className={`px-2.5 py-1.5 rounded-xl border font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                                  needsMail
                                    ? 'bg-sky-500/[0.12] border-sky-400/30 text-sky-200 hover:bg-sky-500/[0.20]'
                                    : 'bg-white/[0.04] border-white/[0.10] text-slate-300 hover:text-white hover:bg-white/[0.08]'
                                }`}
                                title={`Gửi email kết quả (${STATUS_BADGE[item.status].label}) tới ${item.email}`}
                              >
                                <Send className="w-3 h-3" />
                                <span>{alreadyNotifiedCurrent ? 'Gửi lại' : 'Gửi Mail'}</span>
                              </button>
                            )}

                            {/* Paid Fee Toggle (relevant for SELECTED) */}
                            {item.status === 'SELECTED' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleTogglePaid(item)}
                                className={`px-2.5 py-1.5 rounded-xl border font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                                  item.isPaid
                                    ? 'bg-emerald-500/[0.12] border-emerald-400/30 text-emerald-300'
                                    : 'bg-white/[0.04] border-white/[0.10] text-slate-300 hover:border-emerald-400/35 hover:bg-white/[0.08]'
                                }`}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>{item.isPaid ? 'Đã đóng phí' : 'Đóng phí'}</span>
                              </button>
                            )}

                            {item.status === 'SELECTED' && data.feeSplit.perPlayerFee > 0 && !item.isPaid && (
                              <button
                                type="button"
                                onClick={() =>
                                  setQrTarget({
                                    title: `VietQR Lệ Phí · ${item.fullName}`,
                                    memo: buildTournamentCheckInVietQrMemo(
                                      tournament.slug,
                                      item.fullName,
                                      item.phone
                                    ),
                                    amount: data.feeSplit.perPlayerFee,
                                  })
                                }
                                className="p-1.5 rounded-xl bg-white/[0.04] hover:bg-emerald-500/20 border border-white/[0.10] text-emerald-300 cursor-pointer transition-colors"
                                title={`Tạo mã VietQR cho ${item.fullName}`}
                              >
                                <QrCode className="w-4 h-4" />
                              </button>
                            )}

                            {!readOnly && (
                              <button type="button" disabled={isBusy} onClick={() => openEditModal(item)} className="w-8 h-8 rounded-lg bg-white/[0.04] hover:bg-white/[0.12] border border-white/[0.1] text-slate-300 hover:text-white inline-flex items-center justify-center cursor-pointer disabled:opacity-50 transition-colors" title="Chỉnh sửa thông tin">
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDelete(item)}
                              className="p-1.5 rounded-xl bg-white/[0.04] hover:bg-rose-500/20 border border-white/[0.10] text-slate-400 hover:text-rose-300 cursor-pointer disabled:opacity-50 transition-colors"
                              title="Xóa khỏi danh sách"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Manual Resend Email Confirmation Modal (ZERO auto-send; Spatial Glassmorphism + Live Preview) */}
      {mailModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-md" onClick={() => !sendingMail && setMailModal(null)}>
          <div className="dva-glass-modal bg-[#0D0F14]/95 backdrop-blur-2xl border border-white/10 shadow-[0_24px_80px_rgba(0,0,0,0.85)] w-full max-w-2xl max-h-[90dvh] flex flex-col overflow-hidden text-white" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-3.5 border-b border-white/10 bg-white/[0.03] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-red-600 to-orange-500 flex items-center justify-center text-white shadow-lg shadow-orange-950/50 shrink-0">
                  <Mail className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h4 className="font-heading font-black text-sm sm:text-base text-white truncate">
                    {mailModal.mode === 'SINGLE' ? `Gửi Email · ${mailModal.item.fullName}` : `Gửi Email Đội Hình · ${resolvedTeamName}`}
                  </h4>
                  <p className="text-[11px] text-slate-400 truncate">Resend · Song ngữ VI / EN · Xem trước trước khi gửi</p>
                </div>
              </div>
              <button type="button" disabled={sendingMail} onClick={() => setMailModal(null)} aria-label="Đóng" className="w-8 h-8 rounded-full bg-white/[0.05] hover:bg-white/10 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 py-3 border-b border-white/10 bg-white/[0.015] space-y-2.5 shrink-0 text-xs">
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/[0.08]">
                {(['EDIT', 'PREVIEW'] as const).map((tab) => (
                  <button key={tab} type="button" onClick={() => setMailTab(tab)} className={`py-1.5 px-3 rounded-lg font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${mailTab === tab ? 'bg-gradient-to-r from-red-600/90 to-orange-500/90 border border-orange-300/30 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]' : 'border border-transparent text-slate-400 hover:text-white hover:bg-white/[0.04]'}`}>
                    {tab === 'PREVIEW' && <Eye className="w-3.5 h-3.5" />}
                    <span>{tab === 'EDIT' ? 'Chỉnh nội dung' : 'Xem trước Email (Preview)'}</span>
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-400 mr-1">Mẫu:</span>
                {([['PRACTICE', 'Lịch tập duyệt'], ['MATCH_DAY', 'Ngày thi đấu (08:00–17:00)'], ['RESULT', 'Kết quả duyệt']] as const).map(([id, label]) => (
                  <button key={id} type="button" onClick={() => setMailTemplate(id)} className={`px-3 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition-colors ${mailTemplate === id ? 'bg-orange-500/15 border-orange-400/45 text-orange-200' : 'bg-white/[0.03] border-white/[0.08] text-slate-400 hover:text-white hover:bg-white/[0.06]'}`}>
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-5 space-y-3.5 text-xs">
              {mailTab === 'EDIT' ? (
                <>
                  <div className="rounded-2xl bg-white/[0.035] border border-white/10 p-3.5 space-y-2">
                    {mailModal.mode === 'SINGLE' ? (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-slate-400">VĐV / Đội:</span>
                          <div className="flex flex-wrap items-center gap-1.5 font-bold text-white">
                            <span>{mailModal.item.fullName}</span>
                            <span className="px-2 py-0.5 rounded-full bg-orange-500/15 border border-orange-400/30 text-orange-300 text-[10px]">{resolvedTeamName}</span>
                            <span className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/10 font-mono text-[10px] text-[#FACC15]">{mailModal.item.jerseyNumber != null ? `#${mailModal.item.jerseyNumber}` : 'TBD'}</span>
                            <span className={`px-1.5 py-0.5 rounded border text-[10px] font-black ${POS_META[mailModal.item.position].badge}`}>{mailModal.item.position}</span>
                          </div>
                        </div>
                        <div className="flex justify-between gap-2 pt-1 border-t border-white/[0.06]"><span className="text-slate-400">Email nhận:</span><span className="font-mono text-sky-300">{mailModal.item.email}</span></div>
                      </>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-slate-300 font-semibold">Người nhận ({mailTemplate === 'RESULT' ? 'Theo trạng thái duyệt' : 'Đội hình SELECTED'}): <strong className="text-white font-mono">{batchPreviewTargets.length} VĐV</strong></span>
                        {mailTemplate === 'RESULT' && (
                          <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-300">
                            <input type="checkbox" checked={forceResend} onChange={(e) => setForceResend(e.target.checked)} className="accent-[#F97316]" />
                            <span>Gửi lại người đã nhận</span>
                          </label>
                        )}
                      </div>
                    )}
                  </div>

                  {mailTemplate === 'PRACTICE' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-slate-300 font-semibold mb-1.5">Ngày tập / Date</label>
                        <input type="date" value={practiceDate} onChange={(e) => setPracticeDate(e.target.value)} className="w-full dva-glass-input !rounded-xl px-3.5 py-2 text-xs [color-scheme:dark]" />
                      </div>
                      <div>
                        <label className="block text-slate-300 font-semibold mb-1.5">Giờ tập / Time</label>
                        <input type="text" maxLength={40} value={practiceTime} onChange={(e) => setPracticeTime(e.target.value)} placeholder="18:00 – 20:00" className="w-full dva-glass-input !rounded-xl px-3.5 py-2 text-xs font-mono" />
                      </div>
                    </div>
                  )}

                  {mailTemplate === 'MATCH_DAY' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-slate-300 font-semibold mb-1.5">Giờ có mặt / Call-time</label>
                        <input type="text" maxLength={40} value={callTime} onChange={(e) => setCallTime(e.target.value)} placeholder="07:30" className="w-full dva-glass-input !rounded-xl px-3.5 py-2 text-xs font-mono" />
                      </div>
                      <div>
                        <label className="block text-slate-300 font-semibold mb-1.5">Thời gian giải / Tournament Hours</label>
                        <input type="text" maxLength={40} value={tournamentHours} onChange={(e) => setTournamentHours(e.target.value)} placeholder="08:00 – 17:00" className="w-full dva-glass-input !rounded-xl px-3.5 py-2 text-xs font-mono" />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-slate-300 font-semibold mb-1.5">Ghi chú / Note <span className="text-slate-500 font-normal">(ẩn nếu để trống)</span></label>
                    <textarea rows={3} maxLength={1000} value={gatheringNote} onChange={(e) => setGatheringNote(e.target.value)} placeholder="VD: Mang theo băng gối, đến đúng giờ khởi động..." className="w-full dva-glass-input !rounded-xl px-3.5 py-2.5 text-xs" />
                  </div>

                  {mailModal.mode === 'SINGLE' && (
                    <div>
                      <label className="block text-slate-400 font-semibold mb-1.5">Gửi test tới email khác <span className="text-slate-500 font-normal">(để trống = gửi tới {mailModal.item.email})</span></label>
                      <input type="email" value={overrideToEmail} onChange={(e) => setOverrideToEmail(e.target.value)} placeholder="VD: admin-test@gmail.com" className="w-full dva-glass-input !rounded-xl px-3.5 py-2 text-xs font-mono" />
                    </div>
                  )}
                </>
              ) : (
                mailPreview && (
                  <div className="rounded-2xl border border-white/10 bg-white/[0.03] overflow-hidden">
                    <div className="px-4 py-2.5 border-b border-white/10 bg-white/[0.03] flex items-start justify-between gap-3 text-[11px]">
                      <div className="min-w-0 space-y-1">
                        <div className="flex gap-2"><span className="text-slate-400 font-semibold shrink-0">To:</span><span className="font-mono text-sky-300 truncate">{mailPreview.to}</span></div>
                        <div className="flex gap-2"><span className="text-slate-400 font-semibold shrink-0">Subject:</span><span className="text-white font-bold leading-snug">{mailPreview.subject}</span></div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold shrink-0">dva-volleyball-hanoi.com</span>
                    </div>
                    <iframe title="Xem trước Email HTML" sandbox="" srcDoc={mailPreview.html} className="w-full h-[470px] bg-[#0B0D12] border-0 block" />
                  </div>
                )
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-white/10 bg-white/[0.03] flex flex-wrap items-center justify-between gap-2 shrink-0 text-xs">
              <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Chỉ gửi thật qua Resend khi bạn bấm xác nhận</span>
              </div>
              <div className="flex items-center gap-2 ml-auto">
                <button type="button" disabled={sendingMail} onClick={() => setMailModal(null)} className="px-4 py-2 rounded-full bg-white/[0.05] hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white font-semibold transition-colors cursor-pointer">Hủy</button>
                <button type="button" disabled={sendingMail || (mailModal.mode === 'BATCH' && batchPreviewTargets.length === 0)} onClick={() => void handleConfirmSendMail()} className="px-5 py-2 rounded-full bg-gradient-to-r from-red-600 to-orange-500 hover:brightness-110 disabled:opacity-50 text-white font-bold inline-flex items-center gap-1.5 shadow-lg shadow-orange-950/40 cursor-pointer transition-all">
                  {sendingMail ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /><span>Đang gửi...</span></> : <><Send className="w-3.5 h-3.5" /><span>{mailModal.mode === 'SINGLE' ? (overrideToEmail.trim() ? 'Gửi Email Test' : 'Gửi Email') : `Gửi thật (${batchPreviewTargets.length} mail)`}</span></>}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Inline VietQR Collection Modal */}
      {qrTarget && qrPayload && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80"
          onClick={() => setQrTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-[#0E1422] border border-white/15 shadow-2xl overflow-hidden text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h4 className="font-heading font-black text-sm text-white truncate">
                  {qrTarget.title}
                </h4>
                <p className="text-[11px] text-slate-400">
                  {qrPayload.bankName} · {qrPayload.accountNo}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQrTarget(null)}
                className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-300 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="flex flex-col items-center bg-white p-4 rounded-2xl">
                <img
                  src={qrPayload.qrUrl}
                  alt="VietQR MB Bank DVA"
                  className="w-52 h-52 object-contain"
                  referrerPolicy="no-referrer"
                />
                <span className="mt-2 text-[10px] font-bold uppercase tracking-wider text-slate-700">
                  Quét bằng App Ngân hàng hoặc MoMo
                </span>
              </div>

              <div className="space-y-2">
                <div className="p-2.5 rounded-xl bg-[#0B0F19] border border-white/10 flex items-center justify-between">
                  <div>
                    <span className="block text-[10px] text-slate-400 uppercase">Chủ tài khoản</span>
                    <span className="font-bold text-white">{qrPayload.accountName}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText('qr-acc', qrPayload.accountNo, 'Đã sao chép STK MB Bank')}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-orange-300 font-mono font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{qrPayload.accountNo}</span>
                  </button>
                </div>

                <div className="p-2.5 rounded-xl bg-[#0B0F19] border border-white/10 flex items-center justify-between">
                  <div>
                    <span className="block text-[10px] text-slate-400 uppercase">Số tiền / VĐV</span>
                    <span className="font-mono font-black text-sm text-[#FACC15] tabular-nums">
                      {qrTarget.amount > 0
                        ? `${qrTarget.amount.toLocaleString('vi-VN')} đ`
                        : 'Nhập tay khi chuyển'}
                    </span>
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-[#0B0F19] border border-white/10 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="block text-[10px] text-slate-400 uppercase">Nội dung CK (không dấu)</span>
                    <span className="font-mono font-bold text-emerald-300 break-all">
                      {qrPayload.transferContent}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      copyText('qr-memo', qrPayload.transferContent, 'Đã sao chép nội dung chuyển khoản')
                    }
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold shrink-0 cursor-pointer"
                  >
                    {copiedKey === 'qr-memo' ? 'Đã chép' : 'Copy'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {editTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md" onClick={() => !savingEdit && setEditTarget(null)}>
          <form onSubmit={handleSaveEdit} onClick={(e) => e.stopPropagation()} className="w-[92vw] max-w-lg max-h-[90dvh] overflow-y-auto bg-[#0D0F14]/95 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-[0_24px_80px_rgba(0,0,0,0.85)] text-white pb-[env(safe-area-inset-bottom)]">
            <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-2">
              <h4 className="font-heading font-black text-sm flex items-center gap-2">
                <Pencil className="w-4 h-4 text-[#F97316]" />
                <span>Chỉnh sửa thông tin VĐV</span>
              </h4>
              <button type="button" disabled={savingEdit} onClick={() => setEditTarget(null)} className="w-7 h-7 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center text-slate-300 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {editError && (
                <div className="sm:col-span-2 rounded-xl bg-red-500/15 border border-red-500/40 px-3 py-2 text-red-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <span>{editError}</span>
                </div>
              )}
              <div><label className="block text-slate-300 font-semibold mb-1">Họ tên *</label><input required value={editForm.fullName} onChange={(e) => setEditForm((f) => ({ ...f, fullName: e.target.value }))} className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] focus:border-[#F97316] text-white focus:outline-none" /></div>
              <div><label className="block text-slate-300 font-semibold mb-1">Số áo (0–99)</label><input type="number" min={0} max={99} value={editForm.jerseyNumber} onChange={(e) => setEditForm((f) => ({ ...f, jerseyNumber: e.target.value }))} className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] focus:border-[#F97316] text-white font-mono tabular-nums focus:outline-none" /></div>
              <div><label className="block text-slate-300 font-semibold mb-1">Năm sinh *</label><input type="number" required min={1950} max={2016} value={editForm.birthYear} onChange={(e) => setEditForm((f) => ({ ...f, birthYear: e.target.value }))} className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] focus:border-[#F97316] text-white font-mono tabular-nums focus:outline-none" /></div>
              <div><label className="block text-slate-300 font-semibold mb-1">Giới tính *</label><select value={editForm.gender} onChange={(e) => setEditForm((f) => ({ ...f, gender: e.target.value as PlayerGender }))} className="w-full px-3 py-2 rounded-xl bg-[#111622] border border-white/[0.1] focus:border-[#F97316] text-white focus:outline-none"><option value="FEMALE">♀ Nữ</option><option value="MALE">♂ Nam</option></select></div>
              <div><label className="block text-slate-300 font-semibold mb-1">SĐT / Zalo *</label><input required value={editForm.phone} onChange={(e) => setEditForm((f) => ({ ...f, phone: e.target.value }))} className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] focus:border-[#F97316] text-white font-mono tabular-nums focus:outline-none" /></div>
              <div><label className="block text-slate-300 font-semibold mb-1">Email *</label><input type="email" required value={editForm.email} onChange={(e) => setEditForm((f) => ({ ...f, email: e.target.value }))} className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] focus:border-[#F97316] text-white focus:outline-none" /></div>
              <div><label className="block text-slate-300 font-semibold mb-1">Vị trí *</label><select value={editForm.position} onChange={(e) => setEditForm((f) => ({ ...f, position: e.target.value as VolleyballPosition }))} className="w-full px-3 py-2 rounded-xl bg-[#111622] border border-white/[0.1] focus:border-[#F97316] text-white focus:outline-none">{POSITION_QUOTA_ORDER.map((pos) => <option key={pos} value={pos}>{pos} — {POS_META[pos].vi}</option>)}</select></div>
              <div><label className="block text-slate-300 font-semibold mb-1">Hạng USAV *</label><select value={editForm.skillRank} onChange={(e) => setEditForm((f) => ({ ...f, skillRank: e.target.value as SkillRank }))} className="w-full px-3 py-2 rounded-xl bg-[#111622] border border-white/[0.1] focus:border-[#F97316] text-white font-mono focus:outline-none">{SKILL_RANKS.map((r) => <option key={r} value={r}>USAV {r}</option>)}</select></div>
              <div><label className="block text-slate-300 font-semibold mb-1">Bật đà (cm)</label><input type="number" min={150} max={420} value={editForm.spikeTouch} onChange={(e) => setEditForm((f) => ({ ...f, spikeTouch: e.target.value }))} className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] focus:border-[#F97316] text-white font-mono tabular-nums focus:outline-none" /></div>
              <div><label className="block text-slate-300 font-semibold mb-1">Chắn (cm)</label><input type="number" min={140} max={400} value={editForm.blockTouch} onChange={(e) => setEditForm((f) => ({ ...f, blockTouch: e.target.value }))} className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] focus:border-[#F97316] text-white font-mono tabular-nums focus:outline-none" /></div>
              <div className="sm:col-span-2"><label className="block text-slate-300 font-semibold mb-1">Ghi chú ngắn</label><input maxLength={200} value={editForm.note} onChange={(e) => setEditForm((f) => ({ ...f, note: e.target.value }))} className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] focus:border-[#F97316] text-white focus:outline-none" /></div>
            </div>
            <div className="px-5 py-3.5 border-t border-white/10 flex items-center justify-end gap-2 text-xs">
              <button type="button" disabled={savingEdit} onClick={() => setEditTarget(null)} className="px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-slate-200 font-bold cursor-pointer">Hủy</button>
              <button type="submit" disabled={savingEdit} className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#8B0000] to-[#F97316] hover:brightness-110 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50">{savingEdit && <Loader2 className="w-3.5 h-3.5 animate-spin" />}<span>Lưu thay đổi</span></button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
