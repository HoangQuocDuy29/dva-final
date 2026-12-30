import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Award,
  Calendar,
  Check,
  Clock,
  FileText,
  GitBranch,
  Link2,
  MapPin,
  Medal,
  Printer,
  Shield,
  Trophy,
  UserPlus,
} from 'lucide-react';
import { Tournament, TournamentMatch, TournamentTeam } from '../../types';
import { parseSupportedLang, withCurrentLangParam } from '../../lib/i18n';
import {
  MatchStageFilterKey,
  TournamentCourtFilter,
  computePoolStandings,
  matchesStageFilter,
  matchesTournamentCourtFilter,
  normalizeTournamentCourtName,
} from '../../shared/tournaments';
import { MatchScoreboardRow } from './MatchScoreboardRow';
import { PoolStandingsTable } from './PoolStandingsTable';
import { useTournamentLang } from './TournamentLangContext';

const STAGE_TO_SLUG: Record<Exclude<MatchStageFilterKey, 'ALL'>, string> = { POOL: 'group-stage', QUARTERFINAL: 'qf', SEMIFINAL: 'sf', FINALS: 'finals' };
const SLUG_TO_STAGE: Record<string, MatchStageFilterKey> = { 'group-stage': 'POOL', group: 'POOL', pool: 'POOL', qf: 'QUARTERFINAL', quarterfinals: 'QUARTERFINAL', quarterfinal: 'QUARTERFINAL', sf: 'SEMIFINAL', semifinals: 'SEMIFINAL', semifinal: 'SEMIFINAL', finals: 'FINALS', final: 'FINALS' };
const parseStageParam = (raw?: string | null): MatchStageFilterKey => SLUG_TO_STAGE[String(raw || '').replace(/^#(stage-)?/, '').trim().toLowerCase()] || 'ALL';
const parseCourtParam = (raw?: string | null): TournamentCourtFilter => {
  const v = String(raw || '').trim().toUpperCase();
  return v === 'A' || v === 'COURT A' ? 'Court A' : v === 'B' || v === 'COURT B' ? 'Court B' : 'ALL';
};

interface TournamentScheduleViewProps {
  tournament: Tournament;
  stageParam?: string;
  onSelectTeam: (team: TournamentTeam) => void;
  onOpenRegister: () => void;
}

export const TournamentScheduleView: React.FC<TournamentScheduleViewProps> = ({
  tournament,
  stageParam,
  onSelectTeam,
  onOpenRegister,
}) => {
  const { lang, t, tr, withLang } = useTournamentLang();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const urlStage = parseStageParam(stageParam || location.hash);
  const urlCourt = parseCourtParam(searchParams.get('court'));
  const [stageFilter, setStageFilter] = useState<MatchStageFilterKey>(urlStage);
  const [courtFilter, setCourtFilter] = useState<TournamentCourtFilter>(urlCourt);
  const [teamFilter, setTeamFilter] = useState<string>('ALL');
  const [copiedLink, setCopiedLink] = useState(false);
  const internalNavRef = useRef(false);

  useEffect(() => {
    setStageFilter(urlStage);
    setCourtFilter(urlCourt);
    if (internalNavRef.current) { internalNavRef.current = false; return; }
    if (urlStage === 'ALL') return;
    const targetId = `stage-${STAGE_TO_SLUG[urlStage]}`;
    const timer = window.setTimeout(() => {
      (document.getElementById(targetId) || document.getElementById('schedule-empty-stage'))
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 90);
    return () => window.clearTimeout(timer);
  }, [urlStage, urlCourt, tournament.slug, tournament.matches.length]);

  const syncUrl = (nextStage: MatchStageFilterKey, nextCourt: TournamentCourtFilter) => {
    internalNavRef.current = true;
    const base = `/tournaments/${tournament.slug}/schedule${nextStage === 'ALL' ? '' : `/${STAGE_TO_SLUG[nextStage]}`}`;
    const sp = new URLSearchParams();
    if (nextCourt === 'Court A') sp.set('court', 'A');
    else if (nextCourt === 'Court B') sp.set('court', 'B');
    const curLang = parseSupportedLang(new URLSearchParams(window.location.search).get('lang')) || (lang === 'vi' ? 'vi' : null);
    if (curLang) sp.set('lang', curLang);
    const q = sp.toString();
    navigate(`${base}${q ? `?${q}` : ''}`, { replace: true });
  };
  const handleSelectStage = (next: MatchStageFilterKey) => { setStageFilter(next); syncUrl(next, courtFilter); };
  const handleSelectCourt = (next: TournamentCourtFilter) => { setCourtFilter(next); syncUrl(stageFilter, next); };
  const handleCopyScheduleLink = () => {
    navigator.clipboard?.writeText(withCurrentLangParam(window.location.href)).catch(() => undefined);
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2000);
  };

  const teamMap = useMemo(
    () => new Map(tournament.teams.map((tm) => [tm.id, tm])),
    [tournament.teams]
  );
  const officialMap = useMemo(
    () => new Map(tournament.officials.map((o) => [o.id, o])),
    [tournament.officials]
  );

  const standingsA = useMemo(
    () => computePoolStandings(tournament.teams, tournament.matches, 'A'),
    [tournament.teams, tournament.matches]
  );
  const standingsB = useMemo(
    () => computePoolStandings(tournament.teams, tournament.matches, 'B'),
    [tournament.teams, tournament.matches]
  );

  const stageCounts = useMemo(
    () => ({
      ALL: tournament.matches.length,
      POOL: tournament.matches.filter((m) => matchesStageFilter(m.stage, 'POOL')).length,
      QUARTERFINAL: tournament.matches.filter((m) => matchesStageFilter(m.stage, 'QUARTERFINAL')).length,
      SEMIFINAL: tournament.matches.filter((m) => matchesStageFilter(m.stage, 'SEMIFINAL')).length,
      FINALS: tournament.matches.filter((m) => matchesStageFilter(m.stage, 'FINALS')).length,
    }),
    [tournament.matches]
  );

  const filteredMatches = useMemo(() => {
    return tournament.matches
      .filter((m) => {
        if (!matchesStageFilter(m.stage, stageFilter)) return false;
        if (!matchesTournamentCourtFilter(m.courtName, courtFilter)) return false;
        if (teamFilter !== 'ALL' && m.homeTeamId !== teamFilter && m.awayTeamId !== teamFilter) {
          return false;
        }
        return true;
      })
      .sort((a, b) => (a.matchOrder ?? 0) - (b.matchOrder ?? 0));
  }, [tournament.matches, stageFilter, courtFilter, teamFilter]);

  if (tournament.matches.length === 0) {
    const canReg =
      tournament.mode === 'HOSTED' &&
      tournament.status === 'UPCOMING' &&
      tournament.isRegistrationOpen &&
      !tournament.isRosterLocked;
    return (
      <div className="dva-glass-panel rounded-3xl p-8 sm:p-12 text-center space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-[#38BDF8]/10 border border-[#38BDF8]/30 flex items-center justify-center mx-auto">
          <Calendar className="w-7 h-7 text-[#38BDF8]" />
        </div>
        <div className="space-y-2 max-w-xl mx-auto">
          <span className="inline-block px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-sky-500/15 text-sky-300 border border-sky-500/30">
            {t('prep.badge')}
          </span>
          <h3 className="font-heading font-black text-xl sm:text-2xl text-white">
            {t('schedule.noMatchesTitle')}
          </h3>
          <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
            {t('schedule.noMatchesDesc')}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            to={withLang(`/tournaments/${tournament.slug}/rules`)}
            className="px-4 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs font-bold text-slate-200 inline-flex items-center gap-1.5 transition-colors"
          >
            <FileText className="w-4 h-4 text-[#38BDF8]" />
            <span>{t('prep.viewRules')}</span>
          </Link>
          {canReg && (
            <button
              type="button"
              onClick={onOpenRegister}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#8B0000] to-[#F97316] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>{t('prep.registerNow')}</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  const getTeamOutcomeBadge = (m: TournamentMatch, side: 'HOME' | 'AWAY') => {
    if (m.status !== 'COMPLETED' || !m.winnerTeamId) return null;
    const sideTeamId = side === 'HOME' ? m.homeTeamId : m.awayTeamId;
    if (!sideTeamId) return null;
    const won = m.winnerTeamId === sideTeamId;

    if (m.stage === 'QUARTERFINAL') {
      return won ? (
        <span className="inline-flex items-center gap-1 whitespace-nowrap px-2 py-0.5 rounded-md bg-emerald-950/90 text-emerald-300 border border-emerald-700/70 text-[10px] font-bold">
          ✓ {t('schedule.outcomeAdvanceSf')}
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 whitespace-nowrap px-2 py-0.5 rounded-md bg-red-950/80 text-red-300 border border-red-800/60 text-[10px] font-semibold">
          ✕ {t('schedule.outcomeEliminated')}
        </span>
      );
    }

    if (m.stage === 'SEMIFINAL') {
      return won ? (
        <span className="inline-flex items-center gap-1 whitespace-nowrap px-2 py-0.5 rounded-md bg-amber-950/80 text-amber-300 border border-amber-600/60 text-[10px] font-bold">
          → {t('schedule.outcomeFinal')}
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 whitespace-nowrap px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 border border-slate-700 text-[10px] font-semibold">
          → {t('schedule.outcomeThird')}
        </span>
      );
    }

    if (m.stage === 'THIRD_PLACE') {
      return won ? (
        <span className="inline-flex items-center gap-1 whitespace-nowrap px-2 py-0.5 rounded-md bg-orange-950/90 text-orange-300 border border-orange-600/60 text-[10px] font-black">
          🥉 {t('schedule.outcomeBronze')}
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 whitespace-nowrap px-2 py-0.5 rounded-md bg-slate-900 text-slate-400 border border-slate-700 text-[10px] font-semibold">
          {t('schedule.outcomeFourth')}
        </span>
      );
    }

    if (m.stage === 'FINAL') {
      return won ? (
        <span className="inline-flex items-center gap-1 whitespace-nowrap px-2 py-0.5 rounded-md bg-[#FACC15]/20 text-[#FACC15] border border-[#FACC15]/60 text-[10px] font-black">
          🏆 {t('schedule.outcomeChampion')}
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 whitespace-nowrap px-2 py-0.5 rounded-md bg-slate-800 text-slate-200 border border-slate-600 text-[10px] font-bold">
          🥈 {t('schedule.outcomeRunnerUp')}
        </span>
      );
    }

    return null;
  };

  const renderMatchCard = (m: TournamentMatch, variant: 'default' | 'bronze' | 'final' = 'default') => {
    const homeTeam = m.homeTeamId ? teamMap.get(m.homeTeamId) : null;
    const awayTeam = m.awayTeamId ? teamMap.get(m.awayTeamId) : null;
    const ref = m.officialId ? officialMap.get(m.officialId) : null;
    const isLive = m.status === 'LIVE';
    const isDone = m.status === 'COMPLETED';

    const cardFrame = isLive
      ? 'dva-glass-card border-red-500/75 shadow-lg shadow-red-950/30'
      : variant === 'final'
      ? 'dva-glass-card border-[#FACC15]/45 bg-gradient-to-br from-amber-500/15 via-white/[0.04] to-white/[0.03] shadow-lg shadow-amber-950/20'
      : variant === 'bronze'
      ? 'dva-glass-card border-orange-500/40 bg-gradient-to-br from-orange-500/15 via-white/[0.04] to-white/[0.03]'
      : 'dva-glass-card';

    const homeOutcome = getTeamOutcomeBadge(m, 'HOME');
    const awayOutcome = getTeamOutcomeBadge(m, 'AWAY');

    return (
      <div
        key={m.id}
        className={`p-3.5 sm:p-5 space-y-3.5 sm:space-y-4 overflow-hidden ${cardFrame}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 text-xs">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <span className="px-2 sm:px-2.5 py-0.5 rounded-lg bg-white/[0.06] border border-white/15 font-mono font-black text-white whitespace-nowrap shrink-0">
              {m.matchCode}
            </span>
            <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase whitespace-nowrap shrink-0">
              {m.stage}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-x-2 gap-y-1 ml-auto">
            <span className="inline-flex items-center gap-1 text-[11px] text-[#38BDF8] font-bold whitespace-nowrap shrink-0">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span>{normalizeTournamentCourtName(m.courtName)}</span>
            </span>
            {m.scheduledTime && (
              <span className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-300 whitespace-nowrap shrink-0">
                <Clock className="w-3 h-3 text-slate-500 shrink-0" />
                <span>{m.scheduledTime}</span>
              </span>
            )}
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-black uppercase whitespace-nowrap shrink-0 ${
                isLive
                  ? 'bg-red-600 text-white animate-pulse'
                  : isDone
                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              {m.status}
            </span>
          </div>
        </div>

        {/* Symmetrical 3-Column Teams & VS / Score */}
        <MatchScoreboardRow
          match={m}
          homeTeam={homeTeam}
          awayTeam={awayTeam}
          onSelectTeam={onSelectTeam}
          homeBadge={homeOutcome}
          awayBadge={awayOutcome}
        />

        {/* Assigned Official Footer */}
        {ref && (
          <div className="pt-3 border-t border-white/10 flex items-center justify-end text-[11px]">
            <span className="inline-flex items-center gap-1 text-slate-400">
              <Shield className="w-3 h-3 text-[#38BDF8]" />
              Ref: <strong className="text-slate-200">{ref.fullName}</strong>
            </span>
          </div>
        )}
      </div>
    );
  };

  const poolAMatches = filteredMatches.filter((m) => m.stage === 'POOL_A');
  const poolBMatches = filteredMatches.filter((m) => m.stage === 'POOL_B');
  const groupMatches = filteredMatches.filter((m) => m.stage === 'GROUP');
  const hasGroupMatches = poolAMatches.length > 0 || poolBMatches.length > 0 || groupMatches.length > 0;
  const qfMatches = filteredMatches.filter((m) => m.stage === 'QUARTERFINAL');
  const sfMatches = filteredMatches.filter((m) => m.stage === 'SEMIFINAL');
  const thirdMatches = filteredMatches.filter((m) => m.stage === 'THIRD_PLACE');
  const finalMatches = filteredMatches.filter((m) => m.stage === 'FINAL');

  const stageFilterOptions: Array<{ key: MatchStageFilterKey; label: string }> = [
    { key: 'ALL', label: `${t('schedule.allStages')} (${stageCounts.ALL})` },
    ...([
      ['POOL', t('schedule.poolStage'), stageCounts.POOL],
      ['QUARTERFINAL', t('schedule.quarterfinals'), stageCounts.QUARTERFINAL],
      ['SEMIFINAL', t('schedule.semifinals'), stageCounts.SEMIFINAL],
      ['FINALS', t('schedule.finals'), stageCounts.FINALS],
    ] as const)
      .filter(([key, , cnt]) => cnt > 0 || stageFilter === key)
      .map(([key, lbl, cnt]) => ({ key, label: `${lbl} (${cnt})` })),
  ];

  return (
    <div className="space-y-6">
      {/* Live Courtside Strip: Current Match & Up Next for Court A / Court B */}
      {(() => {
        const ordered = [...tournament.matches].sort((a, b) => (a.matchOrder ?? 0) - (b.matchOrder ?? 0));
        const courtCards = (['Court A', 'Court B'] as const).map((court) => {
          const courtMatches = ordered.filter((m) => normalizeTournamentCourtName(m.courtName) === court);
          const live = courtMatches.find((m) => m.status === 'LIVE') || null;
          const upNext = courtMatches.find((m) => m.status === 'SCHEDULED') || null;
          return { court, live, upNext };
        });
        if (!courtCards.some((c) => c.live || c.upNext)) return null;
        const labelFor = (m: TournamentMatch) => {
          const h = (m.homeTeamId ? teamMap.get(m.homeTeamId)?.shortName || teamMap.get(m.homeTeamId)?.name : m.homeLabel) || 'TBD';
          const a = (m.awayTeamId ? teamMap.get(m.awayTeamId)?.shortName || teamMap.get(m.awayTeamId)?.name : m.awayLabel) || 'TBD';
          return `${h} vs ${a}`;
        };
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 print:hidden">
            {courtCards.map(({ court, live, upNext }) => (
              <div
                key={court}
                className="rounded-2xl dva-glass-panel p-4 flex flex-col gap-2.5 border border-white/10"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-sky-300">{court}</span>
                  {live ? (
                    <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-black uppercase animate-pulse">
                      {tr('Đang đấu', 'Now Playing')} · {live.matchCode}
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-white/[0.06] text-slate-300 text-[10px] font-bold uppercase">
                      {tr('Chờ trận', 'Standby')}
                    </span>
                  )}
                </div>
                {live && (
                  <div className="flex items-center justify-between gap-2 text-sm font-bold text-white">
                    <span className="truncate">{labelFor(live)}</span>
                    <span className="font-mono text-orange-400 shrink-0">
                      {live.homeSetsWon} - {live.awaySetsWon}
                    </span>
                  </div>
                )}
                <div className="text-[11px] text-slate-400 flex items-center justify-between gap-2 pt-1 border-t border-white/[0.06]">
                  <span className="uppercase font-bold text-slate-500">{tr('Kế tiếp', 'Up Next')}</span>
                  {upNext ? (
                    <span className="text-slate-200 font-semibold truncate">
                      {upNext.matchCode} · {labelFor(upNext)}
                      {upNext.scheduledTime ? ` (${upNext.scheduledTime})` : ''}
                    </span>
                  ) : (
                    <span className="text-slate-500 italic">{tr('Không còn trận sắp tới', 'No upcoming matches')}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        );
      })()}

      {/* Stage, Court & Team Filter Bar */}
      <div className="p-3.5 sm:p-4 rounded-3xl dva-glass-panel space-y-3 overflow-hidden">
        {stageFilterOptions.length > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs">
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-stretch sm:items-center gap-1.5 flex-1 min-w-0">
              {stageFilterOptions.map((tab, idx) => {
                const isOddLast =
                  stageFilterOptions.length % 2 === 1 && idx === stageFilterOptions.length - 1;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => handleSelectStage(tab.key)}
                    className={`px-2.5 sm:px-3.5 py-2 sm:py-1.5 rounded-full font-bold transition-colors cursor-pointer text-center leading-tight min-w-0 whitespace-nowrap ${
                      isOddLast ? 'col-span-2 sm:col-span-1' : ''
                    } ${
                      stageFilter === tab.key
                        ? 'bg-[#F97316] text-white shadow'
                        : 'dva-glass-pill text-slate-300 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
            <button type="button" onClick={handleCopyScheduleLink} title="Copy direct link to current schedule filter" className="print:hidden px-3 py-1.5 rounded-full dva-glass-pill text-[11px] font-bold text-slate-200 hover:text-white hover:bg-white/10 inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0">
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Link2 className="w-3.5 h-3.5 text-[#38BDF8]" />}
              <span>{copiedLink ? tr('Đã copy link!', 'Link copied!') : tr('Sao chép link', 'Copy Link')}</span>
            </button>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 min-w-0">
          <div className="flex items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1.5 rounded-full dva-glass-pill text-[11px] font-bold text-slate-200 hover:text-white hover:bg-white/10 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              title="Print offline schedule backup"
            >
              <Printer className="w-3.5 h-3.5 text-sky-300" />
              <span>{tr('In lịch đấu', 'Print Backup')}</span>
            </button>
          </div>
          <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 sm:gap-1.5 p-1 dva-glass-pill text-[11px] sm:text-xs w-full sm:w-auto">
            {(['ALL', 'Court A', 'Court B'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => handleSelectCourt(c)}
                className={`px-2 sm:px-3.5 py-1.5 rounded-full font-bold transition-colors cursor-pointer whitespace-nowrap text-center ${
                  courtFilter === c
                    ? 'bg-[#38BDF8] text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {c === 'ALL' ? t('schedule.allCourts') : c}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-auto min-w-0 max-w-full overflow-hidden">
            <select
              value={teamFilter}
              onChange={(e) => setTeamFilter(e.target.value)}
              className="w-full sm:w-auto max-w-full truncate pr-8 pl-3.5 py-2 box-border dva-glass-pill text-xs text-white font-semibold"
            >
              <option value="ALL" className="bg-[#0B0D12]">{t('schedule.allTeams')}</option>
              {tournament.teams.map((tm) => (
                <option key={tm.id} value={tm.id} className="bg-[#0B0D12]">
                  {tm.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {filteredMatches.length === 0 && (
        <div id="schedule-empty-stage" className="dva-glass-panel rounded-3xl p-10 text-center space-y-3 text-xs text-slate-400 scroll-mt-28">
          <p>{t('schedule.noFilteredMatches')}</p>
          {stageFilter !== 'ALL' && (
            <button type="button" onClick={() => handleSelectStage('ALL')} className="px-4 py-1.5 rounded-full bg-white/10 hover:bg-white/15 text-white font-bold cursor-pointer">
              {t('schedule.allStages')}
            </button>
          )}
        </div>
      )}

      {/* Stage 1: Group Stage (Integrated Standings + Pool A & Pool B Matches) */}
      {hasGroupMatches && (
        <section id="stage-group-stage" className="space-y-4 scroll-mt-28">
          <div className="space-y-1 px-1">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#38BDF8]" />
              <h3 className="font-heading font-black text-lg text-white">
                {t('schedule.groupStageTitle')}
              </h3>
            </div>
            <p className="text-xs text-slate-400">{t('schedule.groupStageSub')}</p>
          </div>

          {tournament.trackingMode === 'FULL_BRACKET' && (standingsA.length > 0 || standingsB.length > 0) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {(poolAMatches.length > 0 || (poolAMatches.length === 0 && poolBMatches.length === 0)) && (
                <PoolStandingsTable
                  title={t('bracket.poolA')}
                  rows={standingsA}
                  teamMap={teamMap}
                  onSelectTeam={onSelectTeam}
                  compact
                />
              )}
              {(poolBMatches.length > 0 || (poolAMatches.length === 0 && poolBMatches.length === 0)) && (
                <PoolStandingsTable
                  title={t('bracket.poolB')}
                  rows={standingsB}
                  teamMap={teamMap}
                  onSelectTeam={onSelectTeam}
                  compact
                />
              )}
            </div>
          )}

          {poolAMatches.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 px-1">
                <span className="px-2.5 py-0.5 rounded-full bg-orange-500/15 border border-orange-500/35 text-[11px] font-black uppercase text-orange-300">
                  {t('schedule.poolAMatches')}
                </span>
                <span className="text-[11px] font-mono text-slate-500">({poolAMatches.length})</span>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {poolAMatches.map((m) => renderMatchCard(m))}
              </div>
            </div>
          )}

          {poolBMatches.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 px-1">
                <span className="px-2.5 py-0.5 rounded-full bg-sky-500/15 border border-sky-500/35 text-[11px] font-black uppercase text-sky-300">
                  {t('schedule.poolBMatches')}
                </span>
                <span className="text-[11px] font-mono text-slate-500">({poolBMatches.length})</span>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {poolBMatches.map((m) => renderMatchCard(m))}
              </div>
            </div>
          )}

          {groupMatches.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 px-1">
                <span className="px-2.5 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-[11px] font-black uppercase text-slate-300">
                  {t('schedule.generalMatches')}
                </span>
                <span className="text-[11px] font-mono text-slate-500">({groupMatches.length})</span>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {groupMatches.map((m) => renderMatchCard(m))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Stage 2: Quarter-Finals */}
      {qfMatches.length > 0 && (
        <section id="stage-qf" className="space-y-3 scroll-mt-28">
          <div className="space-y-1 px-1">
            <div className="flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-[#F97316]" />
              <h3 className="font-heading font-black text-lg text-white">
                {t('schedule.qfTitle')}
              </h3>
            </div>
            <p className="text-xs text-slate-400">{t('schedule.qfSub')}</p>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {qfMatches.map((m) => renderMatchCard(m))}
          </div>
        </section>
      )}

      {/* Stage 3: Semi-Finals */}
      {sfMatches.length > 0 && (
        <section id="stage-sf" className="space-y-3 scroll-mt-28">
          <div className="space-y-1 px-1">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-purple-400" />
              <h3 className="font-heading font-black text-lg text-white">
                {t('schedule.sfTitle')}
              </h3>
            </div>
            <p className="text-xs text-slate-400">{t('schedule.sfSub')}</p>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {sfMatches.map((m) => renderMatchCard(m))}
          </div>
        </section>
      )}

      {/* Stage 4: Medal Matches (Third Place & Grand Final) */}
      {(thirdMatches.length > 0 || finalMatches.length > 0) && (
        <section id="stage-finals" className="space-y-4 scroll-mt-28">
          <div className="flex items-center gap-2 px-1">
            <Trophy className="w-4 h-4 text-[#FACC15]" />
            <h3 className="font-heading font-black text-lg text-white">
              {t('schedule.medalTitle')}
            </h3>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {thirdMatches.map((m) => (
              <div key={m.id} className="space-y-2">
                <div className="flex items-center justify-between gap-2 px-1 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-black uppercase text-orange-300">
                    <Medal className="w-3.5 h-3.5" />
                    {t('schedule.thirdPlaceBadge')}
                  </span>
                  <span className="text-[11px] text-slate-400 hidden sm:inline">
                    {t('schedule.thirdPlaceSub')}
                  </span>
                </div>
                {renderMatchCard(m, 'bronze')}
              </div>
            ))}

            {finalMatches.map((m) => (
              <div key={m.id} className="space-y-2">
                <div className="flex items-center justify-between gap-2 px-1 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-black uppercase text-[#FACC15]">
                    <Trophy className="w-3.5 h-3.5" />
                    {t('schedule.grandFinalBadge')}
                  </span>
                  <span className="text-[11px] text-slate-400 hidden sm:inline">
                    {t('schedule.grandFinalSub')}
                  </span>
                </div>
                {renderMatchCard(m, 'final')}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
