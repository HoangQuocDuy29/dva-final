import React, { useMemo, useState } from 'react';
import { Calendar, Instagram, Search, Shield, Trophy, UserPlus, Users } from 'lucide-react';
import {
  POSITION_LABELS,
  TOURNAMENT_AWARD_LABELS,
  Tournament,
  TournamentIndividualAward,
  TournamentPlayer,
  TournamentTeam,
  countryCodeToFlagEmoji,
} from '../../types';
import {
  computePoolStandings,
  countEligibleFemalePlayers,
  getRequiredFemalesPerTeam,
} from '../../shared/tournaments';
import { optimizeCloudinaryUrl } from '../../utils/cloudinary';
import { TeamLogoBadge } from './TeamLogoBadge';
import { useTournamentLang } from './TournamentLangContext';

interface TournamentTeamsRostersViewProps {
  tournament: Tournament;
  onSelectTeam?: (team: TournamentTeam) => void;
  onOpenRegister?: () => void;
}

const cleanIgHandle = (raw?: string | null) =>
  raw && raw !== 'None'
    ? raw.replace(/^@+/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/\/.*$/, '').trim()
    : '';

export const TournamentTeamsRostersView: React.FC<TournamentTeamsRostersViewProps> = ({
  tournament,
  onSelectTeam,
  onOpenRegister,
}) => {
  const { tr } = useTournamentLang();
  const [poolFilter, setPoolFilter] = useState<'ALL' | 'A' | 'B'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const maxSquadSize = Math.max(6, Number(tournament.maxSquadSize) || 14);
  const maxTeams = Math.max(2, Number(tournament.maxTeams) || 8);
  const requiredFemales = getRequiredFemalesPerTeam(tournament);

  // Public-safe roster grouped by team (non-rejected players only; zero PII / inviteCode)
  const rosterByTeamId = useMemo(() => {
    const map = new Map<string, TournamentPlayer[]>(tournament.teams.map((tm) => [tm.id, []]));
    for (const pl of tournament.players) {
      if (pl.eligibilityStatus === 'REJECTED') continue;
      const list = map.get(pl.teamId);
      if (list) list.push(pl);
      else map.set(pl.teamId, [pl]);
    }
    for (const list of map.values()) {
      list.sort((a, b) => Number(b.isCaptain) - Number(a.isCaptain) || a.jerseyNumber - b.jerseyNumber);
    }
    return map;
  }, [tournament.teams, tournament.players]);

  const totalPublicAthletes = useMemo(
    () => tournament.teams.reduce((sum, tm) => sum + (rosterByTeamId.get(tm.id)?.length || 0), 0),
    [tournament.teams, rosterByTeamId]
  );

  const hasPools = useMemo(
    () => tournament.teams.some((tm) => ['A', 'B'].includes(String(tm.pool || '').toUpperCase())),
    [tournament.teams]
  );

  const standingsRankMap = useMemo(() => {
    const out = new Map<string, string>();
    for (const poolKey of ['A', 'B'] as const) {
      for (const r of computePoolStandings(tournament.teams, tournament.matches, poolKey)) {
        if (r.played > 0) out.set(r.teamId, `#${r.rank} ${tr('Bảng', 'Pool')} ${poolKey} (${r.wins}W-${r.losses}L)`);
      }
    }
    return out;
  }, [tournament.teams, tournament.matches, tr]);

  const filteredTeams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tournament.teams.filter((tm) => {
      if (poolFilter !== 'ALL' && String(tm.pool || '').toUpperCase() !== poolFilter) return false;
      if (!q) return true;
      const matchTeam =
        tm.name.toLowerCase().includes(q) ||
        (tm.shortName || '').toLowerCase().includes(q) ||
        (tm.schoolName || '').toLowerCase().includes(q);
      if (matchTeam) return true;
      return (rosterByTeamId.get(tm.id) || []).some(
        (pl) =>
          pl.fullName.toLowerCase().includes(q) ||
          String(pl.jerseyNumber) === q.replace(/^#/, '') ||
          pl.position.toLowerCase() === q
      );
    });
  }, [tournament.teams, poolFilter, searchQuery, rosterByTeamId]);

  const canRegister =
    tournament.mode === 'HOSTED' &&
    tournament.status === 'UPCOMING' &&
    tournament.isRegistrationOpen &&
    !tournament.isRosterLocked;

  if (tournament.teams.length === 0) {
    return (
      <div className="rounded-2xl sm:rounded-3xl bg-white/[0.03] border border-white/[0.08] p-8 sm:p-12 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-[#38BDF8]/10 border border-[#38BDF8]/30 flex items-center justify-center mx-auto text-[#38BDF8]">
          <Users className="w-7 h-7" />
        </div>
        <div className="space-y-1.5 max-w-md mx-auto">
          <h3 className="font-heading font-black text-lg sm:text-xl text-white">
            {tr('Đang Cập Nhật Danh Sách Đội & VĐV', 'Teams & Squad Rosters Pending')}
          </h3>
          <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
            {tr(
              'Đang cập nhật danh sách các đội tham dự và vận động viên chính thức của giải đấu.',
              'Participating teams and verified squad rosters are currently being updated.'
            )}
          </p>
        </div>
        {canRegister && onOpenRegister && (
          <button
            type="button"
            onClick={onOpenRegister}
            className="min-h-[42px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#8B0000] to-[#F97316] hover:brightness-110 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>{tr('Đăng ký Đội ngay', 'Register Your Team')}</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header & Filter Bar */}
      <div className="rounded-2xl sm:rounded-3xl bg-white/[0.03] border border-white/[0.08] p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Users className="w-5 h-5 text-[#38BDF8] shrink-0" />
            <h2 className="font-heading font-black text-lg sm:text-xl text-white">
              {tr('Danh Sách Đội & Vận Động Viên', 'Teams & Squad Rosters')}
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-white/[0.06] border border-white/10 font-mono text-[11px] font-bold text-orange-300">
              {tournament.teams.length} / {maxTeams} {tr('Đội', 'Teams')}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-sky-500/10 border border-sky-500/25 font-mono text-[11px] font-bold text-sky-300">
              {totalPublicAthletes} {tr('VĐV', 'Athletes')}
            </span>
          </div>
          <p className="text-xs text-slate-400">
            {tr(
              'Danh sách các đội tham dự và đội hình VĐV công khai (thông tin liên hệ cá nhân được bảo mật).',
              'Official participating teams & verified public squad lineups (private contact details are protected).'
            )}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          {hasPools && (
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0B0F19] border border-white/10 self-start sm:self-auto">
              {(['ALL', 'A', 'B'] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPoolFilter(key)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    poolFilter === key ? 'bg-gradient-to-r from-[#8B0000] to-[#F97316] text-white shadow' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {key === 'ALL' ? tr('Tất cả Bảng', 'All Pools') : `${tr('Bảng', 'Pool')} ${key}`}
                </button>
              ))}
            </div>
          )}

          {tournament.teams.length > 1 && (
            <div className="relative min-w-0 sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={tr('Tìm đội hoặc tên VĐV...', 'Search team or athlete...')}
                className="w-full min-h-[38px] pl-8 pr-3 py-1.5 rounded-xl bg-[#0B0F19] border border-white/10 text-xs text-white placeholder:text-slate-500"
              />
            </div>
          )}
        </div>
      </div>

      {/* Team Cards Grid */}
      {filteredTeams.length === 0 ? (
        <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-8 text-center text-xs text-slate-400">
          {tr('Không tìm thấy đội hoặc VĐV phù hợp.', 'No teams or athletes matched your filter.')}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 items-start">
          {filteredTeams.map((tm) => {
            const roster = rosterByTeamId.get(tm.id) || [];
            const femaleCount = countEligibleFemalePlayers(roster);
            const missingFemales = Math.max(0, requiredFemales - femaleCount);
            const poolUpper = String(tm.pool || '').toUpperCase();
            const liveStandingBadge = standingsRankMap.get(tm.id);
            const podiumBadge =
              tm.finalRank === 1 ? tr('🏆 Vô địch (Hạng 1)', '🏆 Champion (1st)')
                : tm.finalRank === 2 ? tr('🥈 Á quân (Hạng 2)', '🥈 Runner-Up (2nd)')
                : tm.finalRank === 3 ? tr('🥉 Hạng Ba', '🥉 3rd Place')
                : null;

            return (
              <article key={tm.id} className="rounded-2xl bg-white/[0.03] border border-white/[0.08] overflow-hidden flex flex-col">
                <div className="p-4 sm:p-5 bg-white/[0.02] border-b border-white/[0.08] flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <TeamLogoBadge logoUrl={tm.logoUrl} name={tm.name} shortName={tm.shortName} sizeClass="w-12 h-12 sm:w-14 sm:h-14" imgWidth={160} />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="font-heading font-black text-base sm:text-lg text-white leading-tight break-words">{tm.name}</h3>
                        {tm.shortName && <span className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/10 font-mono text-[10px] font-bold text-slate-300">{tm.shortName}</span>}
                        {tm.isDvaTeam && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-red-600/20 text-red-300 border border-red-500/40 inline-flex items-center gap-1">
                            <Shield className="w-2.5 h-2.5" /><span>DVA</span>
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className={`px-2 py-0.5 rounded-md font-mono font-bold border ${
                          poolUpper === 'A' ? 'bg-orange-500/15 text-orange-300 border-orange-500/35'
                            : poolUpper === 'B' ? 'bg-sky-500/15 text-sky-300 border-sky-500/35'
                            : 'bg-white/[0.05] border-white/10 text-slate-400 font-medium'
                        }`}>
                          {poolUpper ? `${tr('Bảng', 'Pool')} ${poolUpper}` : tr('Chờ bốc thăm', 'Pool TBD')}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/10 font-mono text-slate-200 font-semibold">
                          {roster.length} / {maxSquadSize} {tr('VĐV', 'Athletes')}
                        </span>
                        {podiumBadge && <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/40 text-amber-200 font-bold">{podiumBadge}</span>}
                        {!podiumBadge && liveStandingBadge && (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 font-mono text-[10px] font-bold inline-flex items-center gap-1">
                            <Trophy className="w-3 h-3" /><span>{liveStandingBadge}</span>
                          </span>
                        )}
                        {requiredFemales > 0 && roster.length > 0 && (
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                            missingFemales === 0 ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35' : 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                          }`}>
                            {missingFemales === 0 ? tr(`${femaleCount} Nữ`, `${femaleCount} Female`) : tr(`Thiếu ${missingFemales} Nữ`, `Needs ${missingFemales} Female`)}
                          </span>
                        )}
                      </div>

                      {(tm.schoolName || tm.captainName) && (
                        <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                          {tm.schoolName && <span className="text-sky-300 font-medium">{tm.schoolName}</span>}
                          {tm.captainName && <span>{tr('Đội trưởng', 'Captain')}: <strong className="text-slate-200">{tm.captainName}</strong></span>}
                        </div>
                      )}
                    </div>
                  </div>

                  {onSelectTeam && (
                    <button
                      type="button"
                      onClick={() => onSelectTeam(tm)}
                      className="shrink-0 px-2.5 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-[11px] font-bold text-slate-300 hover:text-white inline-flex items-center gap-1 transition-colors cursor-pointer"
                      title={tr('Xem lịch sử trận đấu của đội', 'Inspect team match schedule & results')}
                    >
                      <Calendar className="w-3 h-3 text-[#F97316]" />
                      <span className="hidden sm:inline">{tr('Trận đấu', 'Matches')}</span>
                    </button>
                  )}
                </div>

                {/* Public Squad Roster (strictly zero PII / zero inviteCode) */}
                <div className="p-3.5 sm:p-4 flex-1">
                  {roster.length === 0 ? (
                    <div className="rounded-xl bg-white/[0.02] border border-dashed border-white/10 py-6 px-4 text-center space-y-1">
                      <p className="text-xs font-semibold text-slate-300">{tr('Đang cập nhật danh sách VĐV', 'Squad roster pending update')}</p>
                      <p className="text-[11px] text-slate-500">{tr('Danh sách thành viên của đội đang được đội trưởng cập nhật.', 'Squad roster is currently being updated by the team captain.')}</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {roster.map((pl) => {
                        const igHandle = cleanIgHandle(pl.instagram);
                        return (
                          <div
                            key={pl.id}
                            className={`px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2.5 ${
                              pl.awards.length > 0 ? 'bg-amber-950/15 border-amber-500/35' : 'bg-white/[0.025] border-white/[0.07]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                              {pl.avatarUrl ? (
                                <img src={optimizeCloudinaryUrl(pl.avatarUrl, 'thumb')} alt={pl.fullName} loading="lazy" decoding="async" className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl object-cover object-top border border-white/15 shrink-0" />
                              ) : (
                                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#0B0F19] border border-white/10 flex items-center justify-center font-athletic font-black text-xs sm:text-sm text-orange-400 shrink-0">
                                  #{pl.jerseyNumber}
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="font-bold text-xs sm:text-sm text-white flex flex-wrap items-center gap-1.5">
                                  <span className="truncate max-w-[180px] sm:max-w-[240px]">{pl.fullName}</span>
                                  {pl.isCaptain && <span title="Team Captain" className="px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 text-[9px] font-black uppercase leading-none">C</span>}
                                  {pl.awards.map((aw) => (
                                    <span key={aw} className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-black bg-[#FACC15]/15 border border-[#FACC15]/50 text-[#FACC15]">
                                      <span>{aw === 'MVP' ? '🏆' : '⭐'}</span>
                                      <span>{TOURNAMENT_AWARD_LABELS[aw as TournamentIndividualAward] || aw}</span>
                                    </span>
                                  ))}
                                </div>
                                <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-0.5">
                                  <span className="font-mono font-bold text-orange-400">#{pl.jerseyNumber}</span>
                                  <span>·</span>
                                  <span className="text-slate-200 font-medium">{POSITION_LABELS[pl.position]?.nameEn || pl.position}</span>
                                  {pl.height ? <span>· {pl.height}cm</span> : null}
                                  {pl.schoolName ? <span className="text-sky-300 truncate max-w-[150px]">· {pl.schoolName}</span> : null}
                                  {igHandle ? (
                                    <a href={`https://instagram.com/${encodeURIComponent(igHandle)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 text-pink-300 hover:text-pink-200 transition-colors">
                                      <Instagram className="w-2.5 h-2.5 shrink-0" /><span>@{igHandle}</span>
                                    </a>
                                  ) : null}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="px-2 py-0.5 rounded-md bg-orange-500/10 border border-orange-400/25 font-mono text-[10px] font-bold text-orange-300">{pl.position}</span>
                              {pl.countryCode && (
                                <span title={pl.countryCode} className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.05] border border-white/10 text-[10px] font-medium text-slate-200 select-none">
                                  <span className="leading-none">{pl.countryFlag || countryCodeToFlagEmoji(pl.countryCode)}</span>
                                  <span>{pl.countryCode}</span>
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
