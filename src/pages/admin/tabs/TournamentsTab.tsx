import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Check,
  ChevronDown,
  ClipboardCheck,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  Gift,
  Image as ImageIcon,
  Loader2,
  Lock,
  Mail,
  Megaphone,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Trophy,
  Unlock,
  Users,
  Wallet,
  CalendarClock,
  X,
} from 'lucide-react';
import { Tournament, TournamentFinanceSummary } from '../../../types';
import { TournamentOpsEmailType } from '../../../shared/tournamentOpsEmail';
import { tournamentService } from '../../../services/api';
import {
  computeTotalCashPrize,
  formatTournamentScheduleDisplay,
  resolveTournamentPrizeMode,
} from '../../../shared/tournaments';
import { collectPrizeShowcaseImageUrls } from '../../../shared/prizeShowcase';
import { useAdminDashboard } from '../context/AdminDashboardContext';
import { useAdminMetrics } from '../hooks/useAdminMetrics';
import { TournamentFormModal } from '../components/tournaments/TournamentFormModal';
import { TeamsFeesPanel } from '../components/tournaments/TeamsFeesPanel';
import { CourtsideMatchesPanel } from '../components/tournaments/CourtsideMatchesPanel';
import { OfficialsPanel } from '../components/tournaments/OfficialsPanel';
import { DreamTeamAwardsPanel } from '../components/tournaments/DreamTeamAwardsPanel';
import { PrizeShowcaseEditorPanel } from '../components/tournaments/PrizeShowcaseEditorPanel';
import { CheckInRosterPanel } from '../components/tournaments/CheckInRosterPanel';
import { TournamentOpsEmailModal } from '../components/tournaments/TournamentOpsEmailModal';
import { MarketingNewsletterModal } from '../components/tournaments/MarketingNewsletterModal';

type AdminTourSubTab = 'TEAMS' | 'CHECKIN' | 'MATCHES' | 'PRIZES' | 'OFFICIALS' | 'AWARDS';

const statusDotClass = (status: Tournament['status']) =>
  status === 'ONGOING'
    ? 'bg-red-500 animate-pulse'
    : status === 'UPCOMING'
      ? 'bg-sky-400'
      : 'bg-emerald-400';

const TournamentSelectorDropdown: React.FC<{
  tournaments: Tournament[];
  selected: Tournament | null;
  onSelect: (id: string) => void;
  showModeBadge?: boolean;
}> = ({ tournaments, selected, onSelect, showModeBadge = true }) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const { activeGroup, completedGroup } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q ? tournaments.filter((t) => t.name.toLowerCase().includes(q)) : tournaments;
    return {
      activeGroup: filtered.filter((t) => t.status === 'ONGOING' || t.status === 'UPCOMING'),
      completedGroup: filtered.filter((t) => t.status !== 'ONGOING' && t.status !== 'UPCOMING'),
    };
  }, [tournaments, query]);

  if (!selected) return null;

  const renderGroup = (title: string, items: Tournament[]) =>
    items.length === 0 ? null : (
      <div className="space-y-1">
        <div className="px-2.5 pt-1.5 pb-0.5 text-[10px] font-black uppercase tracking-wider text-slate-400">
          {title} ({items.length})
        </div>
        {items.map((t) => {
          const isCurrent = t.id === selected.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                onSelect(t.id);
                setOpen(false);
                setQuery('');
              }}
              className={`w-full px-3 py-2.5 rounded-xl text-left text-xs flex items-center justify-between gap-2.5 transition-colors cursor-pointer ${
                isCurrent
                  ? 'bg-orange-500/15 border border-orange-500/40 text-white font-bold'
                  : 'hover:bg-white/[0.06] text-slate-200 border border-transparent'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className={`w-2 h-2 rounded-full shrink-0 ${statusDotClass(t.status)}`} />
                <span className="truncate">{t.name}</span>
                {showModeBadge && (
                  <span className="text-[10px] font-mono text-slate-400 shrink-0">
                    ({t.mode === 'HOSTED' ? 'Hosted' : 'Away'})
                  </span>
                )}
                {!t.isActive && (
                  <span className="px-1.5 py-0.5 rounded bg-white/[0.08] text-slate-300 text-[9px] font-bold shrink-0">
                    DRAFT
                  </span>
                )}
              </div>
              {isCurrent && <Check className="w-3.5 h-3.5 text-orange-400 shrink-0" />}
            </button>
          );
        })}
      </div>
    );

  return (
    <div ref={wrapRef} className="relative w-full sm:w-auto sm:max-w-lg">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className="w-full sm:min-w-[340px] px-4 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs font-bold text-white flex items-center justify-between gap-3 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/40"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${statusDotClass(selected.status)}`} />
          <span className="truncate">{selected.name}</span>
          {showModeBadge && (
            <span className="px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/10 text-[10px] font-mono text-slate-300 shrink-0">
              ({selected.mode === 'HOSTED' ? 'Hosted' : 'Away'})
            </span>
          )}
          {!selected.isActive && (
            <span className="px-1.5 py-0.5 rounded bg-white/[0.08] text-slate-300 text-[9px] shrink-0">
              DRAFT
            </span>
          )}
        </div>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180 text-orange-400' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 right-0 sm:right-auto sm:w-[430px] mt-2 z-50 bg-[#0B0F17]/95 backdrop-blur-xl border border-white/10 rounded-xl shadow-2xl p-2 space-y-2 max-h-80 overflow-y-auto no-scrollbar"
        >
          {tournaments.length > 4 && (
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm nhanh theo tên giải đấu..."
                className="w-full pl-8 pr-3 py-2 rounded-lg bg-white/[0.04] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500/50"
              />
            </div>
          )}

          {activeGroup.length === 0 && completedGroup.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-500">Không tìm thấy giải đấu phù hợp.</p>
          ) : (
            <>
              {renderGroup('Upcoming / Active', activeGroup)}
              {renderGroup('Completed', completedGroup)}
            </>
          )}
        </div>
      )}
    </div>
  );
};

function toFinanceSummary(t: Tournament): TournamentFinanceSummary {
  return {
    id: t.id,
    name: t.name,
    slug: t.slug,
    mode: t.mode,
    status: t.status,
    startDate: t.startDate,
    entryFeePerTeam: t.entryFeePerTeam,
    maxTeams: t.maxTeams,
    teams: (t.teams || []).map((tm) => ({
      id: tm.id,
      name: tm.name,
      paymentStatus: tm.paymentStatus,
      entryFeeAmount: tm.entryFeeAmount,
      paidAt: tm.paidAt,
      createdAt: tm.createdAt,
    })),
  };
}

export const TournamentsTab: React.FC = () => {
  const {
    isSuperAdmin,
    isAdmin,
    isRef,
    notify,
    data: { tournamentsList },
    setData: { setTournamentsList, setTournamentsSummary },
  } = useAdminDashboard();
  // SUPERADMIN: full control (create/edit/delete tournament, finance, PII).
  // ADMIN: tournament operations (Court A/B, teams/rosters, scoring, officials, awards; NO finance/PII/delete).
  // REF: single-screen Live Matches / Scoring filtered by Court A / Court B.
  const canOperateTournament = isSuperAdmin || isAdmin;
  const readOnly = !isSuperAdmin;
  const metrics = useAdminMetrics();

  const [selectedId, setSelectedId] = useState<string>('');
  const [subTab, setSubTab] = useState<AdminTourSubTab>('TEAMS');
  const [formOpen, setFormOpen] = useState(false);
  const [editingTournament, setEditingTournament] = useState<Tournament | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Tournament | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [opsEmailConfig, setOpsEmailConfig] = useState<{
    open: boolean;
    type: TournamentOpsEmailType;
    teamId?: string;
    playerId?: string;
    tab: 'EDIT' | 'PREVIEW';
    banner?: string;
  }>({ open: false, type: 'SCHEDULE_POOLS', tab: 'EDIT' });
  const [newsletterOpen, setNewsletterOpen] = useState(false);

  useEffect(() => {
    if (tournamentsList.length > 0 && !tournamentsList.some((t) => t.id === selectedId)) {
      setSelectedId(tournamentsList[0].id);
    }
  }, [tournamentsList, selectedId]);

  const selectedTournament = useMemo(
    () => tournamentsList.find((t) => t.id === selectedId) || tournamentsList[0] || null,
    [tournamentsList, selectedId]
  );

  useEffect(() => {
    if (selectedTournament && selectedTournament.mode !== 'PARTICIPATING' && subTab === 'CHECKIN') {
      setSubTab('TEAMS');
    }
  }, [selectedTournament, subTab]);

  const refreshTournaments = async () => {
    const fresh = await tournamentService.getTournaments({ adminMode: true });
    setTournamentsList(fresh);
    setTournamentsSummary(fresh.filter((t) => t.mode === 'HOSTED').map(toFinanceSummary));
  };

  const handleSaveTournament = async (payload: Partial<Tournament>, existingId?: string) => {
    if (existingId) {
      const updated = await tournamentService.updateTournament(existingId, payload);
      setTournamentsList((prev) => prev.map((t) => (t.id === existingId ? updated : t)));
      setSelectedId(updated.id);
      notify(`Updated tournament "${updated.name}".`);
    } else {
      const created = await tournamentService.createTournament(payload);
      setTournamentsList((prev) => [created, ...prev]);
      setSelectedId(created.id);
      notify(`Created tournament "${created.name}".`);
    }
    await refreshTournaments();
  };

  const handleToggleVisibility = async (t: Tournament) => {
    try {
      const updated = await tournamentService.toggleVisibility(t.id, !t.isActive);
      setTournamentsList((prev) => prev.map((item) => (item.id === t.id ? updated : item)));
      notify(`"${t.name}" is now ${updated.isActive ? 'Published' : 'Hidden (Draft)'}.`);
    } catch (err: any) {
      notify(err?.message || 'Unable to toggle visibility.');
    }
  };

  const handleToggleRegistration = async (t: Tournament) => {
    try {
      const updated = await tournamentService.toggleRegistration(t.id, !t.isRegistrationOpen);
      setTournamentsList((prev) => prev.map((item) => (item.id === t.id ? updated : item)));
      notify(`Registration for "${t.name}" is now ${updated.isRegistrationOpen ? 'OPEN' : 'CLOSED'}.`);
    } catch (err: any) {
      notify(err?.message || 'Unable to toggle registration.');
    }
  };

  const handleToggleRosterLock = async (t: Tournament) => {
    try {
      const updated = await tournamentService.toggleRosterLock(t.id, !t.isRosterLocked);
      setTournamentsList((prev) => prev.map((item) => (item.id === t.id ? updated : item)));
      notify(
        updated.isRosterLocked
          ? `Locked official rosters for "${t.name}". External roster changes blocked.`
          : `Unlocked official rosters for "${t.name}".`
      );
    } catch (err: any) {
      notify(err?.message || 'Unable to toggle roster lock.');
    }
  };

  const handleDeleteTournament = (t: Tournament) => {
    setDeleteTarget(t);
  };

  const handleConfirmHardDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      const res = await tournamentService.deleteTournament(deleteTarget.id);
      await refreshTournaments();
      const cloudNote =
        res.cloudinary && res.cloudinary.purged > 0
          ? ` · Đã xóa ${res.cloudinary.purged} ảnh trên Cloudinary`
          : '';
      notify(`Đã xóa vĩnh viễn giải "${deleteTarget.name}"${cloudNote}.`, 5000);
      setDeleteTarget(null);
    } catch (err: any) {
      notify(err?.message || 'Unable to delete tournament.');
    } finally {
      setDeleting(false);
    }
  };

  const countTournamentCloudImages = (t: Tournament): number => {
    const urls = new Set<string>();
    [
      t.bannerUrl,
      t.rulesPosterUrl,
      t.timelinePosterUrl,
      t.rulesPdfViUrl,
      t.rulesPdfEnUrl,
      t.podiumOverride?.firstLogo,
      t.podiumOverride?.secondLogo,
      t.podiumOverride?.thirdLogo,
      ...(t.teams || []).map((tm) => tm.logoUrl),
      ...(t.officials || []).map((o) => o.avatarUrl),
      ...collectPrizeShowcaseImageUrls(t.prizeShowcase),
    ].forEach((u) => {
      if (u && u.includes('res.cloudinary.com') && u.includes('dva_club/tournaments/')) {
        urls.add(u);
      }
    });
    return urls.size;
  };

  const copyLink = (key: string, path: string) => {
    const full = `${window.location.origin}${path}`;
    navigator.clipboard.writeText(full);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
    notify(`Copied link: ${full}`);
  };

  const totalTeamsAcrossTournaments = useMemo(
    () => tournamentsList.reduce((sum, t) => sum + (t.teams?.length || 0), 0),
    [tournamentsList]
  );
  const totalMatchesAcrossTournaments = useMemo(
    () => tournamentsList.reduce((sum, t) => sum + (t.matches?.length || 0), 0),
    [tournamentsList]
  );

  const kpis = readOnly
    ? [
        {
          icon: Trophy,
          label: 'Total Tournaments',
          value: `${tournamentsList.length} (${metrics.hostedTournamentsCount} Hosted)`,
          tone: 'text-[#38BDF8]',
        },
        {
          icon: Users,
          label: 'Participating Teams',
          value: `${totalTeamsAcrossTournaments} Teams`,
          tone: 'text-[#EC4899]',
        },
        {
          icon: Trophy,
          label: 'Scheduled / Live Matches',
          value: `${totalMatchesAcrossTournaments} Matches`,
          tone: 'text-emerald-400',
        },
      ]
    : [
        {
          icon: Wallet,
          label: 'Verified Hosted Fees (PAID)',
          value: `${metrics.tournamentRevenue.toLocaleString('vi-VN')} đ`,
          tone: 'text-[#EC4899]',
        },
        {
          icon: Users,
          label: 'Pending Team Verifications',
          value: `${metrics.pendingTournamentFeesCount} Teams`,
          tone: 'text-amber-400',
        },
        {
          icon: Trophy,
          label: 'Total Tournaments',
          value: `${tournamentsList.length} (${metrics.hostedTournamentsCount} Hosted)`,
          tone: 'text-[#38BDF8]',
        },
      ];

  if (isRef) {
    return (
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-center">
              <Trophy className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-heading font-black text-xl text-white">Live Matches / Scoring</h2>
                <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wide bg-amber-950/80 text-amber-300 border border-amber-600/60">
                  REF Desk
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Select your assigned court (Court A / Court B) to update live set scores, match status, MVP &amp; referees.
              </p>
            </div>
          </div>
        </div>

        {tournamentsList.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] backdrop-blur-md p-10 text-center text-xs text-slate-400">
            No active tournaments found.
          </div>
        ) : (
          <>
            <TournamentSelectorDropdown
              tournaments={tournamentsList}
              selected={selectedTournament}
              onSelect={setSelectedId}
              showModeBadge={false}
            />

            {selectedTournament && (
              <CourtsideMatchesPanel
                tournament={selectedTournament}
                onRefresh={refreshTournaments}
                notify={notify}
                readOnly={false}
                refMode={true}
                canDeleteMatch={false}
              />
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#EC4899]/10 border border-[#EC4899]/30 flex items-center justify-center">
            <Trophy className="w-5 h-5 text-[#EC4899]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-heading font-black text-xl text-white">Tournaments &amp; Leagues Hub</h2>
              <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wide bg-emerald-950 text-emerald-400 border border-emerald-800">
                Live &amp; VietQR
              </span>
              {readOnly && (
                <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wide bg-orange-950/70 text-orange-300 border border-orange-700/60">
                  Tournament Ops (ADMIN)
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              {readOnly
                ? 'Coordinate Court A & Court B, approve/edit rosters, update live scores, officials & awards (finance, PII & delete restricted to SUPERADMIN).'
                : 'Manage DVA Hosted cups, Away tournaments, VietQR entry fees, 2-court schedules & courtside scoring.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <a
            href="/tournaments"
            target="_blank"
            rel="noreferrer"
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-white/[0.04] hover:bg-white/[0.08] text-slate-200 border border-white/[0.12] transition-colors"
          >
            View Public /tournaments
          </a>
          {!readOnly && (
            <button
              type="button"
              onClick={() => {
                setEditingTournament(null);
                setFormOpen(true);
              }}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-[#8B0000] to-[#F97316] hover:brightness-110 text-white flex items-center gap-1.5 shadow cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Tournament</span>
            </button>
          )}
        </div>
      </div>

      {/* 3 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {kpis.map(({ icon: Icon, label, value, tone }) => (
          <div key={label} className="rounded-2xl border border-white/[0.08] bg-white/[0.03] backdrop-blur-md shadow-[0_8px_32px_rgba(0,0,0,0.32)] p-5 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400 font-semibold">{label}</span>
              <Icon className="w-4 h-4 text-slate-500" />
            </div>
            <div className={`font-mono font-black text-2xl tabular-nums ${tone}`}>{value}</div>
          </div>
        ))}
      </div>

      {/* Tournament Dropdown Selector */}
      {tournamentsList.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] backdrop-blur-md p-12 text-center space-y-3">
          <Trophy className="w-10 h-10 text-slate-600 mx-auto" />
          <p className="text-sm font-bold text-white">No Tournaments Created Yet</p>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Click <strong>+ Create Tournament</strong> to set up your first DVA Hosted cup or log a DVA Participating away event.
          </p>
        </div>
      ) : (
        <>
          <TournamentSelectorDropdown
            tournaments={tournamentsList}
            selected={selectedTournament}
            onSelect={setSelectedId}
          />

          {selectedTournament && (
            <div className="space-y-5">
              {/* Selected Tournament Header Bar */}
              <div className="rounded-2xl bg-white/[0.03] backdrop-blur-md border border-white/[0.08] shadow-[0_8px_32px_rgba(0,0,0,0.32)] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-heading font-black text-lg text-white">
                      {selectedTournament.name}
                    </h3>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-black uppercase border ${
                        selectedTournament.mode === 'HOSTED'
                          ? 'bg-orange-950/60 text-orange-300 border-orange-700/60'
                          : 'bg-sky-950/60 text-sky-300 border-sky-700/60'
                      }`}
                    >
                      {selectedTournament.mode === 'HOSTED'
                        ? 'DVA Hosted (Revenue On)'
                        : `Away · ${selectedTournament.trackingMode}`}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-white/[0.06] border border-white/[0.10] text-slate-200">
                      {selectedTournament.status}
                    </span>
                    {selectedTournament.isRosterLocked && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-red-950/70 text-red-300 border border-red-700/60 inline-flex items-center gap-1">
                        <Lock className="w-3 h-3" />
                        <span>ROSTERS LOCKED</span>
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span>{formatTournamentScheduleDisplay(selectedTournament)}</span>
                    <span>· {selectedTournament.location}</span>
                    {!readOnly && selectedTournament.mode === 'HOSTED' && (
                      <span className="font-mono text-[#FACC15] font-bold">
                        · Fee: {selectedTournament.entryFeePerTeam.toLocaleString('vi-VN')} đ/team
                      </span>
                    )}
                    {selectedTournament.prizeConfig?.length > 0 && (() => {
                      const pMode = resolveTournamentPrizeMode(selectedTournament.prizeConfig);
                      const cashPool = computeTotalCashPrize(selectedTournament.prizeConfig);
                      return pMode === 'CASH_AND_TROPHIES' && cashPool > 0 ? (
                        <span className="text-amber-300 font-semibold">
                          · Prizes: {cashPool.toLocaleString('vi-VN')} đ + Trophies
                        </span>
                      ) : (
                        <span className="text-emerald-300 font-semibold">
                          · Prizes: Trophies &amp; Medals Only
                        </span>
                      );
                    })()}
                    {!readOnly && selectedTournament.internalExpenseNote && (
                      <span className="text-sky-300">· Note: {selectedTournament.internalExpenseNote}</span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => copyLink('rules', `/tournaments/${selectedTournament.slug}/rules`)}
                    className="px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.12] text-sky-300 font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    title="Copy direct Rules link for Zalo Captain Group"
                  >
                    {copiedKey === 'rules' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>Copy Rules Link</span>
                  </button>

                  {!readOnly && selectedTournament.mode === 'PARTICIPATING' && selectedTournament.positionQuotas && (
                    <button
                      type="button"
                      onClick={() => copyLink('checkin', `/tournaments/${selectedTournament.slug}/checkin`)}
                      className="px-3 py-2 rounded-xl bg-orange-500/[0.10] hover:bg-orange-500/[0.18] border border-orange-400/30 text-orange-200 font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      title="Copy direct Check-In link for Zalo Squad Group"
                    >
                      {copiedKey === 'checkin' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <ClipboardCheck className="w-3.5 h-3.5" />
                      )}
                      <span>Copy Check-In Link</span>
                    </button>
                  )}

                  {canOperateTournament &&
                    (selectedTournament.mode === 'HOSTED' || Boolean(selectedTournament.positionQuotas)) && (
                      <button
                        type="button"
                        onClick={() => handleToggleRegistration(selectedTournament)}
                        className={`px-3 py-2 rounded-xl border font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                          selectedTournament.isRegistrationOpen
                            ? 'bg-emerald-500/[0.10] hover:bg-emerald-500/[0.18] border-emerald-400/30 text-emerald-300'
                            : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.12] text-slate-400'
                        }`}
                      >
                        {selectedTournament.isRegistrationOpen ? (
                          <Unlock className="w-3.5 h-3.5" />
                        ) : (
                          <Lock className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {selectedTournament.mode === 'PARTICIPATING'
                            ? selectedTournament.isRegistrationOpen
                              ? 'Check-In Open'
                              : 'Check-In Closed'
                            : selectedTournament.isRegistrationOpen
                              ? 'Reg Open'
                              : 'Reg Closed'}
                        </span>
                      </button>
                    )}

                  {canOperateTournament && (
                    <button
                      type="button"
                      onClick={() => handleToggleRosterLock(selectedTournament)}
                      className={`px-3 py-2 rounded-xl border font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                        selectedTournament.isRosterLocked
                          ? 'bg-rose-500/[0.14] border-rose-400/40 text-rose-200'
                          : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.12] text-amber-300'
                      }`}
                      title="Lock official rosters before kickoff to block external roster edits"
                    >
                      {selectedTournament.isRosterLocked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                      <span>{selectedTournament.isRosterLocked ? 'Unlock Rosters' : 'Lock Official Rosters'}</span>
                    </button>
                  )}

                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => handleToggleVisibility(selectedTournament)}
                      className={`px-3 py-2 rounded-xl border font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                        selectedTournament.isActive
                          ? 'bg-sky-500/[0.10] hover:bg-sky-500/[0.18] border-sky-400/30 text-sky-300'
                          : 'bg-amber-500/[0.10] hover:bg-amber-500/[0.18] border-amber-400/30 text-amber-300'
                      }`}
                    >
                      {selectedTournament.isActive ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      <span>{selectedTournament.isActive ? 'Published' : 'Draft'}</span>
                    </button>
                  )}

                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() =>
                        setOpsEmailConfig({
                          open: true,
                          type: 'SCHEDULE_POOLS',
                          tab: 'EDIT',
                        })
                      }
                      className="px-3 py-2 rounded-xl bg-sky-500/[0.12] hover:bg-sky-500/[0.20] border border-sky-400/35 text-sky-200 font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      title="Send operational tournament batch emails (Resend Batch)"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Ops Emails</span>
                    </button>
                  )}

                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => setNewsletterOpen(true)}
                      className="px-3 py-2 rounded-xl bg-purple-500/[0.12] hover:bg-purple-500/[0.20] border border-purple-400/35 text-purple-200 font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      title="Send promotional newsletter to opt-in subscribers (Decree 91/2020 compliant)"
                    >
                      <Megaphone className="w-3.5 h-3.5" />
                      <span>Newsletter</span>
                    </button>
                  )}

                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTournament(selectedTournament);
                        setFormOpen(true);
                      }}
                      className="px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.12] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                  )}

                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => handleDeleteTournament(selectedTournament)}
                      className="p-2 rounded-xl bg-white/[0.04] hover:bg-rose-500/20 border border-white/[0.12] text-slate-400 hover:text-rose-300 cursor-pointer transition-colors"
                      title="Delete tournament"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Sub-view Segmented Control */}
              <div className="inline-flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-white/[0.03] backdrop-blur-md border border-white/[0.08]">
                {[
                  { id: 'TEAMS' as const, label: 'Teams, Fees & Rosters', icon: Users },
                  ...(!readOnly && selectedTournament.mode === 'PARTICIPATING'
                    ? [{ id: 'CHECKIN' as const, label: 'Điểm danh & Đội hình', icon: ClipboardCheck }]
                    : []),
                  { id: 'MATCHES' as const, label: 'Matches, Standings & Live Scorer', icon: CalendarClock },
                  ...(!readOnly
                    ? [{ id: 'PRIZES' as const, label: 'Giải thưởng & Hiện vật', icon: Gift }]
                    : []),
                  { id: 'AWARDS' as const, label: 'Podium & Dream Team', icon: Award },
                  { id: 'OFFICIALS' as const, label: 'Referees & Officials', icon: ShieldCheck },
                ].map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => { setSubTab(id); if (id === 'TEAMS') void refreshTournaments(); }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer ${
                      subTab === id
                        ? 'bg-gradient-to-r from-red-600/90 to-orange-500/90 border border-orange-300/30 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]'
                        : 'text-slate-400 hover:text-white hover:bg-white/[0.05] border border-transparent'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              {subTab === 'TEAMS' && (
                <TeamsFeesPanel
                  tournament={selectedTournament}
                  onRefresh={refreshTournaments}
                  notify={notify}
                  readOnly={!canOperateTournament}
                  isSuperAdmin={isSuperAdmin}
                  onOpenApprovalEmailPreview={
                    isSuperAdmin
                      ? ({ type, teamId, playerId, banner }) =>
                          setOpsEmailConfig({
                            open: true,
                            type: type || 'APPROVED',
                            teamId,
                            playerId,
                            tab: 'PREVIEW',
                            banner,
                          })
                      : undefined
                  }
                />
              )}
              {subTab === 'CHECKIN' && !readOnly && selectedTournament.mode === 'PARTICIPATING' && (
                <CheckInRosterPanel
                  tournament={selectedTournament}
                  notify={notify}
                  readOnly={readOnly}
                />
              )}
              {subTab === 'MATCHES' && (
                <CourtsideMatchesPanel
                  tournament={selectedTournament}
                  onRefresh={refreshTournaments}
                  notify={notify}
                  readOnly={!canOperateTournament}
                  canDeleteMatch={isSuperAdmin}
                />
              )}
              {subTab === 'PRIZES' && !readOnly && (
                <PrizeShowcaseEditorPanel
                  tournament={selectedTournament}
                  onRefresh={refreshTournaments}
                  notify={notify}
                />
              )}
              {subTab === 'AWARDS' && (
                <DreamTeamAwardsPanel
                  tournament={selectedTournament}
                  onRefresh={refreshTournaments}
                  notify={notify}
                  readOnly={!canOperateTournament}
                />
              )}
              {subTab === 'OFFICIALS' && (
                <div className="space-y-5">
                  <OfficialsPanel
                    tournament={selectedTournament}
                    onRefresh={refreshTournaments}
                    notify={notify}
                    readOnly={!canOperateTournament}
                  />
                  {selectedTournament.rulesContent && (
                    <div className="rounded-2xl bg-white/[0.03] backdrop-blur-md border border-white/[0.08] p-5 space-y-2">
                      <div className="flex items-center justify-between">
                        <h4 className="font-bold text-sm text-white flex items-center gap-2">
                          <FileText className="w-4 h-4 text-[#F97316]" />
                          Rules Preview
                        </h4>
                        {!readOnly && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTournament(selectedTournament);
                              setFormOpen(true);
                            }}
                            className="text-xs text-[#38BDF8] font-bold hover:underline cursor-pointer"
                          >
                            Edit Rules
                          </button>
                        )}
                      </div>
                      <pre className="text-xs text-slate-300 whitespace-pre-wrap font-sans leading-relaxed">
                        {selectedTournament.rulesContent}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {!readOnly && selectedTournament && opsEmailConfig.open && (
        <TournamentOpsEmailModal
          isOpen={opsEmailConfig.open}
          tournament={selectedTournament}
          initialType={opsEmailConfig.type}
          initialTeamId={opsEmailConfig.teamId}
          initialPlayerId={opsEmailConfig.playerId}
          initialTab={opsEmailConfig.tab}
          contextBanner={opsEmailConfig.banner}
          onClose={() => setOpsEmailConfig((prev) => ({ ...prev, open: false }))}
          notify={notify}
        />
      )}

      {!readOnly && (
        <MarketingNewsletterModal
          isOpen={newsletterOpen}
          onClose={() => setNewsletterOpen(false)}
          notify={notify}
        />
      )}

      {!readOnly && (
        <TournamentFormModal
          isOpen={formOpen}
          editing={editingTournament}
          onClose={() => setFormOpen(false)}
          onSave={handleSaveTournament}
          notify={notify}
        />
      )}

      {/* Spatial Glassmorphism Hard Delete & Asset Purge Confirmation Modal */}
      {!readOnly && deleteTarget && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#07090E]/85 backdrop-blur-xl"
          onClick={() => !deleting && setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-lg dva-glass-modal bg-[#0B0D12]/95 border border-red-500/30 rounded-3xl shadow-[0_25px_70px_rgba(0,0,0,0.85)] overflow-hidden text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-white/10 bg-red-950/25 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-red-500/15 border border-red-500/40 flex items-center justify-center text-red-400 shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-heading font-black text-sm sm:text-base text-white truncate">
                    Xác Nhận Xóa Vĩnh Viễn Giải Đấu
                  </h3>
                  <p className="text-[11px] text-red-300/90 truncate">
                    Hard Delete Database &amp; Dọn Sạch Ảnh Cloudinary
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                aria-label="Đóng"
                className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center text-slate-300 cursor-pointer shrink-0 disabled:opacity-40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-heading font-black text-base text-white">
                    {deleteTarget.name}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-white/[0.06] border border-white/10 text-slate-300">
                    {deleteTarget.status}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  Toàn bộ dữ liệu con sau đây sẽ bị xóa vĩnh viễn cùng lúc:
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 font-mono tabular-nums">
                  <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-center">
                    <div className="text-base font-black text-white">{deleteTarget.teams?.length || 0}</div>
                    <div className="text-[10px] text-slate-400">Đội bóng</div>
                  </div>
                  <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-center">
                    <div className="text-base font-black text-white">{deleteTarget.matches?.length || 0}</div>
                    <div className="text-[10px] text-slate-400">Trận đấu</div>
                  </div>
                  <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-center">
                    <div className="text-base font-black text-[#F97316]">
                      {deleteTarget.checkInsCount ?? 0}
                    </div>
                    <div className="text-[10px] text-slate-400">Check-in</div>
                  </div>
                  <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-center">
                    <div className="text-base font-black text-[#38BDF8] inline-flex items-center justify-center gap-1">
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>{countTournamentCloudImages(deleteTarget)}</span>
                    </div>
                    <div className="text-[10px] text-slate-400">Ảnh Cloud</div>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-red-500/10 border border-red-500/35 px-3.5 py-3 text-red-200 leading-relaxed space-y-1">
                <p className="font-bold text-red-300">
                  ⚠ Thao tác này xóa vĩnh viễn và KHÔNG THỂ khôi phục!
                </p>
                <p className="text-[11px] text-red-200/90">
                  Hệ thống sẽ xóa sạch mọi bảng con trong PostgreSQL (đội, trận, trọng tài, danh sách check-in) và hủy toàn bộ ảnh thuộc thư mục <code className="text-red-100">dva_club/tournaments/</code> của giải này trên Cloudinary.
                </p>
              </div>

              <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/25 px-3.5 py-2.5 text-[11px] text-emerald-200 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  <strong>An toàn hồ sơ CLB:</strong> Toàn bộ danh sách VĐV chính thức và ảnh đại diện gốc trong <strong>Squad Roster</strong> được bảo vệ nguyên vẹn, không bị ảnh hưởng.
                </span>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/10">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setDeleteTarget(null)}
                  className="px-4 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-slate-200 font-bold cursor-pointer disabled:opacity-40"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => void handleConfirmHardDelete()}
                  className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white font-black inline-flex items-center gap-2 shadow-lg shadow-red-950/50 cursor-pointer transition-colors"
                >
                  {deleting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Đang dọn Cloud &amp; Database...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-4 h-4" />
                      <span>Xóa Vĩnh Viễn Giải Đấu</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
