import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CalendarDays, Check, ChevronDown, ClipboardCheck, FileText, Gift, GitBranch, ShieldCheck, Trophy, Users } from 'lucide-react';
import { Tournament, TournamentTeam } from '../types';
import { tournamentService } from '../services/api';
import {
  formatTournamentScheduleDisplay,
  formatYmdToDdMmYyyy,
  resolveDefaultTournament,
} from '../shared/tournaments';
import { ShareButton } from '../components/common/ShareButton';
import { ConnectionRetryCard, SlowServerPill } from '../components/common/GlassLoading';
import { useSafariResumeRefresh } from '../utils/safariLifecycle';
import { TournamentLangProvider, useTournamentLang } from '../components/tournaments/TournamentLangContext';
import { TournamentOverviewView } from '../components/tournaments/TournamentOverviewView';

const TournamentBracketView = lazy(() =>
  import('../components/tournaments/TournamentBracketView').then((m) => ({ default: m.TournamentBracketView }))
);
const TournamentScheduleView = lazy(() =>
  import('../components/tournaments/TournamentScheduleView').then((m) => ({ default: m.TournamentScheduleView }))
);
const TournamentRulesView = lazy(() =>
  import('../components/tournaments/TournamentRulesAndOfficialsView').then((m) => ({ default: m.TournamentRulesView }))
);
const TournamentOfficialsView = lazy(() =>
  import('../components/tournaments/TournamentRulesAndOfficialsView').then((m) => ({ default: m.TournamentOfficialsView }))
);
const TeamRosterDrawer = lazy(() =>
  import('../components/tournaments/TeamRosterDrawer').then((m) => ({ default: m.TeamRosterDrawer }))
);
const CaptainRegisterModal = lazy(() =>
  import('../components/tournaments/CaptainRegisterModal').then((m) => ({ default: m.CaptainRegisterModal }))
);
const TournamentCheckInView = lazy(() =>
  import('../components/tournaments/TournamentCheckInView').then((m) => ({ default: m.TournamentCheckInView }))
);
const TournamentOfficialRosterView = lazy(() =>
  import('../components/tournaments/TournamentOfficialRosterView').then((m) => ({ default: m.TournamentOfficialRosterView }))
);
const TournamentPlayerJoinView = lazy(() =>
  import('../components/tournaments/TournamentPlayerJoinView').then((m) => ({ default: m.TournamentPlayerJoinView }))
);
const TournamentTeamsRostersView = lazy(() =>
  import('../components/tournaments/TournamentTeamsRostersView').then((m) => ({ default: m.TournamentTeamsRostersView }))
);
const TournamentPrizesView = lazy(() =>
  import('../components/tournaments/TournamentPrizesView').then((m) => ({ default: m.TournamentPrizesView }))
);

type SubView = 'overview' | 'teams' | 'bracket' | 'schedule' | 'prizes' | 'rules' | 'officials' | 'checkin' | 'roster' | 'join';
const VALID_SUBVIEWS: readonly SubView[] = ['overview', 'teams', 'bracket', 'schedule', 'prizes', 'rules', 'officials', 'checkin', 'roster', 'join'] as const;

const TournamentsPageContent: React.FC = () => {
  const { lang, setLang, t, tr, withLang } = useTournamentLang();
  const navigate = useNavigate();
  const { slug, subView, stage } = useParams<{ slug?: string; subView?: string; stage?: string }>();

  const [initialCache] = useState(() => tournamentService.getCachedTournaments());
  const [tournaments, setTournaments] = useState<Tournament[]>(() =>
    initialCache ? initialCache.data : []
  );
  const [loading, setLoading] = useState<boolean>(() => !initialCache);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedTeamForDrawer, setSelectedTeamForDrawer] = useState<TournamentTeam | null>(null);
  const [registerModalOpen, setRegisterModalOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const switcherRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!switcherOpen) return undefined;
    const handleClickOutside = (e: MouseEvent) => {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSwitcherOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [switcherOpen]);

  const loadTournaments = useCallback(async (forceRefresh = false, showSpinner = false) => {
    if (showSpinner) setLoading(true);
    setLoadError(null);
    try {
      const list = await tournamentService.getTournaments({ forceRefresh });
      setTournaments(list);
    } catch (err: any) {
      console.error('[TournamentsPage] Failed loading tournaments:', err);
      setLoadError(err?.message || 'Không thể tải danh sách giải đấu.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialCache && !initialCache.isStale) return;
    void loadTournaments(Boolean(initialCache?.isStale), !initialCache);
  }, [initialCache, loadTournaments]);

  useSafariResumeRefresh(
    () => void loadTournaments(true, tournaments.length === 0),
    { isEmpty: (!loading && tournaments.length === 0) || Boolean(loadError) }
  );

  // Handle direct /tournaments/rules or /tournaments/bracket shortcuts without a slug
  const resolvedSlug = useMemo(() => {
    if (!slug) return undefined;
    const lowered = slug.toLowerCase();
    if ((VALID_SUBVIEWS as readonly string[]).includes(lowered)) {
      const def = resolveDefaultTournament(tournaments);
      return def ? def.slug : undefined;
    }
    return slug;
  }, [slug, tournaments]);

  const activeSubView: SubView = useMemo(() => {
    if (slug && (VALID_SUBVIEWS as readonly string[]).includes(slug.toLowerCase()) && !subView) {
      return slug.toLowerCase() as SubView;
    }
    const candidate = (subView || 'overview').toLowerCase();
    return (VALID_SUBVIEWS as readonly string[]).includes(candidate)
      ? (candidate as SubView)
      : 'overview';
  }, [slug, subView]);

  const activeTournament = useMemo(() => {
    if (tournaments.length === 0) return null;
    if (resolvedSlug) {
      const exact = tournaments.find((item) => item.slug === resolvedSlug || item.id === resolvedSlug);
      if (exact) return exact;
    }
    return resolveDefaultTournament(tournaments);
  }, [tournaments, resolvedSlug]);

  const isPrizesTabEnabled = activeTournament?.prizeShowcase?.enabled === true;

  // Redirect direct /tournaments/:slug/prizes visits back to overview when Prizes tab is disabled
  useEffect(() => {
    if (activeTournament && activeSubView === 'prizes' && !isPrizesTabEnabled) {
      navigate(withLang(`/tournaments/${activeTournament.slug}`), { replace: true });
    }
  }, [activeTournament, activeSubView, isPrizesTabEnabled, navigate, withLang]);

  // Visibility-aware 15s polling ONLY when the active tournament is LIVE (ONGOING)
  useEffect(() => {
    if (!activeTournament || activeTournament.status !== 'ONGOING') return undefined;
    const interval = setInterval(async () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      try {
        const fresh = await tournamentService.getTournament(activeTournament.slug, { noCache: true });
        setTournaments((prev) => prev.map((item) => (item.id === fresh.id ? fresh : item)));
      } catch {
        // ignore transient errors
      }
    }, 15_000);
    return () => clearInterval(interval);
  }, [activeTournament]);

  const handleSwitchTournament = (nextSlug: string) => {
    const suffix = activeSubView === 'overview' ? '' : `/${activeSubView}`;
    navigate(withLang(`/tournaments/${nextSlug}${suffix}`));
  };

  if (loading && tournaments.length === 0) {
    return (
      <div className="min-h-screen bg-transparent text-white py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="dva-skeleton h-10 w-72 max-w-full rounded-2xl" />
          <div className="dva-skeleton h-64 w-full rounded-3xl p-6 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="dva-skeleton-bar h-5 w-32 rounded-full" />
              <div className="dva-skeleton-bar h-8 w-80 max-w-full" />
              <div className="dva-skeleton-bar h-4 w-96 max-w-full" />
            </div>
            <div className="flex gap-2">
              <div className="dva-skeleton-bar h-9 w-28 rounded-full" />
              <div className="dva-skeleton-bar h-9 w-28 rounded-full" />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="dva-skeleton h-32 rounded-2xl p-5 space-y-3">
                <div className="dva-skeleton-bar h-3.5 w-24" />
                <div className="dva-skeleton-bar h-6 w-36" />
                <div className="dva-skeleton-bar h-3 w-44 max-w-full" />
              </div>
            ))}
          </div>
          <SlowServerPill active />
        </div>
      </div>
    );
  }

  if (!activeTournament && loadError) {
    return (
      <div className="min-h-[65vh] bg-transparent text-white py-20 px-4 flex items-center justify-center">
        <ConnectionRetryCard
          message={loadError}
          retrying={loading}
          onRetry={() => void loadTournaments(true, true)}
        />
      </div>
    );
  }

  if (!activeTournament) {
    return (
      <div className="min-h-screen bg-transparent text-white py-24 px-4 flex flex-col items-center justify-center text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-[#111827] border border-[#1E293B] flex items-center justify-center text-[#F97316]">
          <Trophy className="w-8 h-8" />
        </div>
        <h1 className="font-heading font-black text-2xl sm:text-3xl">{t('header.emptyTitle')}</h1>
        <p className="text-xs sm:text-sm text-slate-400 max-w-md">{t('header.emptyDesc')}</p>
        <Link
          to="/news"
          className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#8B0000] to-[#F97316] text-xs font-bold text-white shadow"
        >
          {tr('Xem Tin tức CLB', 'Browse Club News')}
        </Link>
      </div>
    );
  }

  const navTabs: Array<{ id: SubView; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }>; hidden?: boolean }> = [
    { id: 'overview', label: t('tabs.overview'), shortLabel: 'Overview', icon: Trophy },
    {
      id: 'teams',
      label: t('tabs.teams'),
      shortLabel: 'Teams',
      icon: Users,
      hidden:
        activeTournament.mode === 'PARTICIPATING' &&
        activeTournament.trackingMode === 'DVA_FOCUS' &&
        activeTournament.teams.length === 0,
    },
    {
      id: 'checkin',
      label: t('tabs.checkin'),
      shortLabel: 'Check-in',
      icon: ClipboardCheck,
      hidden: !(activeTournament.mode === 'PARTICIPATING' && Boolean(activeTournament.positionQuotas)),
    },
    {
      id: 'roster',
      label: t('tabs.roster'),
      shortLabel: 'Roster',
      icon: Users,
      hidden: !(activeTournament.mode === 'PARTICIPATING' && Boolean(activeTournament.positionQuotas)),
    },
    {
      id: 'bracket',
      label: t('tabs.bracket'),
      shortLabel: 'Bracket',
      icon: GitBranch,
      hidden: activeTournament.trackingMode === 'DVA_FOCUS',
    },
    { id: 'schedule', label: t('tabs.schedule'), shortLabel: 'Schedule', icon: CalendarDays },
    {
      id: 'prizes',
      label: t('tabs.prizes'),
      shortLabel: tr('Giải thưởng', 'Prizes'),
      icon: Gift,
      hidden: activeTournament.prizeShowcase?.enabled !== true,
    },
    { id: 'rules', label: t('tabs.rules'), shortLabel: 'Rules', icon: FileText },
    { id: 'officials', label: t('tabs.officials'), shortLabel: 'Refs', icon: ShieldCheck },
  ];

  const shareUrl = `${window.location.origin}${withLang(
    `/tournaments/${activeTournament.slug}${activeSubView === 'overview' ? '' : `/${activeSubView}`}`
  )}`;

  const visibleNavTabs = navTabs.filter((tab) => !tab.hidden);

  return (
    <div className="min-h-screen bg-transparent text-white py-4 sm:py-12 overflow-x-clip">
      <div className="max-w-7xl mx-auto pl-[max(0.875rem,env(safe-area-inset-left))] pr-[max(0.875rem,env(safe-area-inset-right))] sm:pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))] lg:px-8 space-y-4 sm:space-y-6">
        {/* Persistent Header & Smart Tournament Switcher */}
        <div className="relative z-30 rounded-2xl sm:rounded-3xl bg-[#0b0d12]/75 md:bg-black/45 md:backdrop-blur-md border border-white/10 p-3.5 sm:p-6 space-y-3 sm:space-y-4 overflow-visible">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4 w-full min-w-0">
            <div className="flex items-start justify-between gap-2 w-full lg:w-auto min-w-0">
              <div className="space-y-0.5 sm:space-y-1 min-w-0">
                <span className="text-[10px] sm:text-[11px] font-black uppercase tracking-widest text-[#F97316]">
                  {t('header.eyebrow')}
                </span>
                <h1 className="font-heading font-black text-xl sm:text-3xl text-white leading-tight">
                  {t('header.title')}
                </h1>
                <div className="flex flex-wrap items-center gap-x-2.5 sm:gap-x-3 gap-y-0.5 text-[11px] sm:text-xs text-slate-300 pt-0.5">
                  <span className="font-bold text-white">{activeTournament.name}</span>
                  <span className="font-mono text-[#FACC15]">
                    · {formatTournamentScheduleDisplay(activeTournament)}
                  </span>
                </div>
              </div>

              {/* Mobile compact actions: VI | EN + Icon-only Share */}
              <div className="flex sm:hidden items-center gap-1.5 shrink-0 pt-0.5">
                <div
                  role="group"
                  aria-label="Language switcher"
                  className="inline-flex items-center h-9 p-1 rounded-full bg-white/[0.04] border border-white/10 shrink-0"
                >
                  {(['vi', 'en'] as const).map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setLang(code)}
                      aria-pressed={lang === code}
                      className={`px-2.5 h-full rounded-full text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                        lang === code
                          ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white shadow'
                          : 'bg-transparent text-slate-300 hover:text-white hover:bg-white/[0.06]'
                      }`}
                    >
                      {code.toUpperCase()}
                    </button>
                  ))}
                </div>
                <ShareButton
                  url={shareUrl}
                  title={activeTournament.name}
                  text={tr(`Theo dõi giải ${activeTournament.name} tại DVA Volleyball Club`, `Follow ${activeTournament.name} on DVA Volleyball Club`)}
                  label={t('header.shareTournament')}
                  iconOnlyOnMobile
                  className="!rounded-full !w-9 !h-9 !p-0 !bg-white/[0.05] hover:!bg-white/[0.1] !border !border-white/15 !text-slate-100"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3 w-full lg:w-auto min-w-0 max-w-full">
              {/* Custom Spatial Glass Tournament Switcher Popover */}
              <div ref={switcherRef} className="relative w-full sm:w-auto min-w-0 max-w-full">
                <button
                  type="button"
                  aria-haspopup="listbox"
                  aria-expanded={switcherOpen}
                  aria-label={t('header.switcherLabel')}
                  onClick={() => setSwitcherOpen((prev) => !prev)}
                  className="w-full sm:w-auto sm:min-w-[270px] sm:max-w-[380px] rounded-full h-10 px-3.5 sm:px-4 bg-white/[0.05] hover:bg-white/[0.09] border border-white/15 text-slate-100 text-sm inline-flex items-center justify-between gap-3 transition-colors duration-150 cursor-pointer text-left"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        activeTournament.status === 'ONGOING'
                          ? 'bg-red-500 animate-pulse'
                          : activeTournament.status === 'UPCOMING'
                            ? 'bg-sky-400'
                            : 'bg-emerald-400'
                      }`}
                    />
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-300 shrink-0">
                      {activeTournament.status === 'ONGOING'
                        ? tr('TRỰC TIẾP', 'LIVE')
                        : activeTournament.status === 'UPCOMING'
                          ? tr('SẮP DIỄN RA', 'UPCOMING')
                          : tr('ĐÃ KẾT THÚC', 'COMPLETED')}
                    </span>
                    <span className="text-xs sm:text-[13px] font-bold text-white truncate">
                      {activeTournament.name}
                    </span>
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 ${
                      switcherOpen ? 'rotate-180 text-white' : ''
                    }`}
                  />
                </button>

                {switcherOpen && (
                  <div
                    role="listbox"
                    aria-label={t('header.switcherLabel')}
                    className="absolute right-0 mt-2 w-full sm:w-[360px] max-w-[calc(100vw-2rem)] rounded-2xl bg-[#0B0D12]/95 border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.85)] p-1.5 z-50 max-h-80 overflow-y-auto space-y-1"
                  >
                    {tournaments.map((item) => {
                      const isSelected = item.id === activeTournament.id;
                      const statusMeta =
                        item.status === 'ONGOING'
                          ? { label: tr('TRỰC TIẾP', 'LIVE'), cls: 'bg-red-500/20 text-red-300 border-red-500/40' }
                          : item.status === 'UPCOMING'
                            ? { label: tr('SẮP DIỄN RA', 'UPCOMING'), cls: 'bg-sky-500/15 text-sky-300 border-sky-500/35' }
                            : { label: tr('ĐÃ KẾT THÚC', 'COMPLETED'), cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35' };

                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => {
                            setSwitcherOpen(false);
                            handleSwitchTournament(item.slug);
                          }}
                          className={`w-full px-3 py-2.5 rounded-xl text-left flex items-center justify-between gap-2.5 transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#F97316]/15 border border-[#F97316]/40 text-white'
                              : 'border border-transparent hover:bg-white/[0.06] text-slate-200'
                          }`}
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border shrink-0 ${statusMeta.cls}`}
                              >
                                {statusMeta.label}
                              </span>
                              <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                                {formatYmdToDdMmYyyy(item.startDate)}
                              </span>
                            </div>
                            <div className="text-xs font-bold text-white truncate">{item.name}</div>
                          </div>
                          {isSelected && <Check className="w-4 h-4 text-[#F97316] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="hidden sm:flex flex-wrap items-center justify-between sm:justify-start gap-2.5 shrink-0">
                <div
                  role="group"
                  aria-label="Language switcher"
                  className="inline-flex items-center h-10 p-1 rounded-full bg-white/[0.04] border border-white/10 shrink-0"
                >
                  {(['vi', 'en'] as const).map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setLang(code)}
                      aria-pressed={lang === code}
                      className={`px-3 h-full rounded-full text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                        lang === code
                          ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white shadow'
                          : 'bg-transparent text-slate-300 hover:text-white hover:bg-white/[0.06]'
                      }`}
                    >
                      {code === 'vi' ? '🇻🇳 Tiếng Việt' : '🇺🇸 English'}
                    </button>
                  ))}
                </div>
                <ShareButton
                  url={shareUrl}
                  title={activeTournament.name}
                  text={tr(`Theo dõi giải ${activeTournament.name} tại DVA Volleyball Club`, `Follow ${activeTournament.name} on DVA Volleyball Club`)}
                  label={t('header.shareTournament')}
                  className="!rounded-full !h-10 !px-4 !bg-white/[0.05] hover:!bg-white/[0.1] !border !border-white/15 !text-slate-100"
                />
              </div>
            </div>
          </div>

          {/* Sub-view Navigation Pills — smooth horizontal scroll with safe edge padding, never clips first/last tab */}
          <nav
            aria-label="Tournament sections"
            className="pt-3 sm:pt-4 border-t border-white/10 -mx-3.5 sm:-mx-6 overflow-x-auto no-scrollbar scroll-smooth pb-0.5"
          >
            <div className="flex flex-nowrap items-center justify-start lg:justify-center gap-1.5 sm:gap-2 px-4 sm:px-6 w-max min-w-full">
              {visibleNavTabs.map(({ id, label, shortLabel, icon: Icon }) => {
                const isActive = activeSubView === id;
                const to = withLang(
                  id === 'overview'
                    ? `/tournaments/${activeTournament.slug}`
                    : `/tournaments/${activeTournament.slug}/${id}`
                );
                return (
                  <Link
                    key={id}
                    to={to}
                    className={`shrink-0 whitespace-nowrap px-3 py-1.5 sm:min-h-[38px] sm:px-3.5 sm:py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 sm:gap-2 leading-none transition-all ${
                      isActive
                        ? 'bg-gradient-to-r from-[#8B0000] to-[#F97316] text-white shadow'
                        : 'dva-glass-pill text-slate-300 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="sm:hidden">{shortLabel}</span>
                    <span className="hidden sm:inline">{label}</span>
                  </Link>
                );
              })}
            </div>
          </nav>
        </div>

        {/* Active Sub-view Content */}
        {(activeSubView === 'overview' || (activeSubView === 'prizes' && !isPrizesTabEnabled)) && (
          <TournamentOverviewView
            tournament={activeTournament}
            onSelectTeam={setSelectedTeamForDrawer}
            onOpenRegister={() => setRegisterModalOpen(true)}
          />
        )}

        <Suspense fallback={<div className="dva-skeleton h-72 rounded-3xl" />}>
          {activeSubView === 'teams' && (
            <TournamentTeamsRostersView
              tournament={activeTournament}
              onSelectTeam={setSelectedTeamForDrawer}
              onOpenRegister={() => setRegisterModalOpen(true)}
            />
          )}

          {activeSubView === 'bracket' && (
            <TournamentBracketView
              tournament={activeTournament}
              stageParam={stage}
              onSelectTeam={setSelectedTeamForDrawer}
              onOpenRegister={() => setRegisterModalOpen(true)}
            />
          )}

          {activeSubView === 'schedule' && (
            <TournamentScheduleView
              tournament={activeTournament}
              stageParam={stage}
              onSelectTeam={setSelectedTeamForDrawer}
              onOpenRegister={() => setRegisterModalOpen(true)}
            />
          )}

          {activeSubView === 'prizes' && isPrizesTabEnabled && (
            <TournamentPrizesView tournament={activeTournament} />
          )}

          {activeSubView === 'rules' && (
            <TournamentRulesView
              tournament={activeTournament}
              onSelectTeam={setSelectedTeamForDrawer}
              onOpenRegister={() => setRegisterModalOpen(true)}
            />
          )}

          {activeSubView === 'officials' && (
            <TournamentOfficialsView tournament={activeTournament} />
          )}

          {activeSubView === 'checkin' && (
            <TournamentCheckInView tournament={activeTournament} />
          )}

          {activeSubView === 'roster' && (
            <TournamentOfficialRosterView tournament={activeTournament} />
          )}

          {activeSubView === 'join' && (
            <TournamentPlayerJoinView tournamentSlug={activeTournament.slug} />
          )}
        </Suspense>
      </div>

      {/* Team Roster & Match Journey Slide-over Drawer (Lazy-loaded on demand) */}
      {selectedTeamForDrawer && (
        <Suspense fallback={null}>
          <TeamRosterDrawer
            tournament={activeTournament}
            team={selectedTeamForDrawer}
            onClose={() => setSelectedTeamForDrawer(null)}
          />
        </Suspense>
      )}

      {/* Team Captain Unified Registration + VietQR Modal (Lazy-loaded on demand) */}
      {registerModalOpen && (
        <Suspense fallback={null}>
          <CaptainRegisterModal
            isOpen={registerModalOpen}
            tournament={activeTournament}
            onClose={() => setRegisterModalOpen(false)}
            onSuccess={() => loadTournaments(true)}
          />
        </Suspense>
      )}
    </div>
  );
};

export const TournamentsPage: React.FC = () => (
  <TournamentLangProvider>
    <TournamentsPageContent />
  </TournamentLangProvider>
);
