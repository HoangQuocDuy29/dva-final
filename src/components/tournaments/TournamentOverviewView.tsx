import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  Calendar,
  Clock,
  ExternalLink,
  FileText,
  Info,
  MapPin,
  Medal,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  TOURNAMENT_AWARD_LABELS,
  Tournament,
  TournamentIndividualAward,
  TournamentTeam,
} from '../../types';
import { buildCloudinarySrcSet, optimizeCloudinaryUrl } from '../../utils/cloudinary';
import {
  DREAM_TEAM_AWARD_CODES,
  DREAM_TEAM_SLOTS,
  computeTotalCashPrize,
  formatTournamentScheduleDisplay,
  formatTournamentSetFormatLabel,
  formatYmdToDdMmYyyy,
  getTeamRegistrationDeadlineMs,
  resolveDreamTeamSelection,
  resolveTeamRegistrationState,
  resolveTournamentPodiumTeams,
  resolveTournamentPrizeMode,
} from '../../shared/tournaments';
import { TeamLogo, TeamLogoBadge } from './TeamLogoBadge';
import { TournamentDocsGallery } from './TournamentDocsGallery';
import { TournamentRulesPdfSection } from './TournamentRulesPdfSection';
import { useTournamentLang } from './TournamentLangContext';
import { onSpotlightMove, Reveal } from '../ui/Reveal';

interface TournamentOverviewViewProps {
  tournament: Tournament;
  onSelectTeam: (team: TournamentTeam) => void;
  onOpenRegister: () => void;
}

function useCountdown(targetDate: string, targetTime?: string, active?: boolean) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return undefined;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);

  return useMemo(() => {
    if (!active || !targetDate) return null;
    const [y, m, d] = targetDate.split('-').map(Number);
    const [hh, mm] = (targetTime || '07:30').split(':').map(Number);
    if (!y || !m || !d) return null;
    const target = new Date(y, m - 1, d, hh || 0, mm || 0, 0).getTime();
    const diff = target - nowMs;
    if (diff <= 0) return null;
    const days = Math.floor(diff / 86_400_000);
    const hours = Math.floor((diff % 86_400_000) / 3_600_000);
    const minutes = Math.floor((diff % 3_600_000) / 60_000);
    const seconds = Math.floor((diff % 60_000) / 1000);
    return { days, hours, minutes, seconds };
  }, [targetDate, targetTime, active, nowMs]);
}

function useDeadlineCountdown(deadlineMs: number | null) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const active = deadlineMs !== null && nowMs < deadlineMs;
  useEffect(() => {
    if (!active) return undefined;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);

  const diff = deadlineMs === null ? 0 : Math.max(0, deadlineMs - nowMs);
  return {
    nowMs,
    remaining: active
      ? {
          days: Math.floor(diff / 86_400_000),
          hours: Math.floor((diff % 86_400_000) / 3_600_000),
          minutes: Math.floor((diff % 3_600_000) / 60_000),
          seconds: Math.floor((diff % 60_000) / 1000),
        }
      : null,
  };
}

export const TournamentOverviewView: React.FC<TournamentOverviewViewProps> = ({
  tournament,
  onSelectTeam,
  onOpenRegister,
}) => {
  const { lang, t, tr, withLang } = useTournamentLang();
  const countdown = useCountdown(
    tournament.startDate,
    tournament.startTime,
    tournament.status === 'UPCOMING'
  );

  const isHosted = tournament.mode === 'HOSTED';
  const paidCount = tournament.paidTeamsCount ?? tournament.teams.length;
  const pendingCount = tournament.pendingTeamsCount ?? 0;
  const maxTeams = tournament.maxTeams || 8;
  const progressPct = Math.min(100, Math.round((paidCount / Math.max(1, maxTeams)) * 100));
  const deadlineMs = getTeamRegistrationDeadlineMs(
    tournament.registrationDeadline,
    tournament.registrationDeadlineTime
  );
  const deadlineCountdown = useDeadlineCountdown(deadlineMs);
  const registrationState = resolveTeamRegistrationState(tournament, deadlineCountdown.nowMs);
  const canRegister = registrationState === 'OPEN';
  const deadlineLabel =
    tournament.registrationDeadline
      ? `${(tournament.registrationDeadlineTime || '23:59').trim()} · ${formatYmdToDdMmYyyy(tournament.registrationDeadline)}`
      : null;

  // Resolve Podium (1st, 2nd, 3rd) from finalRank / FINAL+3RD matches / podiumOverride
  const podium = useMemo(() => {
    const { first, second, third } = resolveTournamentPodiumTeams(
      tournament.teams,
      tournament.matches
    );

    const ov = tournament.podiumOverride;
    const hasData = Boolean(
      first ||
        second ||
        third ||
        ov?.firstName ||
        ov?.secondName ||
        ov?.thirdName ||
        tournament.dvaResultSummary
    );

    return {
      hasData,
      slots: [
        {
          place: '1ST',
          title: t('podium.first'),
          team: first,
          name: first?.name || ov?.firstName || '',
          logo: first?.logoUrl || ov?.firstLogo,
          accent: 'from-amber-500/20 to-yellow-500/10 border-amber-500/50 text-amber-300',
        },
        {
          place: '2ND',
          title: t('podium.second'),
          team: second,
          name: second?.name || ov?.secondName || '',
          logo: second?.logoUrl || ov?.secondLogo,
          accent: 'from-slate-400/20 to-slate-500/10 border-slate-400/40 text-slate-200',
        },
        {
          place: '3RD',
          title: t('podium.third'),
          team: third,
          name: third?.name || ov?.thirdName || '',
          logo: third?.logoUrl || ov?.thirdLogo,
          accent: 'from-orange-700/20 to-amber-800/10 border-orange-500/40 text-orange-300',
        },
      ].filter((s) => s.name),
    };
  }, [tournament, t]);

  // Collect FIVB Dream Team + Custom Individual Awards
  const dreamTeamDisplay = useMemo(() => {
    const teamMap = new Map(tournament.teams.map((tm) => [tm.id, tm]));
    const visiblePlayers = tournament.players.filter((pl) => pl.eligibilityStatus !== 'REJECTED');
    const playerMap = new Map(visiblePlayers.map((pl) => [pl.id, pl]));
    const selection = resolveDreamTeamSelection(tournament.podiumOverride?.dreamTeam, visiblePlayers);

    interface ResolvedAwardEntry {
      id: string;
      awardLabel: string;
      shortBadge: string;
      playerName: string;
      position?: string;
      avatarUrl?: string | null;
      team?: TournamentTeam;
      teamName: string;
      jerseyNumber?: number;
      isMvp?: boolean;
    }

    const resolvedSlots: ResolvedAwardEntry[] = [];
    const coveredPairs = new Set<string>();

    for (const slot of DREAM_TEAM_SLOTS) {
      const pid = selection[slot.slotKey];
      if (!pid) continue;
      const pl = playerMap.get(pid);
      if (!pl) continue;
      const tm = teamMap.get(pl.teamId);
      coveredPairs.add(`${pl.id}:${slot.awardCode}`);
      resolvedSlots.push({
        id: `${slot.slotKey}-${pl.id}`,
        awardLabel: TOURNAMENT_AWARD_LABELS[slot.awardCode] || slot.label,
        shortBadge: slot.shortLabel,
        playerName: pl.fullName,
        position: pl.position,
        avatarUrl: pl.avatarUrl,
        team: tm,
        teamName: tm?.name || '',
        jerseyNumber: pl.jerseyNumber,
        isMvp: Boolean(slot.isMvp),
      });
    }

    const mvpWinner = resolvedSlots.find((s) => s.isMvp) || null;
    const positionalWinners = resolvedSlots.filter((s) => !s.isMvp);

    // Preserve any extra non-Dream-Team awards (e.g. BEST_SPIKER) or manual DVA_FOCUS podiumOverride.awards
    const extraAwards: ResolvedAwardEntry[] = [];
    for (const pl of visiblePlayers) {
      for (const aw of pl.awards) {
        if (coveredPairs.has(`${pl.id}:${aw}`)) continue;
        if (DREAM_TEAM_AWARD_CODES.has(aw) && resolvedSlots.length > 0) continue;
        const tm = teamMap.get(pl.teamId);
        extraAwards.push({
          id: `extra-${pl.id}-${aw}`,
          awardLabel: TOURNAMENT_AWARD_LABELS[aw as TournamentIndividualAward] || aw,
          shortBadge: TOURNAMENT_AWARD_LABELS[aw as TournamentIndividualAward] || aw,
          playerName: pl.fullName,
          position: pl.position,
          avatarUrl: pl.avatarUrl,
          team: tm,
          teamName: tm?.name || '',
          jerseyNumber: pl.jerseyNumber,
          isMvp: aw === 'MVP',
        });
      }
    }

    if (
      resolvedSlots.length === 0 &&
      extraAwards.length === 0 &&
      tournament.podiumOverride?.awards?.length
    ) {
      tournament.podiumOverride.awards.forEach((a, idx) => {
        extraAwards.push({
          id: `ov-${idx}`,
          awardLabel: TOURNAMENT_AWARD_LABELS[a.award as TournamentIndividualAward] || a.award,
          shortBadge: TOURNAMENT_AWARD_LABELS[a.award as TournamentIndividualAward] || a.award,
          playerName: a.playerName,
          teamName: a.teamName || '',
          jerseyNumber: a.jerseyNumber,
          isMvp: a.award === 'MVP',
        });
      });
    }

    const totalCount =
      (mvpWinner ? 1 : 0) + positionalWinners.length + extraAwards.length;

    return { mvpWinner, positionalWinners, extraAwards, totalCount };
  }, [tournament]);

  const bannerSrc = tournament.bannerUrl
    ? optimizeCloudinaryUrl(tournament.bannerUrl, 'detail')
    : '';
  const bannerSrcSet = tournament.bannerUrl
    ? buildCloudinarySrcSet(tournament.bannerUrl, [600, 1000, 1400])
    : undefined;

  return (
    <div className="space-y-8">
      {/* 1. HERO OVERVIEW CARD */}
      <Reveal>
      <section onMouseMove={onSpotlightMove} className="dva-spotlight group relative overflow-hidden bg-[#0b0d12]/78 backdrop-blur-md md:backdrop-blur-xl border border-white/12 rounded-3xl shadow-2xl hover:-translate-y-1 transition-transform duration-300">
        {bannerSrc && (
          <div className="relative aspect-[21/9] max-h-[340px] w-full overflow-hidden bg-[#0b0d12]">
            <img
              src={bannerSrc}
              srcSet={bannerSrcSet}
              sizes="(max-width: 768px) 100vw, 1200px"
              alt={tournament.name}
              decoding="async"
              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500 ease-out"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0b0d12] via-[#0b0d12]/55 to-transparent" />
          </div>
        )}

        <div className={`p-6 sm:p-8 ${bannerSrc ? '-mt-14 relative z-10' : ''} space-y-5`}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                    isHosted
                      ? 'bg-orange-500/15 text-orange-300 border-orange-500/40'
                      : 'bg-sky-500/15 text-sky-300 border-sky-500/40'
                  }`}
                >
                  {t(`status.${tournament.mode}`)}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                    tournament.status === 'ONGOING'
                      ? 'bg-red-600 text-white animate-pulse'
                      : tournament.status === 'UPCOMING'
                      ? 'bg-sky-600/30 text-sky-300 border border-sky-500/40'
                      : 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/40'
                  }`}
                >
                  {t(`status.${tournament.status}`)}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white/[0.05] border border-white/10 text-slate-200">
                  {t('rules.quick.groupPrefix')}: {formatTournamentSetFormatLabel(tournament.groupSetFormat, lang)} ·{' '}
                  {t('rules.quick.knockoutPrefix')}: {formatTournamentSetFormatLabel(tournament.knockoutSetFormat, lang)}
                </span>
              </div>

              <h2 className="font-heading font-black text-2xl sm:text-4xl text-white tracking-tight">
                {tournament.name}
              </h2>
              {tournament.subtitle && (
                <p className="text-sm text-slate-300">{tournament.subtitle}</p>
              )}
            </div>

            {/* Countdown Box (when UPCOMING — single-layer GPU, no nested blur inside hero card) */}
            {countdown && (
              <div className="p-4 rounded-2xl bg-[#12161f]/88 border border-white/10 space-y-1.5 shrink-0">
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#F97316]" />
                  {tr('Đếm ngược khai mạc', 'Kick-off Countdown')}
                </span>
                <div className="flex items-center gap-2.5 font-mono">
                  {[
                    { v: countdown.days, u: 'D' },
                    { v: countdown.hours, u: 'H' },
                    { v: countdown.minutes, u: 'M' },
                    { v: countdown.seconds, u: 'S' },
                  ].map((item) => (
                    <div key={item.u} className="text-center px-2.5 py-1.5 rounded-xl bg-[#12161f]/90 border border-white/12">
                      <div className="text-lg font-black text-white tabular-nums">
                        {String(item.v).padStart(2, '0')}
                      </div>
                      <div className="text-[9px] text-slate-400 font-bold">{item.u}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Meta Bar */}
          <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-white/10 text-xs text-slate-300">
            <span className="flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-[#F97316]" />
              <strong>{formatTournamentScheduleDisplay(tournament)}</strong>
            </span>
            <span className="flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#38BDF8]" />
              <span>{tournament.location}</span>
              {tournament.mapsUrl && (
                <a
                  href={tournament.mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#38BDF8] hover:underline inline-flex items-center gap-0.5 ml-1"
                >
                  {tr('Bản đồ', 'Map')} <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </span>
            <span className="flex items-center gap-1.5 font-mono text-slate-300 tabular-nums">
              <Users className="w-4 h-4 text-emerald-400" />
              <span>
                {tr(
                  `${maxTeams} đội · Tối đa ${tournament.maxSquadSize || 14} VĐV / Đội`,
                  `${maxTeams} teams · Max ${tournament.maxSquadSize || 14} Players / Team`
                )}
              </span>
            </span>
          </div>
        </div>
      </section>
      </Reveal>

      {/* Official BTC Document Posters (Rules & Timeline) with Lightbox */}
      <TournamentDocsGallery
        tournamentName={tournament.name}
        rulesPosterUrl={tournament.rulesPosterUrl}
        timelinePosterUrl={tournament.timelinePosterUrl}
      />

      {/* Official Rules Documents (PDF VI / EN) with Direct Modal Viewer */}
      <TournamentRulesPdfSection
        tournamentName={tournament.name}
        rulesPdfViUrl={tournament.rulesPdfViUrl}
        rulesPdfViName={tournament.rulesPdfViName}
        rulesPdfEnUrl={tournament.rulesPdfEnUrl}
        rulesPdfEnName={tournament.rulesPdfEnName}
      />

      {/* DVA Result Highlight Banner (for PARTICIPATING mode) */}
      {tournament.dvaResultSummary && (
        <div className="p-5 rounded-3xl bg-gradient-to-r from-[#8B0000]/40 via-[#111827] to-[#F97316]/25 border border-[#F97316]/40 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#FACC15]/15 border border-[#FACC15]/40 flex items-center justify-center shrink-0">
            <Trophy className="w-6 h-6 text-[#FACC15]" />
          </div>
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-orange-300 block">
              {tr('Thành tích CLB DVA', 'DVA Club Achievement')}
            </span>
            <p className="font-heading font-black text-lg sm:text-xl text-white">
              {tournament.dvaResultSummary}
            </p>
          </div>
        </div>
      )}

      {/* 2. CAPTAIN REGISTRATION & PROGRESS CARD (HOSTED + UPCOMING) */}
      {isHosted && tournament.status === 'UPCOMING' && (
        <section className="rounded-3xl bg-[#0b0d12]/78 backdrop-blur-md md:backdrop-blur-xl border border-white/12 shadow-[0_16px_44px_rgba(0,0,0,0.45)] p-6 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="font-heading font-black text-lg text-white flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-[#F97316]" />
                <span>{t('registration.title')}</span>
              </h3>
              <p className="text-xs text-slate-400">
                {tr(
                  'Đội trưởng đăng ký đội hình (tối đa 10 VĐV) và giữ suất thi đấu qua chuyển khoản VietQR.',
                  'Team captains submit one unified roster (up to 10 players) and lock their slot via VietQR transfer.'
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to={withLang(`/tournaments/${tournament.slug}/rules`)}
                className="px-4 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <FileText className="w-4 h-4 text-[#38BDF8]" />
                <span>{t('prep.viewRules')}</span>
              </Link>

              <button
                type="button"
                disabled={!canRegister}
                onClick={onOpenRegister}
                className={`px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 shadow-lg transition-all ${
                  canRegister
                    ? 'bg-gradient-to-r from-[#8B0000] to-[#F97316] hover:brightness-110 text-white cursor-pointer'
                    : 'bg-slate-800 text-slate-400 border border-slate-700 cursor-not-allowed'
                }`}
              >
                <UserPlus className="w-4 h-4" />
                <span>
                  {registrationState === 'FULL'
                    ? t('registration.ctaFull', { max: maxTeams })
                    : registrationState === 'DEADLINE_PASSED'
                    ? t('registration.ctaDeadline')
                    : registrationState === 'LOCKED'
                    ? t('registration.ctaLocked')
                    : registrationState === 'CLOSED'
                    ? t('registration.ctaClosed')
                    : t('registration.ctaOpen')}
                </span>
              </button>
            </div>
          </div>

          {(deadlineLabel || registrationState !== 'OPEN') && (
            <div
              className={`rounded-2xl border p-3 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-[#12161f]/88 ${
                registrationState === 'OPEN'
                  ? 'border-[#F97316]/30'
                  : registrationState === 'FULL'
                  ? 'border-emerald-500/30'
                  : 'border-rose-500/30'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <Clock
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    registrationState === 'OPEN'
                      ? 'text-[#F97316]'
                      : registrationState === 'FULL'
                      ? 'text-emerald-400'
                      : 'text-rose-400'
                  }`}
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-white">{t('registration.deadline')}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                        registrationState === 'OPEN'
                          ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                          : registrationState === 'FULL'
                          ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                          : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                      }`}
                    >
                      {registrationState === 'OPEN'
                        ? t('registration.statusOpen')
                        : registrationState === 'FULL'
                        ? t('registration.statusFull', { max: maxTeams })
                        : registrationState === 'DEADLINE_PASSED'
                        ? t('registration.statusDeadline')
                        : t('registration.statusClosed')}
                    </span>
                  </div>
                  {deadlineLabel && (
                    <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5 font-mono">{deadlineLabel} (GMT+7)</p>
                  )}
                </div>
              </div>

              {registrationState === 'OPEN' && deadlineCountdown.remaining && (
                <div className="grid grid-cols-4 gap-1.5 sm:gap-2 shrink-0" aria-live="off">
                  {[
                    { value: deadlineCountdown.remaining.days, label: tr('Ngày', 'Days') },
                    { value: deadlineCountdown.remaining.hours, label: tr('Giờ', 'Hrs') },
                    { value: deadlineCountdown.remaining.minutes, label: tr('Phút', 'Min') },
                    { value: deadlineCountdown.remaining.seconds, label: tr('Giây', 'Sec') },
                  ].map((unit) => (
                    <div
                      key={unit.label}
                      className="min-w-[3.25rem] px-2 py-1.5 rounded-xl bg-[#12161f]/90 border border-white/12 text-center"
                    >
                      <span className="block font-mono font-black text-base sm:text-lg text-white tabular-nums leading-none">
                        {String(unit.value).padStart(2, '0')}
                      </span>
                      <span className="block text-[9px] uppercase tracking-wider text-slate-400 mt-1">
                        {unit.label}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-white/10">
            <div className="p-4 rounded-2xl bg-[#12161f]/88 border border-white/10 space-y-2 sm:col-span-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-300">{t('registration.confirmedProgress')}</span>
                <span className="font-mono font-black text-emerald-400">
                  {paidCount} / {maxTeams} {tr('Đội', 'Teams')}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-[#F97316] transition-all duration-500"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              {pendingCount > 0 && (
                <p className="text-[11px] text-amber-300">
                  {t('registration.pendingNote', { count: pendingCount })}
                </p>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-[#12161f]/88 border border-white/10 flex flex-col justify-center">
              <span className="text-[11px] text-slate-400 font-semibold">{t('registration.entryFee')}</span>
              <span className="font-mono font-black text-xl text-[#FACC15] mt-0.5 whitespace-nowrap">
                {Math.max(0, Number(tournament.entryFeePerTeam) || 0) > 0
                  ? `${Math.max(0, Number(tournament.entryFeePerTeam) || 0).toLocaleString('en-US')} VND`
                  : t('registration.freeEntry')}
              </span>
            </div>
          </div>

          <div className="bg-[#12161f]/88 border border-white/10 rounded-xl p-3 sm:p-4 text-xs sm:text-[13px] text-slate-300 leading-relaxed space-y-2.5">
            <div className="flex items-center gap-2 font-bold text-white">
              <Info className="w-4 h-4 text-[#F97316] shrink-0" />
              <span>
                {lang === 'vi'
                  ? 'Quy trình đăng ký đội (tối đa 10 VĐV/đội):'
                  : 'Registration Process (max 10 players/team):'}
              </span>
            </div>

            {lang === 'vi' ? (
              <ol className="list-decimal list-outside pl-4 sm:pl-5 space-y-1.5 marker:text-[#F97316] marker:font-bold">
                <li>
                  <strong className="text-white">Đội trưởng đăng ký &amp; thanh toán:</strong> Đăng ký tên đội và thanh toán phí tham gia để giữ slot. Có thể điền luôn danh sách đồng đội (tối đa <strong className="text-white">10 người/đội</strong>) nếu đã có sẵn, <em className="text-slate-200">hoặc chỉ cần đăng ký tên đội trước</em>.
                </li>
                <li>
                  <strong className="text-white">Nhận link riêng qua Email:</strong> Sau khi BTC duyệt, email xác nhận sẽ được gửi về cho đội trưởng kèm <strong className="text-white">link đăng ký riêng của đội</strong>.
                </li>
                <li>
                  <strong className="text-white">Gửi link cho thành viên:</strong> Đội trưởng chuyển link này cho các thành viên tự điền thông tin cá nhân (tối đa <strong className="text-white">10 VĐV/đội</strong>).
                </li>
              </ol>
            ) : (
              <ol className="list-decimal list-outside pl-4 sm:pl-5 space-y-1.5 marker:text-[#F97316] marker:font-bold">
                <li>
                  <strong className="text-white">Captain registers &amp; pays:</strong> Submit your team name and entry fee to lock your slot. You may add teammates right away (up to <strong className="text-white">10 players/team</strong>) if ready, <em className="text-slate-200">or just register the team name first</em>.
                </li>
                <li>
                  <strong className="text-white">Receive private link via Email:</strong> Once approved, the organizer will email the captain a <strong className="text-white">private team registration link</strong>.
                </li>
                <li>
                  <strong className="text-white">Share with teammates:</strong> Forward this link so each member can fill in their own profile (max <strong className="text-white">10 players/team</strong>).
                </li>
              </ol>
            )}

            <div className="pt-2.5 border-t border-white/10 flex items-start gap-2 text-[11px] sm:text-xs text-slate-400 leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-emerald-400/90 shrink-0 mt-0.5" />
              <p className="italic">
                {lang === 'vi' ? (
                  <>
                    Vui lòng điền chính xác <strong className="text-slate-200 not-italic">Gmail &amp; SĐT liên hệ</strong> để nhận thông báo giải từ BTC. Mọi thông tin cá nhân của vận động viên được bảo vệ theo quy định về bảo vệ dữ liệu cá nhân (Nghị định 13/2023/NĐ-CP).
                  </>
                ) : (
                  <>
                    Please enter a valid <strong className="text-slate-200 not-italic">Gmail &amp; contact phone</strong> to receive official tournament updates. All personal data is protected under Vietnam&apos;s Personal Data Protection Decree (Decree 13/2023/ND-CP).
                  </>
                )}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* 3. PODIUM & FIVB DREAM TEAM INDIVIDUAL AWARDS */}
      {(tournament.status === 'COMPLETED' || podium.slots.length > 0 || dreamTeamDisplay.totalCount > 0) && (
        <section className="space-y-5">
          {podium.slots.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-heading font-black text-lg text-white flex items-center gap-2">
                <Trophy className="w-5 h-5 text-[#FACC15]" />
                <span>{t('podium.title')}</span>
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {podium.slots.map((slot) => (
                  <button
                    key={slot.place}
                    type="button"
                    disabled={!slot.team}
                    onMouseMove={onSpotlightMove}
                    onClick={() => slot.team && onSelectTeam(slot.team)}
                    className={`dva-spotlight text-left p-5 rounded-3xl bg-gradient-to-br ${slot.accent} border flex items-center gap-4 hover:-translate-y-1 transition-transform duration-300 ${
                      slot.team ? 'cursor-pointer' : 'cursor-default'
                    }`}
                  >
                    <TeamLogoBadge
                      logoUrl={slot.logo}
                      name={slot.name}
                      shortName={slot.team?.shortName}
                      sizeClass="w-14 h-14"
                      imgWidth={160}
                    />
                    <div className="min-w-0">
                      <span className="text-[10px] font-black uppercase tracking-wider opacity-90 block">
                        {slot.title}
                      </span>
                      <span className="font-heading font-black text-base text-white truncate block">
                        {slot.name}
                      </span>
                      {slot.team && (
                        <span className="text-[11px] text-slate-300 underline decoration-dotted">
                          {tr('Xem danh sách đội', 'View Squad Roster')}
                        </span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {dreamTeamDisplay.totalCount > 0 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-heading font-black text-lg text-white flex items-center gap-2">
                  <Award className="w-5 h-5 text-[#FACC15]" />
                  <span>{t('podium.individualTitle')}</span>
                </h4>
                {dreamTeamDisplay.positionalWinners.length > 0 && (
                  <span className="px-3 py-1 rounded-full bg-[#FACC15]/10 border border-[#FACC15]/30 text-[11px] font-bold text-[#FACC15] inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{t('podium.dreamTeamPositions')}</span>
                  </span>
                )}
              </div>

              {/* Featured Tournament MVP Showcase Card */}
              {dreamTeamDisplay.mvpWinner && (() => {
                const mvp = dreamTeamDisplay.mvpWinner;
                return (
                  <button
                    type="button"
                    disabled={!mvp.team}
                    onClick={() => mvp.team && onSelectTeam(mvp.team)}
                    className={`w-full text-left p-5 rounded-3xl bg-gradient-to-br from-[#FACC15]/18 via-[#111827] to-[#8B0000]/20 border border-[#FACC15]/55 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg transition-all ${
                      mvp.team ? 'hover:border-[#FACC15] hover:-translate-y-0.5 cursor-pointer group' : 'cursor-default'
                    }`}
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      {mvp.avatarUrl ? (
                        <img
                          src={optimizeCloudinaryUrl(mvp.avatarUrl, 'thumb')}
                          alt={mvp.playerName}
                          className="w-16 h-16 rounded-2xl object-cover border-2 border-[#FACC15]/70 shrink-0 shadow"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-2xl bg-white/[0.05] border-2 border-[#FACC15]/70 flex items-center justify-center font-athletic font-black text-xl text-[#FACC15] shrink-0">
                          {mvp.jerseyNumber !== undefined ? `#${mvp.jerseyNumber}` : 'MVP'}
                        </div>
                      )}
                      <div className="min-w-0 space-y-1">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FACC15] text-slate-950 text-[10px] font-black uppercase tracking-wider">
                          🏆 {t('podium.mvpBadge')}
                        </span>
                        <div className="font-heading font-black text-xl sm:text-2xl text-white group-hover:text-[#FACC15] transition-colors truncate">
                          {mvp.playerName}
                          {mvp.jerseyNumber !== undefined && (
                            <span className="font-mono text-[#F97316] ml-2 text-lg">#{mvp.jerseyNumber}</span>
                          )}
                          {mvp.position && (
                            <span className="ml-2 px-2 py-0.5 rounded bg-white/[0.06] border border-white/10 font-mono text-[11px] text-[#38BDF8] align-middle">
                              {mvp.position}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {mvp.teamName && (
                      <div className="flex items-center gap-3 px-3.5 py-2.5 rounded-2xl bg-white/[0.04] border border-white/10 shrink-0">
                        <TeamLogo
                          logoUrl={mvp.team?.logoUrl}
                          name={mvp.teamName}
                          shortName={mvp.team?.shortName}
                          sizeClass="w-9 h-9"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate max-w-[180px]">
                            {mvp.teamName}
                          </div>
                          {mvp.team && (
                            <span className="text-[10px] text-amber-300 underline decoration-dotted">
                              {tr('Xem danh sách đội →', 'View Team Roster →')}
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </button>
                );
              })()}

              {/* 7 Best Positional Winners (+ any extra awards) */}
              {(dreamTeamDisplay.positionalWinners.length > 0 || dreamTeamDisplay.extraAwards.length > 0) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                  {[...dreamTeamDisplay.positionalWinners, ...dreamTeamDisplay.extraAwards].map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      disabled={!w.team}
                      onClick={() => w.team && onSelectTeam(w.team)}
                      className={`text-left p-4 dva-glass-card hover:border-[#FACC15]/60 space-y-3 ${
                        w.team ? 'hover:-translate-y-0.5 cursor-pointer group' : 'cursor-default'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-[10px] font-black uppercase tracking-wider text-[#FACC15]">
                          <span>{w.isMvp ? '🏆' : '⭐'}</span>
                          <span>{w.awardLabel}</span>
                        </span>
                        {w.position && (
                          <span className="font-mono text-[10px] font-bold text-[#38BDF8]">
                            {w.position}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3 min-w-0">
                        {w.avatarUrl ? (
                          <img
                            src={optimizeCloudinaryUrl(w.avatarUrl, 'thumb')}
                            alt={w.playerName}
                            className="w-11 h-11 rounded-xl object-cover border border-slate-700 shrink-0"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-xl bg-white/[0.05] border border-white/10 flex items-center justify-center font-athletic font-black text-sm text-[#F97316] shrink-0">
                            {w.jerseyNumber !== undefined ? `#${w.jerseyNumber}` : '★'}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="font-bold text-sm text-white group-hover:text-orange-400 transition-colors truncate">
                            {w.playerName}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono">
                            {w.jerseyNumber !== undefined ? `#${w.jerseyNumber}` : ''}
                          </div>
                        </div>
                      </div>

                      {w.teamName && (
                        <div className="pt-2 border-t border-white/10 flex items-center gap-2 min-w-0">
                          <TeamLogo
                            logoUrl={w.team?.logoUrl}
                            name={w.teamName}
                            shortName={w.team?.shortName}
                            sizeClass="w-6 h-6"
                          />
                          <span className="text-[11px] text-slate-300 font-medium truncate">
                            {w.teamName}
                          </span>
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* 4. FLEXIBLE PRIZE STRUCTURE */}
      {tournament.prizeConfig?.length > 0 && (() => {
        const prizeMode = resolveTournamentPrizeMode(tournament.prizeConfig);
        const totalCashPool = computeTotalCashPrize(tournament.prizeConfig);
        const hasCashPool = prizeMode === 'CASH_AND_TROPHIES' && totalCashPool > 0;

        const getRankStyle = (rankRaw: string) => {
          const rank = rankRaw.toUpperCase();
          if (rank.includes('1') || rank.includes('CHAMP')) {
            return {
              border: 'border-[#FACC15]/40 bg-[#0b0d12]/78 backdrop-blur-md',
              badge: 'bg-[#FACC15]/15 border-[#FACC15]/40 text-[#FACC15]',
              icon: <Trophy className="w-4 h-4 text-[#FACC15]" />,
            };
          }
          if (rank.includes('2') || rank.includes('RUN')) {
            return {
              border: 'border-slate-400/35 bg-[#0b0d12]/78 backdrop-blur-md',
              badge: 'bg-slate-400/15 border-slate-400/35 text-slate-200',
              icon: <Medal className="w-4 h-4 text-slate-200" />,
            };
          }
          if (rank.includes('3') || rank.includes('BRONZE')) {
            return {
              border: 'border-amber-600/40 bg-[#0b0d12]/78 backdrop-blur-md',
              badge: 'bg-amber-600/15 border-amber-500/40 text-amber-300',
              icon: <Medal className="w-4 h-4 text-amber-400" />,
            };
          }
          return {
            border: 'border-[#38BDF8]/35 bg-[#0b0d12]/78 backdrop-blur-md',
            badge: 'bg-[#38BDF8]/15 border-[#38BDF8]/35 text-[#38BDF8]',
            icon: <Award className="w-4 h-4 text-[#38BDF8]" />,
          };
        };

        return (
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-heading font-black text-lg text-white flex items-center gap-2">
                {hasCashPool ? (
                  <Medal className="w-5 h-5 text-[#F97316]" />
                ) : (
                  <Trophy className="w-5 h-5 text-[#FACC15]" />
                )}
                <span>{hasCashPool ? t('podium.prizesTitle') : t('podium.honorPrizesTitle')}</span>
              </h3>

              {hasCashPool ? (
                <span className="px-3 py-1 rounded-full bg-[#FACC15]/10 border border-[#FACC15]/30 text-[11px] font-bold text-[#FACC15] inline-flex items-center gap-1.5">
                  <span>{t('podium.cashPoolBadge')}:</span>
                  <span className="font-mono font-black">{totalCashPool.toLocaleString('en-US')} VND</span>
                </span>
              ) : (
                <span className="px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-[11px] font-bold text-amber-200 inline-flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-[#FACC15]" />
                  <span>{t('podium.honorOnlyBadge')}</span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {tournament.prizeConfig.map((p, idx) => {
                const style = getRankStyle(p.rank || '');
                const cashVal = Number(p.cashAmount) || 0;
                return (
                  <div
                    key={`${p.rank}-${idx}`}
                    className={`rounded-2xl border p-4 flex flex-col justify-between gap-2.5 ${style.border}`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span
                          className={`px-2 py-0.5 rounded border font-mono text-[10px] font-black ${style.badge}`}
                        >
                          {p.rank}
                        </span>
                        {style.icon}
                      </div>
                      <div className="font-heading font-bold text-sm text-white">{p.label}</div>
                    </div>

                    {hasCashPool ? (
                      <div className="space-y-1">
                        {cashVal > 0 ? (
                          <div className="font-mono font-black text-base text-[#FACC15] whitespace-nowrap">
                            {cashVal.toLocaleString('en-US')} VND
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/[0.05] border border-white/10 text-[10px] font-semibold text-amber-200">
                            <Award className="w-3 h-3 text-[#FACC15]" />
                            {t('podium.trophyAwardTag')}
                          </span>
                        )}
                        {p.nonCashReward && (
                          <p className="text-[11px] text-slate-300 leading-snug">{p.nonCashReward}</p>
                        )}
                      </div>
                    ) : (
                      <div className="pt-1 border-t border-white/10">
                        <p className="text-xs font-medium text-amber-100/90 leading-relaxed flex items-start gap-1.5">
                          <Medal className="w-3.5 h-3.5 text-[#FACC15] shrink-0 mt-0.5" />
                          <span>{p.nonCashReward || t('podium.trophyAwardTag')}</span>
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })()}

      {/* 5. CONFIRMED PARTICIPATING TEAMS GRID (Clickable -> Roster Drawer) */}
      <Reveal>
      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="font-heading font-black text-lg text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-[#38BDF8] shrink-0" />
            <span>{tr('Các Đội Tham Gia', 'Participating Teams')} ({tournament.teams.length})</span>
          </h3>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-[11px] text-slate-400">
              {tr('Bấm vào đội bất kỳ để xem đội hình & lịch sử trận đấu', 'Click any team to inspect squad roster & match history')}
            </span>
            {tournament.teams.length > 0 && (
              <Link
                to={withLang(`/tournaments/${tournament.slug}/teams`)}
                className="text-[11px] font-bold text-orange-400 hover:text-orange-300 transition-colors"
              >
                {tr('Xem toàn bộ Đội & VĐV →', 'View All Teams & Rosters →')}
              </Link>
            )}
          </div>
        </div>

        {tournament.teams.length === 0 ? (
          <div className="rounded-3xl bg-[#0b0d12]/78 backdrop-blur-md border border-white/12 p-8 text-center text-xs text-slate-500">
            {tr(
              'Danh sách các đội chính thức sẽ hiển thị tại đây sau khi được xác nhận.',
              'Confirmed teams will appear here once registrations are verified.'
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3">
            {tournament.teams.map((tm) => {
              const count = tournament.players.filter(
                (p) => p.teamId === tm.id && p.eligibilityStatus !== 'REJECTED'
              ).length;
              return (
                <button
                  key={tm.id}
                  type="button"
                  onMouseMove={onSpotlightMove}
                  onClick={() => onSelectTeam(tm)}
                  className="dva-spotlight text-left p-3 sm:p-4 rounded-2xl bg-[#0b0d12]/78 backdrop-blur-md border border-white/12 hover:bg-[#12161f]/90 hover:border-[#F97316]/50 hover:-translate-y-1 transition-all duration-300 flex items-center gap-2.5 sm:gap-3 cursor-pointer group min-w-0 overflow-hidden"
                >
                  <TeamLogoBadge
                    logoUrl={tm.logoUrl}
                    name={tm.name}
                    shortName={tm.shortName}
                    sizeClass="w-9 h-9 sm:w-11 sm:h-11"
                    imgWidth={160}
                  />
                  <div className="min-w-0">
                    <div className="font-bold text-xs sm:text-sm text-white group-hover:text-orange-400 transition-colors truncate">
                      {tm.name}
                    </div>
                    <div className="text-[10px] sm:text-[11px] text-slate-400 flex items-center gap-1 sm:gap-1.5 whitespace-nowrap">
                      {tm.pool && <span className="font-mono text-[#38BDF8]">{tr('Bảng', 'Pool')} {tm.pool}</span>}
                      <span>· {count} {tr('VĐV', 'players')}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
      </Reveal>
    </div>
  );
};
