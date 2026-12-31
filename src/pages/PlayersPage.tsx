import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Search,
  User,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Columns3,
  LayoutGrid,
  X,
  RotateCcw,
  Check
} from 'lucide-react';
import {
  Player,
  PlayerGender,
  SkillRank,
  User as UserType,
  playerInSquad,
} from '../types';
import { SKILL_RANK_LIST } from '../shared/skillRanks';
import { playerService } from '../services/api';
import { ConnectionRetryCard, SlowServerPill } from '../components/common/GlassLoading';
import { useSafariResumeRefresh } from '../utils/safariLifecycle';
import { matchAndScorePlayer, normalizeSearchText } from '../utils/vietnameseSearch';
import { Reveal } from '../components/ui/Reveal';
import { PlayerCard } from '../components/players/PlayerCard';
import { buildSmartPageItems } from '../components/common/Pagination';

interface PlayersPageProps {
  currentUser: UserType;
}

export const PlayersPage: React.FC<PlayersPageProps> = ({ currentUser }) => {
  const { levelParam } = useParams<{ levelParam?: string }>();
  const navigate = useNavigate();

  // Resolve level from URL: default is JUNIOR as requested
  const resolvedLevel = useMemo<'JUNIOR' | 'SENIOR' | 'YOUTH'>(() => {
    const p = (levelParam || '').toLowerCase();
    if (p === 'senior') return 'SENIOR';
    if (p === 'youth' || p === 'kid') return 'YOUTH';
    return 'JUNIOR'; // Default level
  }, [levelParam]);

  const [initialCache] = useState(() => playerService.getCachedPlayers());
  const [players, setPlayers] = useState<Player[]>(() =>
    initialCache ? initialCache.data.filter((p) => p.isActive !== false) : []
  );
  const [loading, setLoading] = useState<boolean>(() => !initialCache);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [selectedPosition, setSelectedPosition] = useState<string>('ALL');
  const [selectedGender, setSelectedGender] = useState<'ALL' | PlayerGender>('ALL');
  const [selectedRank, setSelectedRank] = useState<'ALL' | SkillRank | 'UNRANKED'>('ALL');
  const [openDropdown, setOpenDropdown] = useState<'position' | 'gender' | 'rank' | null>(null);
  const filtersRef = useRef<HTMLDivElement | null>(null);
  const [viewMode, setViewMode] = useState<'SINGLE_TAB' | '3_COLUMNS'>('SINGLE_TAB');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 8; // 8 player cards per page for optimal grid layout

  const POSITION_OPTIONS = [
    { id: 'ALL', label: 'All Positions' },
    { id: 'OH', label: 'Outside Hitter (OH)' },
    { id: 'OP', label: 'Opposite Spiker (OP)' },
    { id: 'MB', label: 'Middle Blocker (MB)' },
    { id: 'S', label: 'Setter (S)' },
    { id: 'L', label: 'Libero (L)' },
  ] as const;

  const GENDER_OPTIONS = [
    { id: 'ALL', label: 'All Genders' },
    { id: 'MALE', label: '♂ Male' },
    { id: 'FEMALE', label: '♀ Female' },
  ] as const;

  const hasActiveFilters =
    search.trim().length > 0 ||
    selectedPosition !== 'ALL' ||
    selectedGender !== 'ALL' ||
    selectedRank !== 'ALL';

  const resetAllFilters = () => {
    setSearch('');
    setSelectedPosition('ALL');
    setSelectedGender('ALL');
    setSelectedRank('ALL');
    setOpenDropdown(null);
  };

  useEffect(() => {
    if (!openDropdown) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (filtersRef.current && !filtersRef.current.contains(event.target as Node)) {
        setOpenDropdown(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openDropdown]);

  void currentUser;

  // Load players with SWR cache hydration + background revalidation when stale
  const fetchPlayers = useCallback(async (forceRefresh = false, showSpinner = false) => {
    if (showSpinner) setLoading(true);
    setLoadError(null);
    try {
      const data = await playerService.getPlayers({ forceRefresh });
      const activeOnly = Array.isArray(data) ? data.filter((p) => p.isActive !== false) : [];
      setPlayers(activeOnly);
    } catch (err: any) {
      console.error('[PlayersPage] Error fetching players:', err);
      setLoadError(err?.message || 'Không thể tải danh sách vận động viên.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialCache && !initialCache.isStale) return;
    void fetchPlayers(Boolean(initialCache?.isStale), !initialCache);
  }, [initialCache, fetchPlayers]);

  useSafariResumeRefresh(
    () => void fetchPlayers(true, players.length === 0),
    { isEmpty: (!loading && players.length === 0) || Boolean(loadError) }
  );

  // Reset pagination when level, search, position, gender, or USAV rank changes
  useEffect(() => {
    setCurrentPage(1);
  }, [resolvedLevel, search, selectedPosition, selectedGender, selectedRank]);

  // Filter helper: giữ nguyên thứ tự chuẩn từ Backend/Database
  // (theo từng level: Captain đứng đầu, sau đó đến số áo tăng dần)
  const filterPlayers = (list: Player[]) => {
    const q = normalizeSearchText(search);
    const matched = list.filter((p) => {
      if (p.isActive === false) return false;
      if (selectedPosition !== 'ALL' && p.position !== selectedPosition) return false;
      if (selectedGender !== 'ALL' && p.gender !== selectedGender) return false;
      if (selectedRank === 'UNRANKED' && p.skillRank) return false;
      if (selectedRank !== 'ALL' && selectedRank !== 'UNRANKED' && p.skillRank !== selectedRank) return false;
      if (!q) return true;
      return (
        matchAndScorePlayer(search, p.fullName) > 0 ||
        normalizeSearchText(`${p.jerseyNumber} ${p.position} ${p.skillRank || ''} ${p.bio || ''} ${p.hometownCountry} ${p.country || ''} ${p.countryName || ''} ${p.countryCode || ''}`).includes(q)
      );
    });
    if (q) {
      return matched.sort(
        (a, b) => matchAndScorePlayer(search, b.fullName) - matchAndScorePlayer(search, a.fullName)
      );
    }
    return matched.sort(
      (a, b) =>
        Number(Boolean(b.isCaptain || b.captain)) - Number(Boolean(a.isCaptain || a.captain)) ||
        a.jerseyNumber - b.jerseyNumber
    );
  };

  // Squad lists by membership (multi-squad athletes appear in every assigned squad tab)
  const seniorPlayers = useMemo(() => filterPlayers(players.filter((p) => playerInSquad(p, 'SENIOR'))), [players, search, selectedPosition, selectedGender, selectedRank]);
  const juniorPlayers = useMemo(() => filterPlayers(players.filter((p) => playerInSquad(p, 'JUNIOR'))), [players, search, selectedPosition, selectedGender, selectedRank]);
  const youthPlayers = useMemo(() => filterPlayers(players.filter((p) => playerInSquad(p, 'YOUTH'))), [players, search, selectedPosition, selectedGender, selectedRank]);

  // Active level list for Single Tab
  const activeLevelPlayers = useMemo(() => {
    if (resolvedLevel === 'SENIOR') return seniorPlayers;
    if (resolvedLevel === 'YOUTH') return youthPlayers;
    return juniorPlayers;
  }, [resolvedLevel, seniorPlayers, juniorPlayers, youthPlayers]);

  // Pagination calculation
  const totalPages = Math.max(1, Math.ceil(activeLevelPlayers.length / pageSize));
  const paginatedPlayers = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return activeLevelPlayers.slice(startIndex, startIndex + pageSize);
  }, [activeLevelPlayers, currentPage, pageSize]);

  const handlePageChange = (newPage: number) => {
    setCurrentPage(newPage);
    const targetElement = document.getElementById('players-grid-top');
    if (targetElement) {
      targetElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSelectLevel = (level: 'JUNIOR' | 'SENIOR' | 'YOUTH') => {
    navigate(`/players/${level.toLowerCase()}`);
  };

  const renderSkeletonCard = (idx: string | number) => (
    <div
      key={`skeleton-player-${idx}`}
      className="w-full max-w-md mx-auto h-full dva-skeleton p-4 sm:p-5 rounded-3xl flex flex-col justify-between"
    >
      <div className="flex flex-col">
        {/* Top bar skeleton */}
        <div className="flex items-center justify-between min-h-[26px] mb-2.5">
          <div className="dva-skeleton-bar h-5 w-20 rounded-full" />
          <div className="dva-skeleton-bar h-5 w-12 rounded-full" />
        </div>
        {/* Portrait frame skeleton */}
        <div className="dva-skeleton-bar w-32 h-40 sm:w-36 sm:h-44 mx-auto rounded-2xl" />
        {/* Name + 2 locked pills */}
        <div className="mt-3 flex flex-col items-center gap-2">
          <div className="dva-skeleton-bar h-5 w-36 rounded-lg" />
          <div className="flex items-center justify-center gap-1.5">
            <div className="dva-skeleton-bar h-4 w-24 rounded-full" />
            <div className="dva-skeleton-bar h-4 w-16 rounded-full" />
          </div>
        </div>
        {/* 2x2 metric grid skeleton */}
        <div className="grid grid-cols-2 gap-2 mt-3.5">
          {Array.from({ length: 4 }).map((_, statIdx) => (
            <div key={statIdx} className="dva-skeleton-bar h-[54px] rounded-xl" />
          ))}
        </div>
      </div>
      {/* Bottom origin + 2-line quote slot */}
      <div className="mt-3.5 pt-2.5 border-t border-white/[0.07] space-y-2">
        <div className="dva-skeleton-bar h-3.5 w-40 mx-auto rounded-full" />
        <div className="space-y-1.5 min-h-[2.5rem] flex flex-col items-center justify-center">
          <div className="dva-skeleton-bar h-3 w-11/12 rounded" />
          <div className="dva-skeleton-bar h-3 w-3/4 rounded" />
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-transparent text-white py-6 md:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5 md:space-y-10">
        
        {/* Header */}
        <div className="text-center space-y-2.5 md:space-y-3">
          <span className="text-xs font-bold text-red-500 uppercase tracking-widest bg-red-950/60 border border-red-800 px-3 py-1 rounded-full">
            DVA Official Team Rosters
          </span>
          <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black text-white font-heading">
            Official Athlete Roster & Squad Lineups
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 max-w-2xl mx-auto leading-relaxed">
            Select a competitive division to explore athlete profiles, physical reach statistics, and specialist volleyball positions.
          </p>
        </div>

        {/* Mobile Segmented Tabs (< md) with 60fps Sliding Pill Indicator */}
        {(() => {
          const activeSquadIndex = resolvedLevel === 'JUNIOR' ? 0 : resolvedLevel === 'SENIOR' ? 1 : 2;
          const slidingPillTheme =
            resolvedLevel === 'JUNIOR'
              ? 'bg-cyan-500/15 border-cyan-400/75 shadow-[0_0_14px_rgba(34,211,238,0.28)]'
              : resolvedLevel === 'SENIOR'
                ? 'bg-red-500/15 border-red-500/80 shadow-[0_0_14px_rgba(239,68,68,0.28)]'
                : 'bg-orange-500/15 border-orange-400/75 shadow-[0_0_14px_rgba(249,115,22,0.28)]';
          return (
        <div className="md:hidden space-y-2">
          <div
            role="tablist"
            aria-label="Squad divisions"
            className="relative grid grid-cols-3 bg-[#0b0d12]/80 backdrop-blur-md border border-white/12 rounded-full p-1"
          >
            {/* Single GPU Sliding Active Pill */}
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute top-1 bottom-1 left-1 z-0 w-[calc((100%-0.5rem)/3)] rounded-full border transition-[transform,background-color,border-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none will-change-transform ${slidingPillTheme}`}
              style={{ transform: `translateX(${activeSquadIndex * 100}%)` }}
            />

            <button
              type="button"
              role="tab"
              aria-selected={resolvedLevel === 'JUNIOR'}
              onClick={() => handleSelectLevel('JUNIOR')}
              className={`relative z-10 flex items-center justify-center gap-1.5 py-2 px-2 rounded-full text-xs font-bold transition-colors duration-200 cursor-pointer ${
                resolvedLevel === 'JUNIOR' ? 'text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              <span>Junior</span>
              <span
                className={`px-1.5 py-0.5 rounded-full font-mono text-[10px] font-black leading-none transition-colors duration-200 ${
                  resolvedLevel === 'JUNIOR' ? 'bg-cyan-400 text-black' : 'bg-white/10 text-slate-300'
                }`}
              >
                {loading ? '…' : juniorPlayers.length}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={resolvedLevel === 'SENIOR'}
              onClick={() => handleSelectLevel('SENIOR')}
              className={`relative z-10 flex items-center justify-center gap-1.5 py-2 px-2 rounded-full text-xs font-bold transition-colors duration-200 cursor-pointer ${
                resolvedLevel === 'SENIOR' ? 'text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              <span>Senior</span>
              <span
                className={`px-1.5 py-0.5 rounded-full font-mono text-[10px] font-black leading-none transition-colors duration-200 ${
                  resolvedLevel === 'SENIOR' ? 'bg-red-500 text-white' : 'bg-white/10 text-slate-300'
                }`}
              >
                {loading ? '…' : seniorPlayers.length}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={resolvedLevel === 'YOUTH'}
              onClick={() => handleSelectLevel('YOUTH')}
              className={`relative z-10 flex items-center justify-center gap-1.5 py-2 px-2 rounded-full text-xs font-bold transition-colors duration-200 cursor-pointer ${
                resolvedLevel === 'YOUTH' ? 'text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              <span>Youth</span>
              <span
                className={`px-1.5 py-0.5 rounded-full font-mono text-[10px] font-black leading-none transition-colors duration-200 ${
                  resolvedLevel === 'YOUTH' ? 'bg-orange-400 text-black' : 'bg-white/10 text-slate-300'
                }`}
              >
                {loading ? '…' : youthPlayers.length}
              </span>
            </button>
          </div>

          <p className="text-[11px] text-slate-400 text-center truncate px-1">
            {resolvedLevel === 'JUNIOR'
              ? 'Intermediate athletes mastering passing, arm-swing & 5-1 / 6-2 rotations.'
              : resolvedLevel === 'SENIOR'
                ? 'Veteran players with 3+ years tournament experience & high-IQ play.'
                : 'Youth athletes building motor coordination, agility & sportsmanship.'}
          </p>
        </div>
          );
        })()}

        {/* Desktop 3 BIG LEVEL BUTTONS (md and up) */}
        <div className="hidden md:grid md:grid-cols-3 gap-4 sm:gap-6">
          
          {/* Level 1: Junior (Default) */}
          <button
            type="button"
            onClick={() => handleSelectLevel('JUNIOR')}
            className={`p-5 sm:p-6 rounded-3xl text-left transition-all duration-300 cursor-pointer relative overflow-hidden flex flex-col justify-between border-2 ${
              resolvedLevel === 'JUNIOR'
                ? 'bg-gradient-to-br from-blue-950/80 via-[#131d33] to-[#0E1524] border-cyan-400 shadow-2xl shadow-cyan-950/60 ring-2 ring-cyan-500/30 scale-[1.02]'
                : 'bg-[#0b0d12]/78 backdrop-blur-md border-white/12 hover:bg-[#12161f]/88 hover:border-white/20'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                  resolvedLevel === 'JUNIOR'
                    ? 'bg-cyan-950 text-cyan-300 border-cyan-700'
                    : 'bg-[#12161f]/85 text-zinc-200 border-white/10'
                }`}>
                  Intermediate Tier
                </span>
                <h3 className="font-heading font-black text-xl sm:text-2xl text-white mt-2">
                  Junior Squad
                </h3>
              </div>
              <span className={`px-2.5 py-1 rounded-xl font-mono font-bold text-xs border ${
                resolvedLevel === 'JUNIOR' ? 'bg-cyan-500 text-black border-cyan-400' : 'bg-[#12161f]/85 text-zinc-200 border-white/10'
              }`}>
                {loading ? '...' : `${juniorPlayers.length} Athletes`}
              </span>
            </div>

            <p className="text-xs text-slate-300 mt-3 leading-relaxed">
              Intermediate athletes mastering passing platform, arm-swing biomechanics, and tactical 5-1 / 6-2 rotation formations.
            </p>

            <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] font-bold">
              <span className={resolvedLevel === 'JUNIOR' ? 'text-cyan-400' : 'text-slate-400'}>
                {resolvedLevel === 'JUNIOR' ? '● Currently Active Squad' : 'Click to View Junior Squad'}
              </span>
              <span className="text-slate-500 font-mono text-[10px]">/players/junior</span>
            </div>
          </button>

          {/* Level 2: Senior */}
          <button
            type="button"
            onClick={() => handleSelectLevel('SENIOR')}
            className={`p-5 sm:p-6 rounded-3xl text-left transition-all duration-300 cursor-pointer relative overflow-hidden flex flex-col justify-between border-2 ${
              resolvedLevel === 'SENIOR'
                ? 'bg-gradient-to-br from-red-950/80 via-[#26151b] to-[#0E1524] border-red-500 shadow-2xl shadow-red-950/60 ring-2 ring-red-500/30 scale-[1.02]'
                : 'bg-[#0b0d12]/78 backdrop-blur-md border-white/12 hover:bg-[#12161f]/88 hover:border-white/20'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                  resolvedLevel === 'SENIOR'
                    ? 'bg-red-950 text-red-300 border-red-700'
                    : 'bg-[#12161f]/85 text-zinc-200 border-white/10'
                }`}>
                  Championship Core
                </span>
                <h3 className="font-heading font-black text-xl sm:text-2xl text-white mt-2">
                  Senior Squad
                </h3>
              </div>
              <span className={`px-2.5 py-1 rounded-xl font-mono font-bold text-xs border ${
                resolvedLevel === 'SENIOR' ? 'bg-red-500 text-white border-red-400' : 'bg-[#12161f]/85 text-zinc-200 border-white/10'
              }`}>
                {loading ? '...' : `${seniorPlayers.length} Athletes`}
              </span>
            </div>

            <p className="text-xs text-slate-300 mt-3 leading-relaxed">
              Veteran players with <strong>over 3 years of competitive tournament experience</strong>, explosive jump reach, and high-IQ play.
            </p>

            <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] font-bold">
              <span className={resolvedLevel === 'SENIOR' ? 'text-red-400' : 'text-slate-400'}>
                {resolvedLevel === 'SENIOR' ? '● Currently Active Squad' : 'Click to View Senior Squad'}
              </span>
              <span className="text-slate-500 font-mono text-[10px]">/players/senior</span>
            </div>
          </button>

          {/* Level 3: Youth */}
          <button
            type="button"
            onClick={() => handleSelectLevel('YOUTH')}
            className={`p-5 sm:p-6 rounded-3xl text-left transition-all duration-300 cursor-pointer relative overflow-hidden flex flex-col justify-between border-2 ${
              resolvedLevel === 'YOUTH'
                ? 'bg-gradient-to-br from-emerald-950/80 via-[#13241e] to-[#0E1524] border-emerald-400 shadow-2xl shadow-emerald-950/60 ring-2 ring-emerald-500/30 scale-[1.02]'
                : 'bg-[#0b0d12]/78 backdrop-blur-md border-white/12 hover:bg-[#12161f]/88 hover:border-white/20'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                  resolvedLevel === 'YOUTH'
                    ? 'bg-emerald-950 text-emerald-300 border-emerald-700'
                    : 'bg-[#12161f]/85 text-zinc-200 border-white/10'
                }`}>
                  Youth
                </span>
                <h3 className="font-heading font-black text-xl sm:text-2xl text-white mt-2">
                  Youth
                </h3>
              </div>
              <span className={`px-2.5 py-1 rounded-xl font-mono font-bold text-xs border ${
                resolvedLevel === 'YOUTH' ? 'bg-emerald-400 text-black border-emerald-300' : 'bg-[#12161f]/85 text-zinc-200 border-white/10'
              }`}>
                {loading ? '...' : `${youthPlayers.length} Athletes`}
              </span>
            </div>

            <p className="text-xs text-slate-300 mt-3 leading-relaxed">
              Youth players developing motor coordination, receiving posture, agility movement, and genuine sportsmanship.
            </p>

            <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] font-bold">
              <span className={resolvedLevel === 'YOUTH' ? 'text-emerald-400' : 'text-slate-400'}>
                {resolvedLevel === 'YOUTH' ? '● Currently Active Squad' : 'Click to View Youth'}
              </span>
              <span className="text-slate-500 font-mono text-[10px]">/players/youth</span>
            </div>
          </button>

        </div>

        {/* SEARCH BAR & GLASS DROPDOWN FILTERS */}
        <div className="relative z-30 bg-[#0b0d12]/78 backdrop-blur-md md:backdrop-blur-xl border border-white/12 shadow-[0_16px_44px_rgba(0,0,0,0.45)] p-4 sm:p-5 rounded-3xl space-y-3.5">
          {/* Row 1: Glass Search Input & View Mode Toggle */}
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            {/* Live Search Bar */}
            <div className="relative w-full md:flex-1 md:max-w-md">
              <Search className="w-4 h-4 text-slate-400 pointer-events-none absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search athlete name, jersey #, position, hometown..."
                className="dva-glass-input bg-[#12161f]/88 border-white/10 hover:bg-[#171c28] focus:bg-[#171c28] w-full h-[46px] pl-11 pr-9 text-[16px] sm:text-xs"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* View Mode Toggle */}
            <div className="w-full md:w-auto grid grid-cols-2 md:flex items-center gap-1 p-1 bg-[#12161f]/88 rounded-2xl border border-white/10 text-xs shrink-0">
              <button
                type="button"
                onClick={() => setViewMode('SINGLE_TAB')}
                className={`px-3 py-2 rounded-xl font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  viewMode === 'SINGLE_TAB'
                    ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
                <span>Single Squad Grid</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('3_COLUMNS')}
                className={`px-3 py-2 rounded-xl font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  viewMode === '3_COLUMNS'
                    ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Columns3 className="w-3.5 h-3.5 shrink-0" />
                <span>3-Column Overview</span>
              </button>
            </div>
          </div>

          {/* Row 2: Compact Thematic Glass Popover Dropdowns + Reset + USAV Guide */}
          <div ref={filtersRef} className="relative flex flex-wrap items-center gap-2.5 pt-3.5 border-t border-white/10">
            {/* 1. Position Dropdown */}
            <div className="sm:relative">
              <button
                type="button"
                aria-expanded={openDropdown === 'position'}
                aria-haspopup="listbox"
                onClick={() => setOpenDropdown((prev) => (prev === 'position' ? null : 'position'))}
                className={`inline-flex items-center gap-2 px-3.5 h-[38px] rounded-full text-xs font-bold border transition-all cursor-pointer whitespace-nowrap ${
                  selectedPosition !== 'ALL' || openDropdown === 'position'
                    ? 'bg-orange-500/15 border-orange-500/50 text-orange-200 shadow-[0_0_20px_rgba(249,115,22,0.18)]'
                    : 'bg-[#12161f]/88 border-white/10 text-zinc-200 hover:text-white hover:bg-[#171c28] hover:border-white/20'
                }`}
              >
                <span>
                  {selectedPosition === 'ALL'
                    ? 'Position'
                    : POSITION_OPTIONS.find((item) => item.id === selectedPosition)?.label || selectedPosition}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    openDropdown === 'position' ? 'rotate-180 text-orange-400' : 'text-slate-400'
                  }`}
                />
              </button>

              {openDropdown === 'position' && (
                <div
                  role="listbox"
                  aria-label="Filter by position"
                  className="absolute left-0 right-0 sm:right-auto top-[calc(100%+8px)] rounded-2xl bg-[#0E1118]/95 border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.85)] p-1.5 z-50 sm:min-w-[220px]"
                >
                  {POSITION_OPTIONS.map((item) => {
                    const isSelected = selectedPosition === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          setSelectedPosition(item.id);
                          setOpenDropdown(null);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-xs font-semibold transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-orange-500/20 text-orange-200'
                            : 'text-slate-300 hover:bg-white/[0.07] hover:text-white'
                        }`}
                      >
                        <span>{item.label}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-orange-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 2. Gender Dropdown */}
            <div className="sm:relative">
              <button
                type="button"
                aria-expanded={openDropdown === 'gender'}
                aria-haspopup="listbox"
                onClick={() => setOpenDropdown((prev) => (prev === 'gender' ? null : 'gender'))}
                className={`inline-flex items-center gap-2 px-3.5 h-[38px] rounded-full text-xs font-bold border transition-all cursor-pointer whitespace-nowrap ${
                  selectedGender !== 'ALL' || openDropdown === 'gender'
                    ? 'bg-orange-500/15 border-orange-500/50 text-orange-200 shadow-[0_0_20px_rgba(249,115,22,0.18)]'
                    : 'bg-[#12161f]/88 border-white/10 text-zinc-200 hover:text-white hover:bg-[#171c28] hover:border-white/20'
                }`}
              >
                <span>
                  {selectedGender === 'ALL'
                    ? 'Gender'
                    : selectedGender === 'MALE'
                    ? '♂ Male'
                    : '♀ Female'}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    openDropdown === 'gender' ? 'rotate-180 text-orange-400' : 'text-slate-400'
                  }`}
                />
              </button>

              {openDropdown === 'gender' && (
                <div
                  role="listbox"
                  aria-label="Filter by gender"
                  className="absolute left-0 right-0 sm:right-auto top-[calc(100%+8px)] rounded-2xl bg-[#0E1118]/95 border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.85)] p-1.5 z-50 sm:min-w-[210px]"
                >
                  {GENDER_OPTIONS.map((item) => {
                    const isSelected = selectedGender === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          setSelectedGender(item.id);
                          setOpenDropdown(null);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-xs font-semibold transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-orange-500/20 text-orange-200'
                            : 'text-slate-300 hover:bg-white/[0.07] hover:text-white'
                        }`}
                      >
                        <span
                          className={
                            item.id === 'MALE'
                              ? 'text-sky-300'
                              : item.id === 'FEMALE'
                              ? 'text-pink-300'
                              : ''
                          }
                        >
                          {item.label}
                        </span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-orange-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 3. USAV Rank Dropdown */}
            <div className="sm:relative">
              <button
                type="button"
                aria-expanded={openDropdown === 'rank'}
                aria-haspopup="listbox"
                onClick={() => setOpenDropdown((prev) => (prev === 'rank' ? null : 'rank'))}
                className={`inline-flex items-center gap-2 px-3.5 h-[38px] rounded-full text-xs font-bold border transition-all cursor-pointer whitespace-nowrap ${
                  selectedRank !== 'ALL' || openDropdown === 'rank'
                    ? 'bg-orange-500/15 border-orange-500/50 text-orange-200 shadow-[0_0_20px_rgba(249,115,22,0.18)]'
                    : 'bg-[#12161f]/88 border-white/10 text-zinc-200 hover:text-white hover:bg-[#171c28] hover:border-white/20'
                }`}
              >
                <span>
                  {selectedRank === 'ALL'
                    ? 'USAV Rank'
                    : selectedRank === 'UNRANKED'
                    ? 'Rank: Unranked'
                    : `Rank: ${selectedRank}`}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    openDropdown === 'rank' ? 'rotate-180 text-orange-400' : 'text-slate-400'
                  }`}
                />
              </button>

              {openDropdown === 'rank' && (
                <div
                  role="listbox"
                  aria-label="Filter by USAV rank"
                  className="absolute left-0 right-0 sm:right-auto top-[calc(100%+8px)] rounded-2xl bg-[#0E1118]/95 border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.85)] p-1.5 z-50 sm:min-w-[240px]"
                >
                  <button
                    type="button"
                    role="option"
                    aria-selected={selectedRank === 'ALL'}
                    onClick={() => {
                      setSelectedRank('ALL');
                      setOpenDropdown(null);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-xs font-semibold transition-colors cursor-pointer ${
                      selectedRank === 'ALL'
                        ? 'bg-orange-500/20 text-orange-200'
                        : 'text-slate-300 hover:bg-white/[0.07] hover:text-white'
                    }`}
                  >
                    <span>All Ranks</span>
                    {selectedRank === 'ALL' && <Check className="w-3.5 h-3.5 text-orange-400 shrink-0" />}
                  </button>

                  {SKILL_RANK_LIST.map((tier) => {
                    const isSelected = selectedRank === tier.code;
                    return (
                      <button
                        key={tier.code}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          setSelectedRank(tier.code);
                          setOpenDropdown(null);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-xs transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-orange-500/20 text-orange-200'
                            : 'text-slate-300 hover:bg-white/[0.07] hover:text-white'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border shrink-0 ${tier.badgeClass}`}>
                            {tier.code}
                          </span>
                          <span className="truncate text-[11px] text-slate-300 font-medium">{tier.labelEn}</span>
                        </span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-orange-400 shrink-0" />}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    role="option"
                    aria-selected={selectedRank === 'UNRANKED'}
                    onClick={() => {
                      setSelectedRank('UNRANKED');
                      setOpenDropdown(null);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-xs font-semibold transition-colors cursor-pointer ${
                      selectedRank === 'UNRANKED'
                        ? 'bg-orange-500/20 text-orange-200'
                        : 'text-slate-400 hover:bg-white/[0.07] hover:text-white'
                    }`}
                  >
                    <span>Unranked</span>
                    {selectedRank === 'UNRANKED' && <Check className="w-3.5 h-3.5 text-orange-400 shrink-0" />}
                  </button>
                </div>
              )}
            </div>

            {/* 4. Reset Button (Shown when any filter or search is active) */}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1.5 px-3.5 h-[38px] rounded-full text-xs font-bold bg-red-500/15 border border-red-500/35 text-red-300 hover:bg-red-500/25 hover:text-white transition-all cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}

            {/* 5. USAV Guide Link */}
            <Link
              to="/information/skill-levels"
              className="ml-auto text-[11px] font-bold text-blue-300 hover:text-orange-400 transition-colors whitespace-nowrap"
            >
              USAV Guide ↗
            </Link>
          </div>
        </div>

        {/* PRIMARY VIEW: SINGLE LEVEL ROSTER GRID (Default, spacious and uncrowded) */}
        {viewMode === 'SINGLE_TAB' ? (
          <div>
            <div id="players-grid-top" className="scroll-mt-24" />

            {/* Loading Skeleton */}
            {loading ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 items-stretch">
                  {Array.from({ length: 8 }).map((_, i) => renderSkeletonCard(i))}
                </div>
                <SlowServerPill active />
              </div>
            ) : loadError && players.length === 0 ? (
              <ConnectionRetryCard
                message={loadError}
                retrying={loading}
                onRetry={() => void fetchPlayers(true, true)}
              />
            ) : paginatedPlayers.length === 0 ? (
              <div className="p-16 rounded-3xl dva-glass-panel border-dashed text-center space-y-3 dva-content-reveal">
                <User className="w-10 h-10 text-slate-500 mx-auto" />
                <h4 className="font-heading font-bold text-white text-base">No Athletes Found</h4>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  No athletes in the {resolvedLevel} tier match your current filters.
                </p>
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="px-4 py-2 dva-glass-pill hover:bg-white/10 text-white text-xs font-bold cursor-pointer transition-colors"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 items-stretch">
                {paginatedPlayers.map((p, idx) => (
                  <Reveal key={p.id} delay={(idx % 4) * 70} className="h-full"><PlayerCard player={p} /></Reveal>
                ))}
              </div>
            )}

            {/* SMART PAGINATION CONTROLS */}
            {totalPages > 1 && (
              <nav aria-label="Players pagination" className="flex justify-center items-center gap-1 sm:gap-2 mt-8 mb-4">
                <button
                  type="button"
                  disabled={currentPage === 1}
                  onClick={() => handlePageChange(currentPage - 1)}
                  className="min-w-[40px] h-10 px-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-slate-300 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                {buildSmartPageItems(currentPage, totalPages).map((item, idx) =>
                  item === 'ellipsis' ? (
                    <span
                      key={`ellipsis-${idx}`}
                      className="w-4 sm:w-7 h-10 flex items-center justify-center text-xs font-bold text-slate-500 select-none shrink-0"
                    >
                      …
                    </span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      onClick={() => handlePageChange(item)}
                      aria-current={currentPage === item ? 'page' : undefined}
                      className={`min-w-[40px] h-10 px-2.5 rounded-xl text-xs font-bold tabular-nums transition-all cursor-pointer flex items-center justify-center shrink-0 border ${
                        currentPage === item
                          ? 'bg-gradient-to-r from-[#EA580C] to-[#DC2626] text-white shadow-lg shadow-orange-600/25 border-transparent font-extrabold'
                          : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/10 text-slate-300 hover:text-white'
                      }`}
                    >
                      {item}
                    </button>
                  )
                )}

                <button
                  type="button"
                  disabled={currentPage === totalPages}
                  onClick={() => handlePageChange(currentPage + 1)}
                  className="min-w-[40px] h-10 px-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-slate-300 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                  aria-label="Next page"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </nav>
            )}

          </div>
        ) : (
          /* OPTIONAL 3 COLUMNS COMPARISON VIEW */
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* COLUMN 1: JUNIOR */}
            <div className="bg-[#0E1524] rounded-3xl border border-cyan-950/70 p-5 space-y-4">
              <div className="bg-[#131822] p-4 rounded-2xl border border-cyan-900/50 flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-cyan-400" />
                    <h2 className="font-heading font-black text-lg text-white">Junior Squad</h2>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-950 text-cyan-300 border border-cyan-800">
                      {juniorPlayers.length}
                    </span>
                  </div>
                  <p className="text-[11px] text-cyan-300/80 mt-1">
                    Intermediate skill development · 5-1 / 6-2 formations
                  </p>
                </div>
              </div>

              {loading ? (
                <div className="space-y-4">
                  {Array.from({ length: 3 }).map((_, i) => renderSkeletonCard(`col1-${i}`))}
                </div>
              ) : juniorPlayers.length === 0 ? (
                <div className="text-center py-10 text-slate-500 text-xs bg-[#131822]/60 rounded-2xl border border-dashed border-slate-800">
                  No junior athletes found
                </div>
              ) : (
                <div className="space-y-4">
                  {juniorPlayers.map((p) => <PlayerCard key={p.id} player={p} />)}
                </div>
              )}
            </div>

            {/* COLUMN 2: SENIOR */}
            <div className="bg-[#0E1524] rounded-3xl border border-red-950/70 p-5 space-y-4">
              <div className="bg-[#131822] p-4 rounded-2xl border border-red-900/50 flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                    <h2 className="font-heading font-black text-lg text-white">Senior Squad</h2>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-950 text-red-300 border border-red-800">
                      {loading ? '...' : seniorPlayers.length}
                    </span>
                  </div>
                  <p className="text-[11px] text-red-300/80 mt-1">
                    Seasoned players with &gt; 3 years competitive experience
                  </p>
                </div>
              </div>

              {loading ? (
                <div className="space-y-4">
                  {Array.from({ length: 3 }).map((_, i) => renderSkeletonCard(`col2-${i}`))}
                </div>
              ) : seniorPlayers.length === 0 ? (
                <div className="text-center py-10 text-slate-500 text-xs bg-[#131822]/60 rounded-2xl border border-dashed border-slate-800">
                  No senior athletes found
                </div>
              ) : (
                <div className="space-y-4">
                  {seniorPlayers.map((p) => <PlayerCard key={p.id} player={p} />)}
                </div>
              )}
            </div>

            {/* COLUMN 3: YOUTH */}
            <div className="bg-[#0E1524] rounded-3xl border border-emerald-950/70 p-5 space-y-4">
              <div className="bg-[#131822] p-4 rounded-2xl border border-emerald-900/50 flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                    <h2 className="font-heading font-black text-lg text-white">Youth</h2>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-950 text-emerald-300 border border-emerald-800">
                      {loading ? '...' : youthPlayers.length}
                    </span>
                  </div>
                  <p className="text-[11px] text-emerald-300/80 mt-1">
                    Youth athletic fundamentals & skill development
                  </p>
                </div>
              </div>

              {loading ? (
                <div className="space-y-4">
                  {Array.from({ length: 3 }).map((_, i) => renderSkeletonCard(`col3-${i}`))}
                </div>
              ) : youthPlayers.length === 0 ? (
                <div className="text-center py-10 text-slate-500 text-xs bg-[#131822]/60 rounded-2xl border border-dashed border-slate-800">
                  No youth athletes found
                </div>
              ) : (
                <div className="space-y-4">
                  {youthPlayers.map((p) => <PlayerCard key={p.id} player={p} />)}
                </div>
              )}
            </div>

          </div>
        )}

      </div>
    </div>
  );
};
