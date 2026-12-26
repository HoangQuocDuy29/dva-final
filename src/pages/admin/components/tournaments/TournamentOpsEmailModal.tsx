import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Loader2,
  Mail,
  Send,
  Users,
  X,
} from 'lucide-react';
import { Tournament } from '../../../../types';
import { tournamentService } from '../../../../services/api';
import {
  TournamentOpsEmailType,
  buildTeamApprovedCaptainEmail,
  buildAthleteApprovedEmail,
  buildCaptainNoticeEmail,
  buildEliminationThankYouEmail,
  buildPodiumCongratsEmail,
  buildScheduleAndPoolsEmail,
} from '../../../../shared/tournamentOpsEmail';

type ModalTab = 'EDIT' | 'PREVIEW';

interface TournamentOpsEmailModalProps {
  isOpen: boolean;
  tournament: Tournament;
  initialType?: TournamentOpsEmailType;
  initialTeamId?: string;
  initialPlayerId?: string;
  initialTab?: ModalTab;
  contextBanner?: string;
  onClose: () => void;
  notify: (msg: string, durationMs?: number) => void;
}

interface PreviewRecipient {
  key: string;
  name: string;
  email: string;
  teamName: string;
  subject: string;
  html: string;
}

const TEMPLATES: Array<{ id: TournamentOpsEmailType; label: string; desc: string }> = [
  {
    id: 'TEAM_APPROVED',
    label: '0. Chấp thuận đội — Gửi Đội trưởng (Team Approved)',
    desc: 'Gửi email song ngữ VI/EN báo đội đã được BTC chấp thuận, kèm link mời VĐV & liên hệ Nathan tới Đội trưởng.',
  },
  {
    id: 'APPROVED',
    label: '1. Kết quả duyệt VĐV (Athlete Approved)',
    desc: 'Gửi email xác nhận duyệt chính thức kèm tên đội, số áo & vị trí tới các VĐV VERIFIED (Resend Batch).',
  },
  {
    id: 'SCHEDULE_POOLS',
    label: '2. Schedule, Pools & Venue',
    desc: 'Send Bracket/Schedule links, BTL Thong Tin gate/venue images & 30-min arrival reminder.',
  },
  {
    id: 'ELIMINATION',
    label: '3. Elimination Thank-You',
    desc: 'Thank eliminated teams (non-podium) with optional photo album link.',
  },
  {
    id: 'PODIUM',
    label: '4. Podium Top 1–2–3',
    desc: 'Congratulate 1st, 2nd & 3rd place teams + DVA scrimmage invite.',
  },
  {
    id: 'CAPTAIN_NOTICE',
    label: '5. Captain / Coach Notice',
    desc: 'Send custom operational notice (fees, draw, roster lock, emergency) to Captains only.',
  },
];

const RANK_LABELS: Record<number, string> = {
  1: '1st Place — Champion 🥇',
  2: '2nd Place — Runner-Up 🥈',
  3: '3rd Place — Bronze 🥉',
};

export const TournamentOpsEmailModal: React.FC<TournamentOpsEmailModalProps> = ({
  isOpen,
  tournament,
  initialType = 'SCHEDULE_POOLS',
  initialTeamId = '',
  initialPlayerId = '',
  initialTab = 'EDIT',
  contextBanner,
  onClose,
  notify,
}) => {
  const [activeTab, setActiveTab] = useState<ModalTab>(initialTab);
  const [type, setType] = useState<TournamentOpsEmailType>(initialType);
  const [teamId, setTeamId] = useState(initialTeamId);
  const [playerId, setPlayerId] = useState(initialPlayerId);
  const [albumUrl, setAlbumUrl] = useState('');
  const [customSubject, setCustomSubject] = useState('');
  const [customMessage, setCustomMessage] = useState('');
  const [previewIdx, setPreviewIdx] = useState(0);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setType(initialType);
    setTeamId(initialTeamId);
    setPlayerId(initialPlayerId);
    setActiveTab(initialTab);
    setPreviewIdx(0);
    setAlbumUrl('');
    setCustomSubject('');
    setCustomMessage('');
  }, [isOpen, initialType, initialTeamId, initialPlayerId, initialTab]);

  const { recipients, missingEmailCount } = useMemo(() => {
    const out: PreviewRecipient[] = [];
    const seen = new Set<string>();
    let missing = 0;

    const targetTeams = teamId
      ? tournament.teams.filter((tm) => tm.id === teamId)
      : tournament.teams.filter((tm) => tm.teamStatus !== 'REJECTED');

    const pushUnique = (
      key: string,
      name: string,
      rawEmail: string | null | undefined,
      teamName: string,
      built: { subject: string; html: string }
    ) => {
      const clean = String(rawEmail || '').trim().toLowerCase();
      if (!clean || !clean.includes('@')) {
        missing += 1;
        return;
      }
      if (seen.has(clean)) return;
      seen.add(clean);
      out.push({ key, name, email: clean, teamName, subject: built.subject, html: built.html });
    };

    for (const tm of targetTeams) {
      const teamPlayers = tournament.players.filter(
        (p) =>
          p.teamId === tm.id &&
          (p.eligibilityStatus === 'VERIFIED' || p.eligibilityStatus === 'RESERVE')
      );

      if (type === 'TEAM_APPROVED') {
        pushUnique(
          `team-cap-${tm.id}`,
          tm.captainName || `Captain (${tm.name})`,
          tm.captainEmail,
          tm.name,
          buildTeamApprovedCaptainEmail({
            tournamentName: tournament.name,
            tournamentSlug: tournament.slug,
            teamName: tm.name,
            captainName: tm.captainName || 'Captain',
            startDate: tournament.startDate,
            startTime: tournament.startTime,
            endTime: tournament.endTime,
            location: tournament.location,
            inviteCode: tm.inviteCode,
            customNote: customMessage.trim() || undefined,
          })
        );
      } else if (type === 'APPROVED') {
        for (const pl of teamPlayers) {
          if (pl.eligibilityStatus !== 'VERIFIED') continue;
          if (playerId && pl.id !== playerId) continue;
          pushUnique(
            pl.id,
            pl.fullName,
            pl.email,
            tm.name,
            buildAthleteApprovedEmail({
              tournamentName: tournament.name,
              tournamentSlug: tournament.slug,
              athleteName: pl.fullName,
              teamName: tm.name,
              jerseyNumber: pl.jerseyNumber,
              position: pl.position,
              startDate: tournament.startDate,
              customNote: customMessage.trim() || undefined,
            })
          );
        }
      } else if (type === 'CAPTAIN_NOTICE') {
        const inviteLink = tm.inviteCode
          ? `https://dva-volleyball-hanoi.com/tournaments/${tournament.slug}/join?team=${tm.inviteCode}`
          : undefined;
        pushUnique(
          `cap-${tm.id}`,
          tm.captainName || 'Captain',
          tm.captainEmail,
          tm.name,
          buildCaptainNoticeEmail({
            tournamentName: tournament.name,
            captainName: tm.captainName || 'Captain',
            teamName: tm.name,
            customSubject: customSubject.trim() || '(Chưa nhập tiêu đề thông báo)',
            customMessage: customMessage.trim() || '(Chưa nhập nội dung thông báo)',
            inviteLink,
          })
        );
      } else if (type === 'SCHEDULE_POOLS') {
        if (tm.captainEmail) {
          pushUnique(
            `cap-${tm.id}`,
            tm.captainName || tm.name,
            tm.captainEmail,
            tm.name,
            buildScheduleAndPoolsEmail({
              tournamentName: tournament.name,
              tournamentSlug: tournament.slug,
              recipientName: tm.captainName || tm.name,
              teamName: tm.name,
              pool: tm.pool,
              startDate: tournament.startDate,
              startTime: tournament.startTime,
              location: tournament.location,
              mapsUrl: tournament.mapsUrl,
            })
          );
        }
        for (const pl of teamPlayers) {
          pushUnique(
            pl.id,
            pl.fullName,
            pl.email,
            tm.name,
            buildScheduleAndPoolsEmail({
              tournamentName: tournament.name,
              tournamentSlug: tournament.slug,
              recipientName: pl.fullName,
              teamName: tm.name,
              pool: tm.pool,
              startDate: tournament.startDate,
              startTime: tournament.startTime,
              location: tournament.location,
              mapsUrl: tournament.mapsUrl,
            })
          );
        }
      } else if (type === 'ELIMINATION') {
        if (tm.finalRank && tm.finalRank <= 3) continue;
        if (tm.captainEmail) {
          pushUnique(
            `cap-${tm.id}`,
            tm.captainName || tm.name,
            tm.captainEmail,
            tm.name,
            buildEliminationThankYouEmail({
              tournamentName: tournament.name,
              recipientName: tm.captainName || tm.name,
              teamName: tm.name,
              albumUrl: albumUrl.trim() || undefined,
            })
          );
        }
        for (const pl of teamPlayers) {
          pushUnique(
            pl.id,
            pl.fullName,
            pl.email,
            tm.name,
            buildEliminationThankYouEmail({
              tournamentName: tournament.name,
              recipientName: pl.fullName,
              teamName: tm.name,
              albumUrl: albumUrl.trim() || undefined,
            })
          );
        }
      } else if (type === 'PODIUM') {
        if (!tm.finalRank || tm.finalRank < 1 || tm.finalRank > 3) continue;
        const rankLabel = RANK_LABELS[tm.finalRank] || `Rank #${tm.finalRank}`;
        if (tm.captainEmail) {
          pushUnique(
            `cap-${tm.id}`,
            tm.captainName || tm.name,
            tm.captainEmail,
            tm.name,
            buildPodiumCongratsEmail({
              tournamentName: tournament.name,
              recipientName: tm.captainName || tm.name,
              teamName: tm.name,
              rankLabel,
              albumUrl: albumUrl.trim() || undefined,
            })
          );
        }
        for (const pl of teamPlayers) {
          pushUnique(
            pl.id,
            pl.fullName,
            pl.email,
            tm.name,
            buildPodiumCongratsEmail({
              tournamentName: tournament.name,
              recipientName: pl.fullName,
              teamName: tm.name,
              rankLabel,
              albumUrl: albumUrl.trim() || undefined,
            })
          );
        }
      }
    }

    return { recipients: out, missingEmailCount: missing };
  }, [tournament, type, teamId, playerId, albumUrl, customSubject, customMessage]);

  useEffect(() => {
    if (previewIdx >= recipients.length) setPreviewIdx(0);
  }, [recipients.length, previewIdx]);

  if (!isOpen) return null;

  const selectedPlayer = playerId
    ? tournament.players.find((p) => p.id === playerId) || null
    : null;
  const activePreview = recipients[previewIdx] || recipients[0] || null;
  const captainNoticeIncomplete =
    type === 'CAPTAIN_NOTICE' && (!customSubject.trim() || !customMessage.trim());

  const handleConfirmSend = async () => {
    if (captainNoticeIncomplete) {
      setActiveTab('EDIT');
      notify('Vui lòng nhập tiêu đề và nội dung thông báo Captain trước khi gửi.');
      return;
    }
    if (recipients.length === 0) {
      notify('Chưa có người nhận hợp lệ có địa chỉ email để gửi.');
      return;
    }
    setSending(true);
    try {
      const res = await tournamentService.sendOpsEmails(tournament.id, {
        type,
        teamId: teamId || undefined,
        playerId: type === 'APPROVED' && playerId ? playerId : undefined,
        albumUrl: albumUrl.trim() || undefined,
        customSubject: customSubject.trim() || undefined,
        customMessage: customMessage.trim() || undefined,
      });
      if (res.totalTargeted === 0) {
        notify('Không tìm thấy người nhận có địa chỉ email hợp lệ.');
      } else {
        notify(
          `Đã gửi Resend Batch: ${res.sentCount}/${res.totalTargeted} email thành công (${res.batchesCount} batch)${res.failedCount > 0 ? ` · ${res.failedCount} lỗi` : ''}.`,
          6000
        );
        onClose();
      }
    } catch (err: any) {
      notify(err?.message || 'Unable to send operational batch emails.');
    } finally {
      setSending(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-4 bg-[#07090E]/85 backdrop-blur-md"
      onClick={() => !sending && onClose()}
    >
      <div
        className="w-full max-w-2xl max-h-[92dvh] flex flex-col bg-[#0B0E15] border border-white/15 rounded-3xl shadow-2xl overflow-hidden text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 bg-white/[0.02] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#8B0000] to-[#F97316] flex items-center justify-center text-white shrink-0">
              <Mail className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-heading font-black text-sm sm:text-base text-white truncate">
                Xem Trước &amp; Gửi Email Giải Đấu (Resend Batch)
              </h3>
              <p className="text-[11px] text-slate-400 truncate">
                {tournament.name} · Chunked 100/batch (Zero 429) · Chỉ gửi khi xác nhận
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={sending}
            onClick={onClose}
            aria-label="Đóng"
            className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center text-slate-300 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Context Banner (when opened from Duyệt VĐV / Duyệt cả đội) */}
        {contextBanner && (
          <div className="px-5 py-2.5 bg-emerald-950/40 border-b border-emerald-500/30 text-emerald-200 text-xs flex items-center gap-2 shrink-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{contextBanner}</span>
          </div>
        )}

        {/* Segmented Tabs: Edit vs Preview */}
        <div className="px-5 py-3 border-b border-white/10 bg-white/[0.015] shrink-0 text-xs">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/[0.08]">
            <button
              type="button"
              onClick={() => setActiveTab('EDIT')}
              className={`py-1.5 px-3 rounded-lg font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                activeTab === 'EDIT'
                  ? 'bg-gradient-to-r from-[#8B0000] to-[#F97316] text-white'
                  : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <span>Cấu hình &amp; Nội dung</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('PREVIEW')}
              className={`py-1.5 px-3 rounded-lg font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                activeTab === 'PREVIEW'
                  ? 'bg-gradient-to-r from-[#8B0000] to-[#F97316] text-white'
                  : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Xem trước Email (Preview · {recipients.length})</span>
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-5 space-y-4 text-xs">
          {activeTab === 'EDIT' ? (
            <>
              <div>
                <label className="block text-slate-300 font-bold mb-1.5">Mẫu Email (Template)</label>
                <div className="space-y-1.5">
                  {TEMPLATES.map((tpl) => (
                    <label
                      key={tpl.id}
                      className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                        type === tpl.id
                          ? 'bg-orange-500/15 border-orange-500/50 text-white'
                          : 'bg-white/[0.02] border-white/10 text-slate-300 hover:bg-white/[0.05]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="ops-email-type"
                        checked={type === tpl.id}
                        onChange={() => {
                          setType(tpl.id);
                          if (tpl.id !== 'APPROVED') setPlayerId('');
                        }}
                        className="accent-[#F97316] mt-0.5"
                      />
                      <div>
                        <div className="font-bold">{tpl.label}</div>
                        <div className="text-[11px] text-slate-400">{tpl.desc}</div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Đội nhận (Target Team)</label>
                  <select
                    value={teamId}
                    onChange={(e) => {
                      setTeamId(e.target.value);
                      setPlayerId('');
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-[#090D16] border border-white/15 text-white"
                  >
                    <option value="">Tất cả các đội hợp lệ (All Eligible Teams)</option>
                    {tournament.teams.map((tm) => (
                      <option key={tm.id} value={tm.id}>
                        {tm.name} {tm.pool ? `(Pool ${tm.pool})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {type === 'APPROVED' && (
                  <div>
                    <label className="block text-slate-300 font-bold mb-1">Phạm vi VĐV (Scope)</label>
                    <div className="px-3 py-2 rounded-xl bg-[#090D16] border border-white/15 flex items-center justify-between gap-2">
                      <span className="truncate text-slate-200 font-semibold">
                        {selectedPlayer
                          ? `1 VĐV: ${selectedPlayer.fullName} (#${selectedPlayer.jerseyNumber})`
                          : `Toàn bộ VĐV VERIFIED (${recipients.length})`}
                      </span>
                      {selectedPlayer && (
                        <button
                          type="button"
                          onClick={() => setPlayerId('')}
                          className="text-[11px] font-bold text-orange-300 hover:underline shrink-0 cursor-pointer"
                        >
                          Gửi cả đội
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {(type === 'APPROVED' || type === 'TEAM_APPROVED') && (
                <div>
                  <label className="block text-slate-300 font-bold mb-1">
                    Ghi chú bổ sung từ BTC <span className="text-slate-500 font-normal">(tùy chọn — ẩn nếu để trống)</span>
                  </label>
                  <textarea
                    rows={2}
                    maxLength={1000}
                    value={customMessage}
                    onChange={(e) => setCustomMessage(e.target.value)}
                    placeholder="VD: Hẹn gặp cả đội lúc 08:30 sáng ngày 24/01/2027 tại 155 Trường Chinh..."
                    className="w-full px-3 py-2 rounded-xl bg-[#090D16] border border-white/15 text-white"
                  />
                </div>
              )}

              {(type === 'ELIMINATION' || type === 'PODIUM') && (
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Photo Album URL (Optional)</label>
                  <input
                    type="url"
                    value={albumUrl}
                    onChange={(e) => setAlbumUrl(e.target.value)}
                    placeholder="https://drive.google.com/..."
                    className="w-full px-3 py-2 rounded-xl bg-[#090D16] border border-white/15 text-white"
                  />
                </div>
              )}

              {type === 'CAPTAIN_NOTICE' && (
                <>
                  <div>
                    <label className="block text-slate-300 font-bold mb-1">Notice Subject *</label>
                    <input
                      type="text"
                      required
                      value={customSubject}
                      onChange={(e) => setCustomSubject(e.target.value)}
                      placeholder="e.g. Pool Draw Results & Roster Lock Deadline"
                      className="w-full px-3 py-2 rounded-xl bg-[#090D16] border border-white/15 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-bold mb-1">Notice Message *</label>
                    <textarea
                      rows={4}
                      required
                      value={customMessage}
                      onChange={(e) => setCustomMessage(e.target.value)}
                      placeholder="Enter instructions for Team Captains / Coaches..."
                      className="w-full px-3 py-2 rounded-xl bg-[#090D16] border border-white/15 text-white"
                    />
                  </div>
                </>
              )}
            </>
          ) : (
            <div className="space-y-3">
              {/* Scope + Recipient Switcher */}
              <div className="rounded-2xl bg-[#090D16] border border-white/10 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-slate-200 font-bold">
                    <Users className="w-4 h-4 text-orange-400 shrink-0" />
                    <span>
                      Người nhận hợp lệ:{' '}
                      <strong className="font-mono text-emerald-300">{recipients.length} email</strong>
                    </span>
                  </div>
                  {type === 'APPROVED' && selectedPlayer && (
                    <button
                      type="button"
                      onClick={() => setPlayerId('')}
                      className="px-2.5 py-1 rounded-lg bg-orange-500/15 hover:bg-orange-500/25 border border-orange-400/35 text-orange-200 font-bold text-[11px] cursor-pointer"
                    >
                      Đang lọc 1 VĐV · Chuyển sang cả đội
                    </button>
                  )}
                </div>

                {missingEmailCount > 0 && (
                  <div className="rounded-xl bg-amber-950/35 border border-amber-500/35 px-3 py-2 text-[11px] text-amber-200 flex items-center gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>
                      Có <strong>{missingEmailCount}</strong> người trong phạm vi chọn chưa có địa chỉ email (sẽ tự động bỏ qua).
                    </span>
                  </div>
                )}

                {recipients.length > 1 && (
                  <div className="flex items-center gap-2 pt-1">
                    <label className="text-[11px] text-slate-400 font-semibold shrink-0">
                      Xem mẫu của:
                    </label>
                    <select
                      value={previewIdx}
                      onChange={(e) => setPreviewIdx(Number(e.target.value))}
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#111827] border border-white/15 text-white text-[11px]"
                    >
                      {recipients.map((r, idx) => (
                        <option key={r.key} value={idx}>
                          {idx + 1}. {r.name} ({r.teamName}) &lt;{r.email}&gt;
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Rendered Live Email Preview */}
              {activePreview ? (
                <div className="rounded-2xl border border-white/10 bg-[#090D16] overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-white/10 bg-white/[0.03] flex items-start justify-between gap-3 text-[11px]">
                    <div className="min-w-0 space-y-1">
                      <div className="flex gap-2">
                        <span className="text-slate-400 font-semibold shrink-0">To:</span>
                        <span className="font-mono text-sky-300 truncate">
                          {activePreview.name} &lt;{activePreview.email}&gt;
                          {recipients.length > 1 ? ` (+${recipients.length - 1} người nhận khác)` : ''}
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <span className="text-slate-400 font-semibold shrink-0">Subject:</span>
                        <span className="text-white font-bold leading-snug">{activePreview.subject}</span>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold shrink-0">
                      Resend HTML
                    </span>
                  </div>
                  <iframe
                    key={`${activePreview.key}-${activePreview.subject}-${activePreview.html.length}`}
                    title="Xem trước Email Kết quả duyệt (Resend HTML)"
                    sandbox=""
                    srcDoc={activePreview.html}
                    className="w-full h-[430px] bg-[#0B0F19] border-0 block"
                  />
                </div>
              ) : (
                <div className="rounded-2xl border border-white/10 bg-[#090D16] p-8 text-center space-y-2">
                  <Mail className="w-8 h-8 text-slate-600 mx-auto" />
                  <p className="font-bold text-slate-200">
                    Chưa có người nhận có địa chỉ email hợp lệ
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Kiểm tra lại đội đang chọn hoặc đảm bảo VĐV đã được duyệt (`VERIFIED`) và có điền email.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-white/10 bg-white/[0.02] flex flex-wrap items-center justify-between gap-2 shrink-0 text-xs">
          <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Chỉ gửi thật qua Resend Batch khi bấm xác nhận</span>
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              disabled={sending}
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 font-bold cursor-pointer"
            >
              Đóng / Để sau
            </button>
            {activeTab === 'EDIT' ? (
              <button
                type="button"
                disabled={sending}
                onClick={() => setActiveTab('PREVIEW')}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#8B0000] to-[#F97316] hover:brightness-110 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Xem trước Email ({recipients.length})</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={sending || recipients.length === 0 || captainNoticeIncomplete}
                onClick={() => void handleConfirmSend()}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#8B0000] to-[#F97316] hover:brightness-110 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {sending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>
                  {sending
                    ? 'Đang gửi...'
                    : `Xác nhận gửi thật (${recipients.length} mail)`}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
