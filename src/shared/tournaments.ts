import type {
  DreamTeamSlotKey,
  PositionQuotaCount,
  PositionQuotas,
  SkillRank,
  Tournament,
  TournamentCheckInStatus,
  TournamentDreamTeamSelection,
  TournamentFeeSplitSummary,
  TournamentIndividualAward,
  TournamentMatch,
  TournamentMatchStage,
  TournamentPrizeMode,
  TournamentPrizeTier,
  TournamentSetFormat,
  TournamentSetScore,
  TournamentStandingRow,
  TournamentTeam,
  VolleyballPosition,
} from '../types';
import { SKILL_RANK_LIST } from './skillRanks';
import { TRYOUT_COURT_GATE_IMAGE, TRYOUT_COURT_GUIDE_IMAGE, TRYOUT_COURT_MAPS_URL } from './tryoutEmail';

export interface DreamTeamSlotMeta {
  slotKey: DreamTeamSlotKey;
  awardCode: TournamentIndividualAward;
  label: string;
  shortLabel: string;
  suggestedPosition: VolleyballPosition | 'ALL';
  pairedSlot?: DreamTeamSlotKey;
  isMvp?: boolean;
}

export const DREAM_TEAM_SLOTS: readonly DreamTeamSlotMeta[] = [
  {
    slotKey: 'MVP',
    awardCode: 'MVP',
    label: 'Most Valuable Player (MVP)',
    shortLabel: 'MVP',
    suggestedPosition: 'ALL',
    isMvp: true,
  },
  {
    slotKey: 'BEST_OH_1',
    awardCode: 'BEST_OUTSIDE_HITTER',
    label: 'Best Outside Hitter #1',
    shortLabel: 'Best OH #1',
    suggestedPosition: 'OH',
    pairedSlot: 'BEST_OH_2',
  },
  {
    slotKey: 'BEST_OH_2',
    awardCode: 'BEST_OUTSIDE_HITTER',
    label: 'Best Outside Hitter #2',
    shortLabel: 'Best OH #2',
    suggestedPosition: 'OH',
    pairedSlot: 'BEST_OH_1',
  },
  {
    slotKey: 'BEST_MB_1',
    awardCode: 'BEST_MIDDLE_BLOCKER',
    label: 'Best Middle Blocker #1',
    shortLabel: 'Best MB #1',
    suggestedPosition: 'MB',
    pairedSlot: 'BEST_MB_2',
  },
  {
    slotKey: 'BEST_MB_2',
    awardCode: 'BEST_MIDDLE_BLOCKER',
    label: 'Best Middle Blocker #2',
    shortLabel: 'Best MB #2',
    suggestedPosition: 'MB',
    pairedSlot: 'BEST_MB_1',
  },
  {
    slotKey: 'BEST_OP',
    awardCode: 'BEST_OPPOSITE',
    label: 'Best Opposite Spiker',
    shortLabel: 'Best Opposite',
    suggestedPosition: 'OP',
  },
  {
    slotKey: 'BEST_SETTER',
    awardCode: 'BEST_SETTER',
    label: 'Best Setter',
    shortLabel: 'Best Setter',
    suggestedPosition: 'S',
  },
  {
    slotKey: 'BEST_LIBERO',
    awardCode: 'BEST_LIBERO',
    label: 'Best Libero',
    shortLabel: 'Best Libero',
    suggestedPosition: 'L',
  },
] as const;

export const DREAM_TEAM_AWARD_CODES = new Set<string>(
  DREAM_TEAM_SLOTS.map((s) => s.awardCode)
);

/** Derive initial 8-slot Dream Team selection from podiumOverride.dreamTeam, falling back to player.awards. */
export function resolveDreamTeamSelection(
  dreamTeam?: TournamentDreamTeamSelection | null,
  players: Array<{ id: string; awards: string[] }> = []
): TournamentDreamTeamSelection {
  const base: TournamentDreamTeamSelection = {
    MVP: dreamTeam?.MVP ?? null,
    BEST_OH_1: dreamTeam?.BEST_OH_1 ?? null,
    BEST_OH_2: dreamTeam?.BEST_OH_2 ?? null,
    BEST_MB_1: dreamTeam?.BEST_MB_1 ?? null,
    BEST_MB_2: dreamTeam?.BEST_MB_2 ?? null,
    BEST_OP: dreamTeam?.BEST_OP ?? null,
    BEST_SETTER: dreamTeam?.BEST_SETTER ?? null,
    BEST_LIBERO: dreamTeam?.BEST_LIBERO ?? null,
  };

  if (Object.values(base).some(Boolean)) {
    return base;
  }

  const pickByAward = (code: string, excludeId?: string | null): string | null =>
    players.find((p) => p.id !== excludeId && Array.isArray(p.awards) && p.awards.includes(code))?.id ?? null;

  base.MVP = pickByAward('MVP');
  base.BEST_OH_1 = pickByAward('BEST_OUTSIDE_HITTER');
  base.BEST_OH_2 = pickByAward('BEST_OUTSIDE_HITTER', base.BEST_OH_1);
  base.BEST_MB_1 = pickByAward('BEST_MIDDLE_BLOCKER');
  base.BEST_MB_2 = pickByAward('BEST_MIDDLE_BLOCKER', base.BEST_MB_1);
  base.BEST_OP = pickByAward('BEST_OPPOSITE');
  base.BEST_SETTER = pickByAward('BEST_SETTER');
  base.BEST_LIBERO = pickByAward('BEST_LIBERO');
  return base;
}

/**
 * Determine whether a tournament's prize configuration uses Cash + Trophies or Honors Only.
 * Defaults to HONOR_ONLY when empty or when all cash amounts are 0 without explicit cash opt-in.
 */
export function resolveTournamentPrizeMode(
  prizeConfig?: TournamentPrizeTier[] | null
): TournamentPrizeMode {
  if (!Array.isArray(prizeConfig) || prizeConfig.length === 0) {
    return 'HONOR_ONLY';
  }
  if (prizeConfig.some((p) => (Number(p?.cashAmount) || 0) > 0)) {
    return 'CASH_AND_TROPHIES';
  }
  if (prizeConfig.some((p) => p?.prizeMode === 'CASH_AND_TROPHIES')) {
    return 'CASH_AND_TROPHIES';
  }
  return 'HONOR_ONLY';
}

/** Sum cash payouts across prize tiers (strictly display-only; never included in club revenue). */
export function computeTotalCashPrize(prizeConfig?: TournamentPrizeTier[] | null): number {
  if (!Array.isArray(prizeConfig)) return 0;
  return prizeConfig.reduce((sum, p) => {
    if (p?.prizeMode === 'HONOR_ONLY') return sum;
    return sum + Math.max(0, Number(p?.cashAmount) || 0);
  }, 0);
}

/** Convert tournament title into clean URL slug. */
export function slugifyTournamentName(name: string): string {
  return (
    (name || '')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80) || 'tournament'
  );
}

/** Local YYYY-MM-DD date helper avoiding UTC off-by-one shifts. */
export function getTodayLocalYmd(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Convert YYYY-MM-DD to DD/MM/YYYY cleanly without UTC timezone shifts. */
export function formatYmdToDdMmYyyy(dateStr?: string | null): string {
  if (!dateStr) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  return dateStr.trim();
}

/**
 * Format Tournament Date & Time Range:
 * - Single-day (`startDate === endDate` or omitted): `DD/MM/YYYY · 07:30 – 19:00` (or `DD/MM/YYYY · 07:30`)
 * - Multi-day (`startDate !== endDate`): `DD/MM/YYYY (07:30) – DD/MM/YYYY (19:00)`
 */
export function formatTournamentScheduleDisplay(params: {
  startDate: string;
  endDate?: string | null;
  startTime?: string | null;
  endTime?: string | null;
}): string {
  const start = formatYmdToDdMmYyyy(params.startDate);
  const cleanEnd = params.endDate?.trim() || '';
  const isSingleDay = !cleanEnd || cleanEnd === params.startDate.trim();
  const sTime = params.startTime?.trim() || '';
  const eTime = params.endTime?.trim() || '';

  if (isSingleDay) {
    if (sTime && eTime) return `${start} · ${sTime} – ${eTime}`;
    if (sTime) return `${start} · ${sTime}`;
    if (eTime) return `${start} · – ${eTime}`;
    return start;
  }

  const end = formatYmdToDdMmYyyy(cleanEnd);
  const left = sTime ? `${start} (${sTime})` : start;
  const right = eTime ? `${end} (${eTime})` : end;
  return `${left} – ${right}`;
}

/**
 * Smart Default Tournament Resolver:
 * 1. ONGOING (earliest startDate first; HOSTED prioritized on tie)
 * 2. Nearest UPCOMING (startDate >= todayLocal ASC, fallback latest UPCOMING)
 * 3. Most recent COMPLETED (startDate DESC)
 */
export function resolveDefaultTournament<T extends Pick<Tournament, 'status' | 'isActive' | 'startDate' | 'mode'>>(
  list: T[]
): T | null {
  const visible = list.filter((t) => t.isActive !== false && t.status !== 'CANCELLED');
  if (visible.length === 0) return null;

  const ongoing = visible
    .filter((t) => t.status === 'ONGOING')
    .sort((a, b) => {
      if (a.mode !== b.mode) return a.mode === 'HOSTED' ? -1 : 1;
      return a.startDate.localeCompare(b.startDate);
    });
  if (ongoing.length > 0) return ongoing[0];

  const today = getTodayLocalYmd();
  const upcomingFuture = visible
    .filter((t) => t.status === 'UPCOMING' && t.startDate >= today)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  if (upcomingFuture.length > 0) return upcomingFuture[0];

  const upcomingAny = visible
    .filter((t) => t.status === 'UPCOMING')
    .sort((a, b) => b.startDate.localeCompare(a.startDate));
  if (upcomingAny.length > 0) return upcomingAny[0];

  const completed = visible
    .filter((t) => t.status === 'COMPLETED')
    .sort((a, b) => b.startDate.localeCompare(a.startDate));
  if (completed.length > 0) return completed[0];

  return visible[0];
}

export const PRESET_TOURNAMENT_SET_FORMATS = ['BO3', 'BO2', 'BO1_25', 'BO1_31'] as const;

export function isPresetTournamentSetFormat(
  fmt?: string | null
): fmt is (typeof PRESET_TOURNAMENT_SET_FORMATS)[number] {
  const upper = String(fmt || '').trim().toUpperCase();
  return (PRESET_TOURNAMENT_SET_FORMATS as readonly string[]).includes(upper);
}

export function isSingleSetFormat(setFormat?: TournamentSetFormat | string | null): boolean {
  const upper = String(setFormat || '').trim().toUpperCase();
  return upper === 'BO1_25' || upper === 'BO1_31' || /^(?:BO1\b|1\s*SET\b)/.test(upper);
}

export function formatTournamentSetFormatLabel(
  fmt?: TournamentSetFormat | string | null,
  lang: 'vi' | 'en' = 'vi'
): string {
  const raw = String(fmt || 'BO3').trim();
  const upper = raw.toUpperCase();
  if (upper === 'BO1_31') return lang === 'vi' ? '1 Set (31 điểm, cách 2)' : '1 Set (31 pts, win by 2)';
  if (upper === 'BO1_25') return lang === 'vi' ? '1 Set (25 điểm, cách 2)' : '1 Set (25 pts, win by 2)';
  if (upper === 'BO2') return lang === 'vi' ? 'BO2 (2 Set, cách 2)' : 'BO2 (2 Sets, win by 2)';
  if (upper === 'BO3') return lang === 'vi' ? 'BO3 (cách 2 điểm)' : 'BO3 (win by 2)';
  return raw || 'BO3';
}

/** Target points to win a volleyball set: 31 pts for BO1_31, 15 pts for BO3 deciding Set 3+, custom 1-set target if specified, 25 pts otherwise. */
export function getSetTargetPoints(
  setNumber: number,
  setFormat: TournamentSetFormat | string
): number {
  const format = String(setFormat || 'BO3').trim().toUpperCase();
  if (format === 'BO1_31') return 31;
  if (format === 'BO1_25') return 25;
  if (format === 'BO3' && setNumber >= 3) return 15;
  const customSingleMatch = /^(?:BO1\b|1\s*SET\b)\D*(\d{2})/.exec(format);
  if (customSingleMatch) {
    const parsed = Number(customSingleMatch[1]);
    if (parsed >= 11 && parsed <= 50) return parsed;
  }
  return 25;
}

/**
 * Standard volleyball win-by-2 check (no upper point ceiling):
 * A team wins the set once `Math.max(homePts, awayPts) >= targetPoints` AND `Math.abs(homePts - awayPts) >= 2`.
 */
export function isVolleyballSetWon(
  homePts: number,
  awayPts: number,
  targetPoints: number = 25
): boolean {
  const h = Math.max(0, Number(homePts) || 0);
  const a = Math.max(0, Number(awayPts) || 0);
  return Math.max(h, a) >= targetPoints && Math.abs(h - a) >= 2;
}

/** Normalize raw JSON setScores array into typed TournamentSetScore[]. */
export function normalizeSetScores(raw: unknown): TournamentSetScore[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item, idx) => {
      if (!item || typeof item !== 'object') return null;
      const obj = item as Record<string, unknown>;
      const setNum = Math.max(1, Math.min(5, Math.round(Number(obj.set) || idx + 1)));
      const home = Math.max(0, Math.min(999, Math.round(Number(obj.home) || 0)));
      const away = Math.max(0, Math.min(999, Math.round(Number(obj.away) || 0)));
      const isCompleted = Boolean(obj.isCompleted);
      return { set: setNum, home, away, isCompleted };
    })
    .filter((s): s is TournamentSetScore => s !== null)
    .sort((a, b) => a.set - b.set);
}

/**
 * Compute match sets won, total points, and winnerTeamId from setScores.
 * Only sets marked `isCompleted === true` (or Set 1 of a COMPLETED BO1_25 match)
 * that satisfy the win-by-2 target (25 pts, or 15 pts for BO3 Set 3) count toward sets won.
 */
export function computeSetTotals(
  rawScores: unknown,
  setFormat: TournamentSetFormat | string,
  homeTeamId?: string | null,
  awayTeamId?: string | null,
  matchStatus?: string
): {
  setScores: TournamentSetScore[];
  homeSetsWon: number;
  awaySetsWon: number;
  homePointsTotal: number;
  awayPointsTotal: number;
  winnerSide: 'HOME' | 'AWAY' | null;
  winnerTeamId: string | null;
} {
  const format = String(setFormat || 'BO3').toUpperCase();
  const isSingleSet = isSingleSetFormat(format);
  const normalized = normalizeSetScores(rawScores);
  const setScores = (isSingleSet ? normalized.slice(0, 1) : normalized).map((s) => {
    if (
      isSingleSet &&
      matchStatus === 'COMPLETED' &&
      isVolleyballSetWon(s.home, s.away, getSetTargetPoints(s.set, format))
    ) {
      return { ...s, isCompleted: true };
    }
    return s;
  });

  let homeSetsWon = 0;
  let awaySetsWon = 0;
  let homePointsTotal = 0;
  let awayPointsTotal = 0;

  for (const s of setScores) {
    homePointsTotal += s.home;
    awayPointsTotal += s.away;
    const target = getSetTargetPoints(s.set, format);
    if (s.isCompleted && isVolleyballSetWon(s.home, s.away, target)) {
      if (s.home > s.away) homeSetsWon += 1;
      else awaySetsWon += 1;
    }
  }

  let winnerSide: 'HOME' | 'AWAY' | null = null;
  if (isSingleSet) {
    if (homeSetsWon >= 1 && homeSetsWon > awaySetsWon) winnerSide = 'HOME';
    else if (awaySetsWon >= 1 && awaySetsWon > homeSetsWon) winnerSide = 'AWAY';
  } else if (format === 'BO2') {
    if (homeSetsWon === 2 && awaySetsWon === 0) winnerSide = 'HOME';
    else if (awaySetsWon === 2 && homeSetsWon === 0) winnerSide = 'AWAY';
    else if (matchStatus === 'COMPLETED' && homeSetsWon !== awaySetsWon) {
      winnerSide = homeSetsWon > awaySetsWon ? 'HOME' : 'AWAY';
    }
  } else {
    if (homeSetsWon >= 2 && homeSetsWon > awaySetsWon) winnerSide = 'HOME';
    else if (awaySetsWon >= 2 && awaySetsWon > homeSetsWon) winnerSide = 'AWAY';
    else if (matchStatus === 'COMPLETED' && homeSetsWon !== awaySetsWon) {
      winnerSide = homeSetsWon > awaySetsWon ? 'HOME' : 'AWAY';
    }
  }

  const winnerTeamId =
    winnerSide === 'HOME'
      ? homeTeamId ?? null
      : winnerSide === 'AWAY'
      ? awayTeamId ?? null
      : null;

  return {
    setScores,
    homeSetsWon,
    awaySetsWon,
    homePointsTotal,
    awayPointsTotal,
    winnerSide,
    winnerTeamId,
  };
}

/** Safe ratio comparison avoiding Infinity/NaN & float drift via cross-multiplication. */
function compareRatiosDesc(aNum: number, aDen: number, bNum: number, bDen: number): number {
  const aEmpty = aNum === 0 && aDen === 0;
  const bEmpty = bNum === 0 && bDen === 0;
  if (aEmpty && bEmpty) return 0;
  if (aEmpty) return 1;
  if (bEmpty) return -1;

  if (aDen === 0 && bDen === 0) return bNum - aNum;
  if (aDen === 0) return -1; // A has undefeated ratio -> ahead
  if (bDen === 0) return 1;

  return bNum * aDen - aNum * bDen;
}

function safeRatioValue(num: number, den: number): number {
  if (den === 0) return num > 0 ? 999.99 : 0;
  return Math.round((num / den) * 1000) / 1000;
}

/**
 * Compute live Pool Standings (Pool A or Pool B).
 * Confirmed tie-breaker order:
 *   1. Wins (W) DESC
 *   2. FIVB Points DESC (BO3: 2-0=3, 2-1=2, 1-2=1, 0-2=0 | BO2: 2-0=3, 1-1=1 each, 0-2=0)
 *   3. Set Ratio (Sets Won / Sets Lost) DESC
 *   4. Point Ratio (Points For / Points Against) DESC
 *   5. Head-to-Head result between tied teams
 *   6. seedOrder ASC
 * Supports optional `manualRankOverride` for coin-toss / organizer resolution.
 */
export function computePoolStandings(
  teams: TournamentTeam[],
  matches: TournamentMatch[],
  pool: 'A' | 'B'
): TournamentStandingRow[] {
  const poolTeams = teams.filter(
    (t) =>
      String(t.pool || '').toUpperCase() === pool &&
      t.paymentStatus !== 'CANCELLED'
  );
  if (poolTeams.length === 0) return [];

  const stageTarget: TournamentMatchStage = pool === 'A' ? 'POOL_A' : 'POOL_B';
  const completedPoolMatches = matches.filter(
    (m) => m.status === 'COMPLETED' && (m.stage === stageTarget || m.stage === 'GROUP')
  );

  const statsMap = new Map<string, TournamentStandingRow>();
  const h2hWins = new Map<string, number>(); // key `${winnerId}:${loserId}` -> count

  for (const t of poolTeams) {
    statsMap.set(t.id, {
      rank: 0,
      teamId: t.id,
      teamName: t.name,
      shortName: t.shortName,
      logoUrl: t.logoUrl || undefined,
      isDvaTeam: t.isDvaTeam,
      pool,
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      fivbPoints: 0,
      setsWon: 0,
      setsLost: 0,
      setRatio: 0,
      pointsFor: 0,
      pointsAgainst: 0,
      pointRatio: 0,
      manualRankOverride: t.manualRankOverride ?? null,
      hasTieWarning: false,
    });
  }

  for (const m of completedPoolMatches) {
    if (!m.homeTeamId || !m.awayTeamId) continue;
    const home = statsMap.get(m.homeTeamId);
    const away = statsMap.get(m.awayTeamId);
    if (!home || !away) continue;

    const format = String(m.setFormat || 'BO3').toUpperCase();
    const isSingleSet = isSingleSetFormat(format);
    const derived =
      isSingleSet &&
      m.homeSetsWon + m.awaySetsWon === 0 &&
      Array.isArray(m.setScores) &&
      m.setScores.length > 0
        ? computeSetTotals(m.setScores, format, m.homeTeamId, m.awayTeamId, m.status)
        : null;

    const effHomeSets = derived ? derived.homeSetsWon : m.homeSetsWon;
    const effAwaySets = derived ? derived.awaySetsWon : m.awaySetsWon;
    const effHomePts = derived ? derived.homePointsTotal : m.homePointsTotal;
    const effAwayPts = derived ? derived.awayPointsTotal : m.awayPointsTotal;
    const effWinnerId = derived ? derived.winnerTeamId : m.winnerTeamId;

    home.played += 1;
    away.played += 1;

    home.setsWon += effHomeSets;
    home.setsLost += effAwaySets;
    away.setsWon += effAwaySets;
    away.setsLost += effHomeSets;

    home.pointsFor += effHomePts;
    home.pointsAgainst += effAwayPts;
    away.pointsFor += effAwayPts;
    away.pointsAgainst += effHomePts;

    const isDraw =
      format === 'BO2' && effHomeSets === effAwaySets && !effWinnerId;

    if (isDraw) {
      home.draws += 1;
      away.draws += 1;
      home.fivbPoints += 1;
      away.fivbPoints += 1;
    } else {
      const homeWon =
        effWinnerId === home.teamId ||
        (!effWinnerId && effHomeSets > effAwaySets);
      if (homeWon) {
        home.wins += 1;
        away.losses += 1;
        if (isSingleSet || format === 'BO2') {
          home.fivbPoints += 3;
        } else {
          const isSweep = effAwaySets === 0;
          home.fivbPoints += isSweep ? 3 : 2;
          away.fivbPoints += isSweep ? 0 : 1;
        }
        h2hWins.set(`${home.teamId}:${away.teamId}`, (h2hWins.get(`${home.teamId}:${away.teamId}`) || 0) + 1);
      } else {
        away.wins += 1;
        home.losses += 1;
        if (isSingleSet || format === 'BO2') {
          away.fivbPoints += 3;
        } else {
          const isSweep = effHomeSets === 0;
          away.fivbPoints += isSweep ? 3 : 2;
          home.fivbPoints += isSweep ? 0 : 1;
        }
        h2hWins.set(`${away.teamId}:${home.teamId}`, (h2hWins.get(`${away.teamId}:${home.teamId}`) || 0) + 1);
      }
    }
  }

  const seedById = new Map(poolTeams.map((t) => [t.id, t.seedOrder]));
  const rows = Array.from(statsMap.values()).map((r) => ({
    ...r,
    setRatio: safeRatioValue(r.setsWon, r.setsLost),
    pointRatio: safeRatioValue(r.pointsFor, r.pointsAgainst),
  }));

  // Official DVA Hosted tie-breaker order:
  // 1. Match Wins -> 2. Set Diff -> 3. Point Diff -> 4. Head-to-Head -> 5. Seed order
  rows.sort((a, b) => {
    if (b.wins !== a.wins) return b.wins - a.wins;

    const setDiffA = a.setsWon - a.setsLost;
    const setDiffB = b.setsWon - b.setsLost;
    if (setDiffB !== setDiffA) return setDiffB - setDiffA;

    const ptDiffA = a.pointsFor - a.pointsAgainst;
    const ptDiffB = b.pointsFor - b.pointsAgainst;
    if (ptDiffB !== ptDiffA) return ptDiffB - ptDiffA;

    const aBeatB = h2hWins.get(`${a.teamId}:${b.teamId}`) || 0;
    const bBeatA = h2hWins.get(`${b.teamId}:${a.teamId}`) || 0;
    if (aBeatB !== bBeatA) return bBeatA - aBeatB;

    return (seedById.get(a.teamId) ?? 0) - (seedById.get(b.teamId) ?? 0);
  });

  // Flag exact statistical ties (after matches played) so Admin sees when H2H / manual tiebreak matters
  for (let i = 0; i < rows.length - 1; i++) {
    const cur = rows[i];
    const nxt = rows[i + 1];
    if (
      cur.played > 0 &&
      nxt.played > 0 &&
      cur.wins === nxt.wins &&
      cur.setsWon - cur.setsLost === nxt.setsWon - nxt.setsLost &&
      cur.pointsFor - cur.pointsAgainst === nxt.pointsFor - nxt.pointsAgainst
    ) {
      cur.hasTieWarning = true;
      nxt.hasTieWarning = true;
    }
  }

  // Apply manualRankOverride if Admin pinned specific ranks
  const hasAnyManual = rows.some((r) => r.manualRankOverride !== null && r.manualRankOverride !== undefined);
  let ordered = rows;
  if (hasAnyManual) {
    const result: (TournamentStandingRow | null)[] = new Array(rows.length).fill(null);
    const unpinned: TournamentStandingRow[] = [];

    for (const r of rows) {
      const targetIdx =
        r.manualRankOverride !== null && r.manualRankOverride !== undefined
          ? r.manualRankOverride - 1
          : -1;
      if (targetIdx >= 0 && targetIdx < result.length && !result[targetIdx]) {
        result[targetIdx] = r;
      } else {
        unpinned.push(r);
      }
    }

    let uIdx = 0;
    for (let i = 0; i < result.length; i++) {
      if (!result[i]) {
        result[i] = unpinned[uIdx++];
      }
    }
    ordered = result.filter((r): r is TournamentStandingRow => r !== null);
  }

  return ordered.map((row, idx) => ({
    ...row,
    rank: idx + 1,
  }));
}

export interface GeneratedMatchTemplate {
  matchCode: string;
  stage: TournamentMatchStage;
  bracketSide: 'LEFT' | 'RIGHT' | 'CENTER' | null;
  courtName: string;
  scheduledTime: string;
  matchOrder: number;
  setFormat: TournamentSetFormat;
  homeTeamId: string | null;
  awayTeamId: string | null;
  homeLabel: string;
  awayLabel: string;
}

/**
 * Generates the balanced 12-match Group Stage schedule across 2 parallel courts (Court A & Court B):
 * - Pool A (PA-1..PA-6) & Pool B (PB-1..PB-6) interleaved so no team plays two consecutive matches without rest.
 * - Knockout matches (QF, SF, 3RD, FINAL) are seeded separately via Admin bracket actions.
 */
function addMinutesToHm(startHm: string, addMinutes: number): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(startHm.trim());
  const baseMin = m ? Number(m[1]) * 60 + Number(m[2]) : 8 * 60;
  const total = (baseMin + Math.max(0, addMinutes)) % (24 * 60);
  const hh = String(Math.floor(total / 60)).padStart(2, '0');
  const mm = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function buildGroupStage12MatchPlan(
  poolATeams: TournamentTeam[],
  poolBTeams: TournamentTeam[],
  groupSetFormat: TournamentSetFormat = 'BO3',
  opts?: { startTime?: string; matchSlotMinutes?: number; bufferMinutes?: number }
): GeneratedMatchTemplate[] {
  const a = [...poolATeams].sort((x, y) => x.seedOrder - y.seedOrder);
  const b = [...poolBTeams].sort((x, y) => x.seedOrder - y.seedOrder);

  const labelOrSeed = (arr: TournamentTeam[], idx: number, prefix: string) =>
    arr[idx]?.name || `${prefix}${idx + 1}`;
  const idOrNull = (arr: TournamentTeam[], idx: number) => arr[idx]?.id ?? null;

  const baseStart = opts?.startTime || '08:00';
  const stepMinutes = Math.max(20, Number(opts?.matchSlotMinutes) || 50) + Math.max(0, Number(opts?.bufferMinutes) || 10);
  const slotTime = (roundIdx: number) => addMinutesToHm(baseStart, roundIdx * stepMinutes);

  const basePlan: GeneratedMatchTemplate[] = [
    // Round 1 Pool A (08:00)
    {
      matchCode: 'PA-1',
      stage: 'POOL_A',
      bracketSide: null,
      courtName: 'Court A',
      scheduledTime: '08:00',
      matchOrder: 1,
      setFormat: groupSetFormat,
      homeTeamId: idOrNull(a, 0),
      awayTeamId: idOrNull(a, 3),
      homeLabel: labelOrSeed(a, 0, 'A'),
      awayLabel: labelOrSeed(a, 3, 'A'),
    },
    {
      matchCode: 'PA-2',
      stage: 'POOL_A',
      bracketSide: null,
      courtName: 'Court B',
      scheduledTime: '08:00',
      matchOrder: 2,
      setFormat: groupSetFormat,
      homeTeamId: idOrNull(a, 1),
      awayTeamId: idOrNull(a, 2),
      homeLabel: labelOrSeed(a, 1, 'A'),
      awayLabel: labelOrSeed(a, 2, 'A'),
    },
    // Round 1 Pool B (08:50)
    {
      matchCode: 'PB-1',
      stage: 'POOL_B',
      bracketSide: null,
      courtName: 'Court A',
      scheduledTime: '08:50',
      matchOrder: 3,
      setFormat: groupSetFormat,
      homeTeamId: idOrNull(b, 0),
      awayTeamId: idOrNull(b, 3),
      homeLabel: labelOrSeed(b, 0, 'B'),
      awayLabel: labelOrSeed(b, 3, 'B'),
    },
    {
      matchCode: 'PB-2',
      stage: 'POOL_B',
      bracketSide: null,
      courtName: 'Court B',
      scheduledTime: '08:50',
      matchOrder: 4,
      setFormat: groupSetFormat,
      homeTeamId: idOrNull(b, 1),
      awayTeamId: idOrNull(b, 2),
      homeLabel: labelOrSeed(b, 1, 'B'),
      awayLabel: labelOrSeed(b, 2, 'B'),
    },
    // Round 2 Pool A (09:40)
    {
      matchCode: 'PA-3',
      stage: 'POOL_A',
      bracketSide: null,
      courtName: 'Court A',
      scheduledTime: '09:40',
      matchOrder: 5,
      setFormat: groupSetFormat,
      homeTeamId: idOrNull(a, 0),
      awayTeamId: idOrNull(a, 2),
      homeLabel: labelOrSeed(a, 0, 'A'),
      awayLabel: labelOrSeed(a, 2, 'A'),
    },
    {
      matchCode: 'PA-4',
      stage: 'POOL_A',
      bracketSide: null,
      courtName: 'Court B',
      scheduledTime: '09:40',
      matchOrder: 6,
      setFormat: groupSetFormat,
      homeTeamId: idOrNull(a, 1),
      awayTeamId: idOrNull(a, 3),
      homeLabel: labelOrSeed(a, 1, 'A'),
      awayLabel: labelOrSeed(a, 3, 'A'),
    },
    // Round 2 Pool B (10:30)
    {
      matchCode: 'PB-3',
      stage: 'POOL_B',
      bracketSide: null,
      courtName: 'Court A',
      scheduledTime: '10:30',
      matchOrder: 7,
      setFormat: groupSetFormat,
      homeTeamId: idOrNull(b, 0),
      awayTeamId: idOrNull(b, 2),
      homeLabel: labelOrSeed(b, 0, 'B'),
      awayLabel: labelOrSeed(b, 2, 'B'),
    },
    {
      matchCode: 'PB-4',
      stage: 'POOL_B',
      bracketSide: null,
      courtName: 'Court B',
      scheduledTime: '10:30',
      matchOrder: 8,
      setFormat: groupSetFormat,
      homeTeamId: idOrNull(b, 1),
      awayTeamId: idOrNull(b, 3),
      homeLabel: labelOrSeed(b, 1, 'B'),
      awayLabel: labelOrSeed(b, 3, 'B'),
    },
    // Round 3 Pool A (11:20)
    {
      matchCode: 'PA-5',
      stage: 'POOL_A',
      bracketSide: null,
      courtName: 'Court A',
      scheduledTime: '11:20',
      matchOrder: 9,
      setFormat: groupSetFormat,
      homeTeamId: idOrNull(a, 0),
      awayTeamId: idOrNull(a, 1),
      homeLabel: labelOrSeed(a, 0, 'A'),
      awayLabel: labelOrSeed(a, 1, 'A'),
    },
    {
      matchCode: 'PA-6',
      stage: 'POOL_A',
      bracketSide: null,
      courtName: 'Court B',
      scheduledTime: '11:20',
      matchOrder: 10,
      setFormat: groupSetFormat,
      homeTeamId: idOrNull(a, 2),
      awayTeamId: idOrNull(a, 3),
      homeLabel: labelOrSeed(a, 2, 'A'),
      awayLabel: labelOrSeed(a, 3, 'A'),
    },
    // Round 3 Pool B (12:10)
    {
      matchCode: 'PB-5',
      stage: 'POOL_B',
      bracketSide: null,
      courtName: 'Court A',
      scheduledTime: '12:10',
      matchOrder: 11,
      setFormat: groupSetFormat,
      homeTeamId: idOrNull(b, 0),
      awayTeamId: idOrNull(b, 1),
      homeLabel: labelOrSeed(b, 0, 'B'),
      awayLabel: labelOrSeed(b, 1, 'B'),
    },
    {
      matchCode: 'PB-6',
      stage: 'POOL_B',
      bracketSide: null,
      courtName: 'Court B',
      scheduledTime: '12:10',
      matchOrder: 12,
      setFormat: groupSetFormat,
      homeTeamId: idOrNull(b, 2),
      awayTeamId: idOrNull(b, 3),
      homeLabel: labelOrSeed(b, 2, 'B'),
      awayLabel: labelOrSeed(b, 3, 'B'),
    },
  ];
  return basePlan.map((m, idx) => ({
    ...m,
    scheduledTime: slotTime(Math.floor(idx / 2)),
  }));
}

/**
 * Generates the balanced 20-match 1-day schedule (12 group matches + 8 knockout placeholders).
 */
export function buildStandard20MatchPlan(
  poolATeams: TournamentTeam[],
  poolBTeams: TournamentTeam[],
  groupSetFormat: TournamentSetFormat = 'BO3',
  knockoutSetFormat: TournamentSetFormat = 'BO3'
): GeneratedMatchTemplate[] {
  const matches: GeneratedMatchTemplate[] = [
    ...buildGroupStage12MatchPlan(poolATeams, poolBTeams, groupSetFormat),
    // Quarterfinals (Afternoon)
    {
      matchCode: 'QF1',
      stage: 'QUARTERFINAL',
      bracketSide: 'LEFT',
      courtName: 'Court A',
      scheduledTime: '14:00',
      matchOrder: 13,
      setFormat: knockoutSetFormat,
      homeTeamId: null,
      awayTeamId: null,
      homeLabel: '1st Pool A',
      awayLabel: '4th Pool B',
    },
    {
      matchCode: 'QF3',
      stage: 'QUARTERFINAL',
      bracketSide: 'LEFT',
      courtName: 'Court B',
      scheduledTime: '14:00',
      matchOrder: 14,
      setFormat: knockoutSetFormat,
      homeTeamId: null,
      awayTeamId: null,
      homeLabel: '3rd Pool A',
      awayLabel: '2nd Pool B',
    },
    {
      matchCode: 'QF2',
      stage: 'QUARTERFINAL',
      bracketSide: 'RIGHT',
      courtName: 'Court A',
      scheduledTime: '15:00',
      matchOrder: 15,
      setFormat: knockoutSetFormat,
      homeTeamId: null,
      awayTeamId: null,
      homeLabel: '2nd Pool A',
      awayLabel: '3rd Pool B',
    },
    {
      matchCode: 'QF4',
      stage: 'QUARTERFINAL',
      bracketSide: 'RIGHT',
      courtName: 'Court B',
      scheduledTime: '15:00',
      matchOrder: 16,
      setFormat: knockoutSetFormat,
      homeTeamId: null,
      awayTeamId: null,
      homeLabel: '4th Pool A',
      awayLabel: '1st Pool B',
    },
    // Semifinals
    {
      matchCode: 'SF1',
      stage: 'SEMIFINAL',
      bracketSide: 'LEFT',
      courtName: 'Court A',
      scheduledTime: '16:15',
      matchOrder: 17,
      setFormat: knockoutSetFormat,
      homeTeamId: null,
      awayTeamId: null,
      homeLabel: 'Winner QF1',
      awayLabel: 'Winner QF3',
    },
    {
      matchCode: 'SF2',
      stage: 'SEMIFINAL',
      bracketSide: 'RIGHT',
      courtName: 'Court B',
      scheduledTime: '16:15',
      matchOrder: 18,
      setFormat: knockoutSetFormat,
      homeTeamId: null,
      awayTeamId: null,
      homeLabel: 'Winner QF2',
      awayLabel: 'Winner QF4',
    },
    // 3rd Place & Final
    {
      matchCode: '3RD',
      stage: 'THIRD_PLACE',
      bracketSide: 'CENTER',
      courtName: 'Court B',
      scheduledTime: '17:30',
      matchOrder: 19,
      setFormat: knockoutSetFormat,
      homeTeamId: null,
      awayTeamId: null,
      homeLabel: 'Loser SF1',
      awayLabel: 'Loser SF2',
    },
    {
      matchCode: 'FINAL',
      stage: 'FINAL',
      bracketSide: 'CENTER',
      courtName: 'Court A',
      scheduledTime: '18:30',
      matchOrder: 20,
      setFormat: knockoutSetFormat,
      homeTeamId: null,
      awayTeamId: null,
      homeLabel: 'Winner SF1',
      awayLabel: 'Winner SF2',
    },
  ];

  return matches;
}

/** Return the lowest unused integer jersey number in [1..99] (falling back to 0 if all 1..99 are taken). */
export function getNextAvailableJerseyNumber(used: Array<number | string>): number {
  const taken = new Set(
    used
      .map((u) => {
        if (typeof u === 'number') return u;
        const trimmed = String(u ?? '').trim();
        return trimmed === '' ? NaN : Number(trimmed);
      })
      .filter((n) => Number.isInteger(n) && n >= 0 && n <= 99)
  );
  for (let n = 1; n <= 99; n++) {
    if (!taken.has(n)) return n;
  }
  return taken.has(0) ? 1 : 0;
}

/** Return the set of jersey numbers (0..99) appearing more than once within the same team roster. */
export function findDuplicateJerseyNumbers(jerseys: Array<number | string>): Set<number> {
  const counts = new Map<number, number>();
  for (const raw of jerseys) {
    const trimmed = typeof raw === 'string' ? raw.trim() : String(raw ?? '');
    if (trimmed === '') continue;
    const n = Number(trimmed);
    if (!Number.isInteger(n) || n < 0 || n > 99) continue;
    counts.set(n, (counts.get(n) || 0) + 1);
  }
  const dups = new Set<number>();
  for (const [n, count] of counts.entries()) {
    if (count > 1) dups.add(n);
  }
  return dups;
}

/**
 * Suggest a 3–4 character uppercase team short code (monogram) from a team name.
 * - Multi-word names use word initials (e.g. "Hanoi Spikers Club" -> "HSC").
 * - Single-word names use the first 3 letters (e.g. "Phoenix" -> "PHO").
 * Vietnamese diacritics are stripped (e.g. "Đà Nẵng Volley" -> "DNV").
 */
export function suggestTeamShortName(name: string): string {
  const normalized = (name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'D')
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .trim();
  if (!normalized) return '';
  const words = normalized.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return words
      .map((w) => w[0])
      .join('')
      .slice(0, 4);
  }
  return words[0].slice(0, 3);
}

export type MatchStageFilterKey = 'ALL' | 'POOL' | 'QUARTERFINAL' | 'SEMIFINAL' | 'FINALS';

export function isPoolStage(stage: string): boolean {
  return stage === 'POOL_A' || stage === 'POOL_B' || stage === 'GROUP';
}

export function isKnockoutStage(stage: string): boolean {
  return (
    stage === 'QUARTERFINAL' ||
    stage === 'SEMIFINAL' ||
    stage === 'THIRD_PLACE' ||
    stage === 'FINAL'
  );
}

export function matchesStageFilter(
  stage: TournamentMatchStage | string,
  filter: MatchStageFilterKey
): boolean {
  if (filter === 'ALL') return true;
  if (filter === 'POOL') return isPoolStage(stage);
  if (filter === 'QUARTERFINAL') return stage === 'QUARTERFINAL';
  if (filter === 'SEMIFINAL') return stage === 'SEMIFINAL';
  if (filter === 'FINALS') return stage === 'THIRD_PLACE' || stage === 'FINAL';
  return true;
}

export interface QuarterfinalSeedingPair {
  matchCode: 'QF1' | 'QF2' | 'QF3' | 'QF4';
  home: TournamentStandingRow;
  away: TournamentStandingRow;
}

/**
 * Compute standard 8-team cross-pool Quarterfinal pairings from live Pool A & B standings:
 * QF1: 1A vs 4B | QF3: 3A vs 2B (Left Wing -> SF1)
 * QF2: 2A vs 3B | QF4: 4A vs 1B (Right Wing -> SF2)
 */
export function computeCrossPoolQuarterfinalPairings(
  teams: TournamentTeam[],
  matches: TournamentMatch[]
): {
  standingsA: TournamentStandingRow[];
  standingsB: TournamentStandingRow[];
  pairings: QuarterfinalSeedingPair[];
} | null {
  const standingsA = computePoolStandings(teams, matches, 'A');
  const standingsB = computePoolStandings(teams, matches, 'B');
  if (standingsA.length < 4 || standingsB.length < 4) return null;

  return {
    standingsA,
    standingsB,
    pairings: [
      { matchCode: 'QF1', home: standingsA[0], away: standingsB[3] },
      { matchCode: 'QF3', home: standingsA[2], away: standingsB[1] },
      { matchCode: 'QF2', home: standingsA[1], away: standingsB[2] },
      { matchCode: 'QF4', home: standingsA[3], away: standingsB[0] },
    ],
  };
}

/**
 * Resolve tournament Podium teams (1st, 2nd, 3rd, 4th) using stored `finalRank`
 * with automatic fallback to completed `FINAL` and `3RD` matches.
 */
export function resolveTournamentPodiumTeams(
  teams: TournamentTeam[],
  matches: TournamentMatch[]
): {
  first: TournamentTeam | null;
  second: TournamentTeam | null;
  third: TournamentTeam | null;
  fourth: TournamentTeam | null;
} {
  const teamMap = new Map(teams.map((tm) => [tm.id, tm]));
  let first = teams.find((tm) => tm.finalRank === 1) || null;
  let second = teams.find((tm) => tm.finalRank === 2) || null;
  let third = teams.find((tm) => tm.finalRank === 3) || null;
  let fourth = teams.find((tm) => tm.finalRank === 4) || null;

  const finalMatch = matches.find(
    (m) => (m.matchCode === 'FINAL' || m.stage === 'FINAL') && m.status === 'COMPLETED' && m.winnerTeamId
  );
  if (finalMatch?.winnerTeamId) {
    if (!first) first = teamMap.get(finalMatch.winnerTeamId) || null;
    if (!second && finalMatch.homeTeamId && finalMatch.awayTeamId) {
      const loserId =
        finalMatch.winnerTeamId === finalMatch.homeTeamId
          ? finalMatch.awayTeamId
          : finalMatch.homeTeamId;
      second = teamMap.get(loserId) || null;
    }
  }

  const thirdMatch = matches.find(
    (m) =>
      (m.matchCode === '3RD' || m.stage === 'THIRD_PLACE') &&
      m.status === 'COMPLETED' &&
      m.winnerTeamId
  );
  if (thirdMatch?.winnerTeamId) {
    if (!third) third = teamMap.get(thirdMatch.winnerTeamId) || null;
    if (!fourth && thirdMatch.homeTeamId && thirdMatch.awayTeamId) {
      const loserId =
        thirdMatch.winnerTeamId === thirdMatch.homeTeamId
          ? thirdMatch.awayTeamId
          : thirdMatch.homeTeamId;
      fourth = teamMap.get(loserId) || null;
    }
  }

  return { first, second, third, fourth };
}

/**
 * Normalize legacy `"Court 1"` / `"Court 2"` and spacing/casing variants to `"Court A"` / `"Court B"`.
 */
export function normalizeTournamentCourtName(
  raw?: string | null
): 'Court A' | 'Court B' | string {
  const collapsed = (raw || '').trim().replace(/\s+/g, ' ');
  if (!collapsed) return 'Court A';
  const lower = collapsed.toLowerCase();
  if (
    lower === 'court a' ||
    lower === 'court 1' ||
    lower === 'sân a' ||
    lower === 'sân 1' ||
    lower === 'san a' ||
    lower === 'san 1'
  ) {
    return 'Court A';
  }
  if (
    lower === 'court b' ||
    lower === 'court 2' ||
    lower === 'sân b' ||
    lower === 'sân 2' ||
    lower === 'san b' ||
    lower === 'san 2'
  ) {
    return 'Court B';
  }
  return collapsed;
}

export type TournamentCourtFilter = 'ALL' | 'Court A' | 'Court B';

export function matchesTournamentCourtFilter(
  courtName: string | null | undefined,
  filter: TournamentCourtFilter
): boolean {
  if (filter === 'ALL') return true;
  return normalizeTournamentCourtName(courtName) === filter;
}

// ============================================================================
// INVITATIONAL TOURNAMENT CHECK-IN HELPERS (015-invitational-checkin)
// ============================================================================

export const POSITION_QUOTA_ORDER: readonly VolleyballPosition[] = ['OH', 'MB', 'OP', 'S', 'L'] as const;

export const POSITION_BTC_ORDER: readonly VolleyballPosition[] = ['S', 'OH', 'MB', 'OP', 'L'] as const;

export const DEFAULT_POSITION_QUOTAS: PositionQuotas = {
  OH: 3,
  MB: 2,
  OP: 2,
  S: 1,
  L: 1,
};

/**
 * Automatically split total team entry fee among participating athletes.
 * - When Superadmin has selected athletes (selectedCount > 0), divides by exact selectedCount.
 * - Otherwise estimates using Math.max(registeredCount, targetCount, 1).
 * - Always rounds UP to the nearest 1,000 VND (Math.ceil(raw / 1000) * 1000) so team fee is never short.
 */
export function calculatePerPlayerFee(input: {
  totalTeamFee?: number | null;
  selectedCount?: number | null;
  registeredCount?: number | null;
  targetCount?: number | null;
  fallbackPerPlayerFee?: number | null;
}): TournamentFeeSplitSummary {
  const totalTeamFee = Math.max(0, Math.round(Number(input.totalTeamFee) || 0));
  const fallbackFee = Math.max(0, Math.round(Number(input.fallbackPerPlayerFee) || 0));
  const selected = Math.max(0, Math.round(Number(input.selectedCount) || 0));
  const registered = Math.max(0, Math.round(Number(input.registeredCount) || 0));
  const target = Math.max(0, Math.round(Number(input.targetCount) || 0));

  if (totalTeamFee > 0) {
    const isFinalized = selected > 0;
    const divisor = isFinalized ? selected : Math.max(registered, target, 1);
    const perPlayerFee = Math.ceil(totalTeamFee / divisor / 1000) * 1000;
    return {
      totalTeamFee,
      perPlayerFee,
      divisor,
      isFinalized,
      isFree: false,
      legacyFixedFee: false,
    };
  }

  if (fallbackFee > 0) {
    const isFinalized = selected > 0;
    const divisor = isFinalized ? selected : Math.max(registered, target, 1);
    return {
      totalTeamFee: 0,
      perPlayerFee: fallbackFee,
      divisor,
      isFinalized,
      isFree: false,
      legacyFixedFee: true,
    };
  }

  return {
    totalTeamFee: 0,
    perPlayerFee: 0,
    divisor: 0,
    isFinalized: selected > 0,
    isFree: true,
    legacyFixedFee: false,
  };
}

export function normalizePositionQuotas(raw: unknown): PositionQuotas | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const result: PositionQuotas = { OH: 0, MB: 0, OP: 0, S: 0, L: 0 };
  let hasAnyKey = false;
  for (const pos of POSITION_QUOTA_ORDER) {
    if (pos in obj) {
      hasAnyKey = true;
      const num = Number(obj[pos]);
      result[pos] = Number.isFinite(num) ? Math.max(0, Math.min(20, Math.round(num))) : 0;
    }
  }
  return hasAnyKey ? result : null;
}

/**
 * Normalize Vietnamese phone numbers: strip separators, convert +84/84 prefix to leading 0.
 */
export function normalizeCheckInPhone(raw: string): string {
  let digits = (raw || '').trim().replace(/[\s.\-()]/g, '');
  if (digits.startsWith('+84')) {
    digits = `0${digits.slice(3)}`;
  } else if (digits.startsWith('84') && digits.length === 11) {
    digits = `0${digits.slice(2)}`;
  }
  return digits.replace(/\D/g, '');
}

export function isValidVnPhone(normalized: string): boolean {
  return /^0\d{9}$/.test(normalized);
}

/**
 * Exact deadline evaluation in Vietnam timezone (+07:00).
 * Combines registrationDeadline (YYYY-MM-DD) + registrationDeadlineTime (HH:mm, default "23:59").
 */
export function isCheckInDeadlinePassed(
  registrationDeadline?: string | null,
  registrationDeadlineTime?: string | null,
  now?: Date
): boolean {
  const dateStr = (registrationDeadline || '').trim();
  if (!dateStr) return false;
  const rawTime = (registrationDeadlineTime || '').trim();
  const timeStr = /^\d{2}:\d{2}$/.test(rawTime) ? rawTime : '23:59';
  const deadlineMs = Date.parse(`${dateStr}T${timeStr}:59+07:00`);
  if (Number.isNaN(deadlineMs)) return false;
  return (now ? now.getTime() : Date.now()) > deadlineMs;
}

/**
 * Exact team-registration cutoff (Vietnam timezone +07:00) in epoch ms.
 * Returns null when no deadline is configured or the value is invalid.
 */
export function getTeamRegistrationDeadlineMs(
  registrationDeadline?: string | null,
  registrationDeadlineTime?: string | null
): number | null {
  const dateStr = (registrationDeadline || '').trim();
  if (!dateStr) return null;
  const rawTime = (registrationDeadlineTime || '').trim();
  const timeStr = /^\d{2}:\d{2}$/.test(rawTime) ? rawTime : '23:59';
  const ms = Date.parse(`${dateStr}T${timeStr}:00+07:00`);
  return Number.isNaN(ms) ? null : ms;
}

export type TeamRegistrationState =
  | 'OPEN'
  | 'FULL'
  | 'DEADLINE_PASSED'
  | 'CLOSED'
  | 'LOCKED'
  | 'NOT_AVAILABLE';

/**
 * Single source of truth for public team registration availability.
 * Auto-closes once confirmed (PAID) teams reach maxTeams or the deadline passes.
 */
export function resolveTeamRegistrationState(
  tournament: {
    mode?: string | null;
    status?: string | null;
    isRegistrationOpen?: boolean | null;
    isRosterLocked?: boolean | null;
    registrationDeadline?: string | null;
    registrationDeadlineTime?: string | null;
    maxTeams?: number | null;
    paidTeamsCount?: number | null;
    teams?: ReadonlyArray<unknown> | null;
  },
  nowMs: number = Date.now()
): TeamRegistrationState {
  if ((tournament.mode || 'HOSTED') !== 'HOSTED' || tournament.status !== 'UPCOMING') {
    return 'NOT_AVAILABLE';
  }
  if (tournament.isRosterLocked) return 'LOCKED';
  const maxTeams = Math.max(1, Number(tournament.maxTeams) || 8);
  const paidCount = tournament.paidTeamsCount ?? tournament.teams?.length ?? 0;
  if (paidCount >= maxTeams) return 'FULL';
  const deadlineMs = getTeamRegistrationDeadlineMs(
    tournament.registrationDeadline,
    tournament.registrationDeadlineTime
  );
  if (deadlineMs !== null && nowMs >= deadlineMs) return 'DEADLINE_PASSED';
  if (!tournament.isRegistrationOpen) return 'CLOSED';
  return 'OPEN';
}

export function formatCheckInDeadlineDisplay(
  registrationDeadline?: string | null,
  registrationDeadlineTime?: string | null
): string | null {
  const dateStr = (registrationDeadline || '').trim();
  if (!dateStr) return null;
  const rawTime = (registrationDeadlineTime || '').trim();
  const timeStr = /^\d{2}:\d{2}$/.test(rawTime) ? rawTime : '23:59';
  return `${timeStr} · ${formatYmdToDdMmYyyy(dateStr)}`;
}

export function buildPositionMatrix(
  quotas: PositionQuotas | null | undefined,
  items: ReadonlyArray<{ position: VolleyballPosition; status: TournamentCheckInStatus }>
): {
  counts: Record<VolleyballPosition, PositionQuotaCount>;
  totalSelected: number;
  totalReserve: number;
  totalPending: number;
  totalRejected: number;
  totalRegistered: number;
  totalQuota: number;
  isReadyToAccept: boolean;
  missingPositions: Array<{ position: VolleyballPosition; missing: number }>;
} {
  const q: PositionQuotas = quotas ?? { OH: 0, MB: 0, OP: 0, S: 0, L: 0 };
  const selectedByPos: Record<VolleyballPosition, number> = { OH: 0, MB: 0, OP: 0, S: 0, L: 0 };
  const reserveByPos: Record<VolleyballPosition, number> = { OH: 0, MB: 0, OP: 0, S: 0, L: 0 };
  const pendingByPos: Record<VolleyballPosition, number> = { OH: 0, MB: 0, OP: 0, S: 0, L: 0 };
  const rejectedByPos: Record<VolleyballPosition, number> = { OH: 0, MB: 0, OP: 0, S: 0, L: 0 };

  for (const item of items) {
    if (!POSITION_QUOTA_ORDER.includes(item.position)) continue;
    if (item.status === 'SELECTED') selectedByPos[item.position] += 1;
    else if (item.status === 'RESERVE') reserveByPos[item.position] += 1;
    else if (item.status === 'REJECTED') rejectedByPos[item.position] += 1;
    else pendingByPos[item.position] += 1;
  }

  const counts = {} as Record<VolleyballPosition, PositionQuotaCount>;
  const missingPositions: Array<{ position: VolleyballPosition; missing: number }> = [];
  let totalSelected = 0;
  let totalReserve = 0;
  let totalPending = 0;
  let totalRejected = 0;
  let totalQuota = 0;

  for (const pos of POSITION_QUOTA_ORDER) {
    const quota = Math.max(0, Number(q[pos]) || 0);
    const selected = selectedByPos[pos];
    const reserve = reserveByPos[pos];
    const pending = pendingByPos[pos];
    const rejected = rejectedByPos[pos];
    const registered = selected + reserve + pending + rejected;
    const remaining = Math.max(0, quota - selected);
    const overflow = Math.max(0, selected - quota);

    counts[pos] = { quota, selected, reserve, pending, rejected, registered, remaining, overflow };
    totalSelected += selected;
    totalReserve += reserve;
    totalPending += pending;
    totalRejected += rejected;
    totalQuota += quota;

    if (remaining > 0) {
      missingPositions.push({ position: pos, missing: remaining });
    }
  }

  const totalRegistered = totalSelected + totalReserve + totalPending + totalRejected;
  const isReadyToAccept = totalQuota > 0 && missingPositions.length === 0;
  return {
    counts,
    totalSelected,
    totalReserve,
    totalPending,
    totalRejected,
    totalRegistered,
    totalQuota,
    isReadyToAccept,
    missingPositions,
  };
}

const SKILL_RANK_ORDER_MAP = new Map<string, number>(
  SKILL_RANK_LIST.map((r) => [r.code, r.order])
);

export function getSkillRankStrengthOrder(rank?: SkillRank | string | null): number {
  if (!rank) return 0;
  return SKILL_RANK_ORDER_MAP.get(String(rank).toUpperCase()) ?? 0;
}

/**
 * Sort applicants by USAV Skill Rank DESC (OPEN -> C), then spikeTouch DESC, then createdAt ASC.
 */
export function sortCheckInsByStrength<
  T extends { skillRank?: SkillRank | string | null; spikeTouch?: number | null; createdAt?: string }
>(items: ReadonlyArray<T>): T[] {
  return items.slice().sort((a, b) => {
    const rankDiff = getSkillRankStrengthOrder(b.skillRank) - getSkillRankStrengthOrder(a.skillRank);
    if (rankDiff !== 0) return rankDiff;
    const spikeA = a.spikeTouch ?? -1;
    const spikeB = b.spikeTouch ?? -1;
    if (spikeB !== spikeA) return spikeB - spikeA;
    return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
  });
}

/**
 * Format SELECTED check-ins for direct copy-paste to Zalo BTC group:
 * STT · Họ tên · Năm sinh · Vị trí · Số áo (sorted S -> OH -> MB -> OP -> L, then jersey #).
 */
export function formatBtcRosterText(
  tournamentName: string,
  checkIns: ReadonlyArray<{
    fullName: string;
    birthYear: number;
    position: VolleyballPosition;
    jerseyNumber?: number | null;
    status: TournamentCheckInStatus;
  }>
): string {
  const posRank = new Map<VolleyballPosition, number>(
    POSITION_BTC_ORDER.map((pos, idx) => [pos, idx])
  );
  const selected = checkIns
    .filter((c) => c.status === 'SELECTED')
    .slice()
    .sort((a, b) => {
      const pa = posRank.get(a.position) ?? 99;
      const pb = posRank.get(b.position) ?? 99;
      if (pa !== pb) return pa - pb;
      const ja = a.jerseyNumber ?? 9999;
      const jb = b.jerseyNumber ?? 9999;
      if (ja !== jb) return ja - jb;
      return a.fullName.localeCompare(b.fullName, 'vi');
    });

  const lines = [`DANH SÁCH VĐV — DVA · ${tournamentName}`];
  if (selected.length === 0) {
    lines.push('(Chưa có VĐV nào ở trạng thái Được chọn — SELECTED)');
  } else {
    selected.forEach((c, idx) => {
      const jerseyPart =
        c.jerseyNumber !== null && c.jerseyNumber !== undefined ? ` · #${c.jerseyNumber}` : '';
      lines.push(`${idx + 1}. ${c.fullName} · ${c.birthYear} · ${c.position}${jerseyPart}`);
    });
  }
  return lines.join('\n');
}

export function stripVietnameseTonesClient(str: string): string {
  return (str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

/**
 * Standard transfer memo syntax: `tour_<slug>_<ten>_<sdt>` (<= 50 ASCII chars, never truncates phone).
 */
export function buildTournamentCheckInVietQrMemo(
  slug: string,
  fullName?: string | null,
  phone?: string | null
): string {
  const cleanSlug = stripVietnameseTonesClient(slug || 'giai')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 14) || 'giai';
  const cleanPhone = (phone || '').replace(/\D/g, '').slice(-10);
  const cleanName = stripVietnameseTonesClient(fullName || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');

  const prefix = `tour_${cleanSlug}_`;
  const phoneSuffix = cleanPhone ? `_${cleanPhone}` : '';
  const maxNameLen = Math.max(4, 50 - prefix.length - phoneSuffix.length);
  const shortName = (cleanName || 'vdv').slice(0, maxNameLen);

  return `${prefix}${shortName}${phoneSuffix}`.slice(0, 50);
}

export function buildCheckInVietQrUrl(
  amount: number,
  rawMemo: string
): {
  qrUrl: string;
  transferContent: string;
  bankName: string;
  accountNo: string;
  accountName: string;
} {
  const bankId = 'MB';
  const bankName = 'MB Bank (Military Commercial Joint Stock Bank)';
  const accountNo = '0002090671521';
  const accountName = 'HOANG QUOC DUY';
  const cleanMemo = stripVietnameseTonesClient(rawMemo)
    .replace(/[^a-zA-Z0-9_\s-]/g, '')
    .replace(/\s+/g, '_')
    .trim()
    .slice(0, 50);
  const transferContent = cleanMemo || 'tour_dva_lephi';
  const safeAmount = Math.max(0, Math.round(Number(amount) || 0));
  const qrUrl = `https://img.vietqr.io/image/${bankId}-${accountNo}-compact2.png?amount=${safeAmount}&addInfo=${encodeURIComponent(transferContent)}&accountName=${encodeURIComponent(accountName)}`;
  return { qrUrl, transferContent, bankName, accountNo, accountName };
}

export type TournamentMailTemplate = 'PRACTICE' | 'MATCH_DAY' | 'RESULT';
export interface TournamentAlertEmailInput {
  templateType: 'PRACTICE' | 'MATCH_DAY';
  fullName: string; teamName: string; jerseyNumber?: number | null; position: string;
  tournamentName: string; tournamentSlug: string;
  practiceDate?: string; practiceTime?: string; callTime?: string; tournamentHours?: string; venue?: string; note?: string | null;
}

export const TOURNAMENT_EMAIL_GATE_IMAGE = TRYOUT_COURT_GATE_IMAGE;
export const TOURNAMENT_EMAIL_VENUE_IMAGE = TRYOUT_COURT_GUIDE_IMAGE;
const DEFAULT_TOURNAMENT_VENUE = '155 Trường Chinh, Thanh Xuân, Hà Nội (Sân BTL Thông Tin / BTL Thong Tin Court)';
export const escEmailHtml = (v: unknown) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** Single source of truth for bilingual VI/EN PRACTICE & MATCH_DAY emails (Resend + Live Preview). */
export function buildTournamentAlertEmail(i: TournamentAlertEmailInput): { subject: string; html: string } {
  const isMatch = i.templateType === 'MATCH_DAY';
  const name = escEmailHtml(i.fullName || 'VĐV'), team = escEmailHtml(i.teamName || "DVA WOMEN'S"), jersey = i.jerseyNumber != null ? `#${escEmailHtml(i.jerseyNumber)}` : 'TBD', pos = escEmailHtml(i.position || '—'), tour = escEmailHtml(i.tournamentName);
  const slug = encodeURIComponent((i.tournamentSlug || 'womens-black-cat').trim());
  const scheduleUrl = `https://dva-volleyball-hanoi.com/tournaments/${slug}/schedule`, bracketUrl = `https://dva-volleyball-hanoi.com/tournaments/${slug}/bracket`;
  const venue = escEmailHtml((i.venue || '').trim() || DEFAULT_TOURNAMENT_VENUE);
  const note = (i.note || '').trim() ? escEmailHtml(i.note!.trim()).replace(/\r?\n/g, '<br/>') : '';
  const row = (l: string, v: string) => `<tr><td style="padding:8px 0;border-bottom:1px solid #1e293b;color:#94a3b8;width:40%;vertical-align:top;">${l}</td><td style="padding:8px 0;border-bottom:1px solid #1e293b;color:#f8fafc;text-align:right;">${v}</td></tr>`;
  const subject = isMatch ? `[DVA] Giờ có mặt & Link theo dõi giải / Match Day Call-Time — ${i.tournamentName}` : `[DVA] Lịch tập duyệt / Pre-Tournament Practice — ${i.tournamentName}`;
  const infoRows = isMatch
    ? row('Giờ có mặt / Call-time', `<strong style="color:#facc15;font-family:monospace;font-size:15px;">${escEmailHtml((i.callTime || '').trim() || '07:30')}</strong><br/><span style="color:#94a3b8;font-size:11px;font-style:italic;">có mặt sớm 30 phút để khởi động / arrive 30 mins early for warm-up</span>`) +
      row('Thời gian giải / Tournament Hours', `<strong style="color:#38bdf8;font-family:monospace;">${escEmailHtml((i.tournamentHours || '').trim() || '08:00 – 17:00')}</strong>`) +
      row('Địa điểm / Venue', venue) +
      row('Trang phục &amp; đồ dùng / What to bring', `Quần áo <strong style="color:#fff;">màu đen</strong> <span style="color:#94a3b8;font-style:italic;">(all-black outfit — đội chưa có đồng phục riêng)</span>, giày đánh trong nhà <span style="color:#94a3b8;font-style:italic;">(indoor court shoes)</span>, nước uống cá nhân <span style="color:#94a3b8;font-style:italic;">(personal water bottle)</span>.`)
    : row('Ngày tập / Date', `<strong style="color:#facc15;font-family:monospace;">${escEmailHtml(formatYmdToDdMmYyyy(i.practiceDate) || i.practiceDate || '—')}</strong>`) +
      row('Giờ tập / Time', `<strong style="color:#38bdf8;font-family:monospace;">${escEmailHtml((i.practiceTime || '').trim() || '18:00 – 20:00')}</strong>`) +
      row('Lưu ý giờ giấc / Arrival', `<strong style="color:#fb923c;">Có mặt sớm 15 phút</strong> để khởi động và ổn định đội hình<br/><span style="color:#94a3b8;font-size:11px;font-style:italic;">Please arrive 15 mins early for warm-up</span>`) +
      row('Địa điểm / Venue', venue) +
      row('Trang phục / Dress code', `Quần áo thể thao <strong style="color:#fff;">màu đen</strong> <span style="color:#94a3b8;font-style:italic;">(Please wear black sportswear / all-black outfit)</span>`);
  const noteBlock = note ? `<div style="margin-top:14px;padding:12px 14px;background:#172554;border:1px solid #1d4ed8;border-radius:12px;font-size:12.5px;color:#dbeafe;line-height:1.55;"><strong style="color:#93c5fd;display:block;margin-bottom:4px;">📌 Ghi chú / Note:</strong>${note}</div>` : '';
  const practiceGuide = isMatch
    ? ''
    : `<div style="margin-top:14px;padding:12px 14px;background:#0B0D12;border:1px solid #1E2533;border-radius:12px;font-size:12.5px;line-height:1.6;color:#cbd5e1;"><strong style="color:#fb923c;display:block;margin-bottom:4px;">📍 Hướng dẫn vào sân &amp; Đồ dùng / Venue Access &amp; Gear</strong><div><strong>Lối vào &amp; gửi xe:</strong> Vào cổng <strong>155 Trường Chinh</strong> (Khu Thể Thao / Nhà thi đấu BTL Thông Tin), gửi xe trong khuôn viên theo hướng dẫn bảo vệ rồi đi thẳng vào sân thảm Taraflex DVA.</div><div style="font-size:11.5px;color:#94a3b8;font-style:italic;margin-top:3px;"><strong>Access &amp; Parking:</strong> Enter Gate 155 Truong Chinh (BTL Thong Tin Complex), park inside per security guidance, then head straight into the indoor Taraflex court.</div><div style="margin-top:6px;"><strong>Đồ dùng / What to bring:</strong> Giày indoor <span style="color:#94a3b8;font-style:italic;">(indoor court shoes)</span>, nước uống cá nhân <span style="color:#94a3b8;font-style:italic;">(water bottle)</span>, bó gối nếu có <span style="color:#94a3b8;font-style:italic;">(knee pads)</span>.</div></div>`;
  const imgTile = (url: string, alt: string, caption: string) =>
    `<div style="display:inline-block;width:100%;max-width:254px;vertical-align:top;padding:5px;box-sizing:border-box;"><a href="${url}" target="_blank" style="display:block;text-decoration:none;"><img src="${url}" width="100%" alt="${alt}" style="width:100%;max-width:100%;height:auto;border-radius:10px;border:1px solid rgba(255,255,255,0.12);display:block;" /><div style="margin-top:6px;font-size:11px;line-height:1.4;color:#cbd5e1;text-align:center;">${caption}</div></a></div>`;
  const venuePhotosBlock = `<div style="margin-top:14px;padding:12px 10px 8px;background:#0B0D12;border:1px solid #1E2533;border-radius:12px;"><div style="font-size:12px;font-weight:800;color:#f8fafc;margin:0 4px 8px;">🖼️ Hình ảnh cổng vào &amp; sân / Gate &amp; Venue Guide</div><div style="text-align:center;font-size:0;">${imgTile(TOURNAMENT_EMAIL_GATE_IMAGE, 'Cổng vào 155 Trường Chinh', 'Cổng vào / Entrance Gate (155 Trường Chinh)')}${imgTile(TOURNAMENT_EMAIL_VENUE_IMAGE, 'Sân BTL Thông Tin', 'Sân thi đấu / Venue (Sân BTL Thông Tin)')}</div></div>`;
  const ctas = isMatch
    ? `<a href="${bracketUrl}" target="_blank" style="display:inline-block;margin:4px;padding:11px 18px;border-radius:10px;background:linear-gradient(135deg,#b91c1c,#f97316);color:#fff;font-weight:800;font-size:13px;text-decoration:none;">🏆 Bảng đấu / Live Bracket &amp; Standings</a><a href="${scheduleUrl}" target="_blank" style="display:inline-block;margin:4px;padding:11px 18px;border-radius:10px;background:#0f172a;border:1px solid #38bdf8;color:#7dd3fc;font-weight:800;font-size:13px;text-decoration:none;">📅 Lịch thi đấu / Match Schedule &amp; Results</a>`
    : `<a href="${TRYOUT_COURT_MAPS_URL}" target="_blank" style="display:inline-block;padding:11px 22px;border-radius:10px;background:linear-gradient(135deg,#b91c1c,#f97316);color:#fff;font-weight:800;font-size:13px;text-decoration:none;">🗺️ Chỉ đường đến sân / Open Google Maps</a>`;
  const captainPrompt = isMatch
    ? `Nếu có thắc mắc, đến muộn hoặc cần hỗ trợ khẩn cấp trong ngày thi đấu, vui lòng liên hệ Đội trưởng:<br/><span style="color:#94a3b8;font-style:italic;">Questions, running late, or need urgent support on match day? Please contact the Captain:</span>`
    : `Nếu có câu hỏi, đến muộn hoặc không thể tham gia, vui lòng liên hệ Đội trưởng:<br/><span style="color:#94a3b8;font-style:italic;">Questions, running late, or unable to attend? Please contact:</span>`;
  const captainBlock = `<div style="margin-top:14px;padding:12px 14px;background:rgba(249,115,22,0.08);border-left:3px solid #f97316;border-radius:10px;font-size:12px;line-height:1.55;color:#e2e8f0;"><div style="color:#cbd5e1;">${captainPrompt}</div><div style="margin-top:6px;font-size:13px;"><strong style="color:#fff;">Hoàng Quốc Duy</strong> <span style="color:#fb923c;">(Captain)</span> • Hotline / Zalo: <a href="tel:0768299329" style="color:#facc15;font-weight:800;font-family:monospace;text-decoration:none;">0768 299 329</a></div></div>`;
  return { subject, html: `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"/></head><body style="margin:0;padding:12px;background:#0B0D12;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#e2e8f0;"><div style="max-width:600px;margin:0 auto;background:#11151E;border:1px solid #1E2533;border-radius:16px;overflow:hidden;"><div style="background:linear-gradient(135deg,#991b1b,#ea580c);padding:16px 20px;text-align:center;"><div style="font-size:10px;font-weight:800;letter-spacing:1.8px;color:#ffedd5;text-transform:uppercase;">DVA VOLLEYBALL CLUB · HANOI</div><h2 style="margin:4px 0 2px;font-size:17px;color:#fff;">${isMatch ? '🏐 NGÀY THI ĐẤU / MATCH DAY CALL-TIME' : '🏐 LỊCH TẬP DUYỆT / PRE-TOURNAMENT PRACTICE'}</h2><div style="font-size:12px;color:#fed7aa;font-weight:700;">${tour}</div></div><div style="padding:16px 20px;font-size:13px;line-height:1.55;"><p style="margin:0 0 8px;color:#f8fafc;">Chào <strong>${name}</strong> / Hi <strong>${name}</strong>,</p><p style="margin:0 0 12px;color:#cbd5e1;">Đội <strong style="color:#fb923c;">${team}</strong> · Số áo <strong style="color:#facc15;font-family:monospace;">${jersey}</strong> · Vị trí <strong style="color:#38bdf8;">${pos}</strong>.<br/><span style="font-size:11.5px;color:#94a3b8;font-style:italic;">Team <strong>${team}</strong> · Jersey <strong>${jersey}</strong> · Position <strong>${pos}</strong>.</span></p><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#0B0D12;border:1px solid #1E2533;border-radius:12px;padding:4px 14px;font-size:12.5px;">${infoRows}</table>${noteBlock}${practiceGuide}${venuePhotosBlock}<div style="margin-top:16px;text-align:center;">${ctas}</div>${captainBlock}<div style="margin-top:14px;padding-top:10px;border-top:1px solid #1E2533;font-size:11px;color:#64748b;text-align:center;">DVA Volleyball Club · Hanoi • Hotline/Zalo: 0768 299 329</div></div></div></body></html>` };
}

/** Returns minimum required female athletes per team for a Mixed tournament (0 when not required). */
export function getRequiredFemalesPerTeam(t?: {
  genderRestriction?: string | null;
  minFemalePerTeam?: number | null;
} | null): number {
  if (!t) return 0;
  const explicit = Math.max(0, Math.floor(Number(t.minFemalePerTeam) || 0));
  if (explicit > 0) return explicit;
  return String(t.genderRestriction || '').trim().toUpperCase() === 'MIXED' ? 1 : 0;
}

/** Counts non-rejected female athletes on a tournament team roster. */
export function countEligibleFemalePlayers(
  players: Array<{ gender?: string | null; eligibilityStatus?: string | null }>
): number {
  return players.filter(
    (p) => p.eligibilityStatus !== 'REJECTED' && String(p.gender || '').trim().toUpperCase() === 'FEMALE'
  ).length;
}

/** Resolves knockout progression mode ('TOP8_QF' default vs 'TOP4_SF' direct semifinals). */
export function getTournamentKnockoutFormat(t?: {
  rulesExtraConfig?: { knockoutFormat?: string | null } | null;
} | null): 'TOP8_QF' | 'TOP4_SF' {
  return t?.rulesExtraConfig?.knockoutFormat === 'TOP4_SF' ? 'TOP4_SF' : 'TOP8_QF';
}

export interface SetFormatDescriptor {
  code: string;
  shortBadgeEn: string;
  shortBadgeVi: string;
  setsSummaryEn: string;
  setsSummaryVi: string;
  pointsRuleEn: string;
  pointsRuleVi: string;
  winByTwoEn: string;
  winByTwoVi: string;
  poolScoringEn: string;
  poolScoringVi: string;
}

/** Pure bilingual descriptor synchronized 100% with `computeSetTotals` & `computePoolStandings` (Wins -> Set ± -> Pt ± -> H2H). */
export function describeTournamentSetFormat(rawFormat?: string | null): SetFormatDescriptor {
  const trimmed = String(rawFormat || 'BO3').trim() || 'BO3';
  const upper = trimmed.toUpperCase();

  if (upper === 'BO3') {
    return {
      code: 'BO3',
      shortBadgeEn: 'BO3 · 25–25–15 (win by 2)',
      shortBadgeVi: 'BO3 · 25–25–15 (cách 2đ)',
      setsSummaryEn: 'Best of 3 Sets (win 2 of 3 sets)',
      setsSummaryVi: 'Đấu 3 thắng 2 set (Best of 3)',
      pointsRuleEn: 'Sets 1 & 2 to 25 pts · Deciding Set 3 to 15 pts — must lead by 2 points to win each set',
      pointsRuleVi: 'Set 1 & 2 đánh tới 25 điểm · Set 3 quyết định tới 15 điểm — phải cách biệt 2 điểm mới là đội thắng',
      winByTwoEn: 'Must win by a 2-point margin (no sudden-death cap; play continues at 24–24 or 14–14 until +2)',
      winByTwoVi: 'Phải cách biệt 2 điểm mới thắng set (không đánh chạm trần; nếu 24–24 hoặc 14–14 sẽ đánh tiếp tới khi hơn 2 điểm)',
      poolScoringEn: 'Ranked by Match Wins (2–0 or 2–1), then Set Diff (Set ±) and Point Diff (Pt ±)',
      poolScoringVi: 'Xếp hạng theo Số trận thắng (2–0 hoặc 2–1), sau đó xét Hiệu số Set (Set ±) và Hiệu số Điểm (Pt ±)',
    };
  }

  if (upper === 'BO2') {
    return {
      code: 'BO2',
      shortBadgeEn: '2 Sets · 25–25 (win by 2)',
      shortBadgeVi: '2 Set · 25–25 (cách 2đ)',
      setsSummaryEn: 'Fixed 2 Sets (both sets played)',
      setsSummaryVi: 'Đấu cố định 2 set',
      pointsRuleEn: 'Both sets to 25 pts, must win by 2 points (1–1 draw possible in Group Stage)',
      pointsRuleVi: 'Mỗi set đánh tới 25 điểm, phải cách biệt 2 điểm mới thắng set (vòng bảng có thể hòa 1–1)',
      winByTwoEn: 'Must win by a 2-point margin (no upper point cap)',
      winByTwoVi: 'Phải cách biệt 2 điểm mới thắng set (không giới hạn điểm trần)',
      poolScoringEn: '2–0 Win · 1–1 Draw · 0–2 Loss — ranked by Match Wins, Set Diff (Set ±), and Point Diff (Pt ±)',
      poolScoringVi: 'Thắng 2–0 · Hòa 1–1 · Thua 0–2 — xếp hạng theo Số trận thắng, Hiệu số Set (Set ±) và Hiệu số Điểm (Pt ±)',
    };
  }

  if (upper === 'BO1_31' || upper === 'BO1_25') {
    const pts = upper === 'BO1_31' ? 31 : 25;
    return {
      code: upper,
      shortBadgeEn: `1 Set · ${pts} pts (win by 2)`,
      shortBadgeVi: `1 Set · ${pts}đ cách 2`,
      setsSummaryEn: 'Single Set Match (1 set)',
      setsSummaryVi: 'Đấu 1 set duy nhất',
      pointsRuleEn: `Play to ${pts} points, must win by 2 points (no point cap)`,
      pointsRuleVi: `Đánh chạm ${pts} cách 2 điểm (phải hơn tối thiểu 2 điểm mới thắng, không giới hạn điểm trần)`,
      winByTwoEn: `Win by 2 clear points (e.g. ${pts}–${pts - 2}, ${pts + 1}–${pts - 1}; no point cap)`,
      winByTwoVi: `Phải cách biệt 2 điểm mới thắng (VD: ${pts}–${pts - 2}, ${pts + 1}–${pts - 1}; không giới hạn điểm trần)`,
      poolScoringEn: '1–0 Win / 0–1 Loss — ranked by Match Wins (W), Set Diff (Set ±), and Point Diff (Pt ±)',
      poolScoringVi: 'Tính trận Thắng 1–0 / Thua 0–1 — xếp hạng theo Số trận thắng (W), Hiệu số Set (Set ±) và Hiệu số Điểm (Pt ±)',
    };
  }

  return {
    code: trimmed,
    shortBadgeEn: trimmed,
    shortBadgeVi: trimmed,
    setsSummaryEn: trimmed,
    setsSummaryVi: trimmed,
    pointsRuleEn: `${trimmed} — must lead by 2 points to win`,
    pointsRuleVi: `${trimmed} — phải cách biệt 2 điểm mới là đội thắng`,
    winByTwoEn: 'Must win by a 2-point margin unless stated otherwise in official rules',
    winByTwoVi: 'Phải cách biệt 2 điểm mới là đội thắng theo quy chuẩn giải đấu',
    poolScoringEn: 'Ranked by Match Wins (W) → Set Diff (Set ±) → Point Diff (Pt ±) → Head-to-Head (H2H)',
    poolScoringVi: 'Xếp hạng theo Số trận thắng (W) → Hiệu số Set (Set ±) → Hiệu số Điểm (Pt ±) → Đối đầu (H2H)',
  };
}
