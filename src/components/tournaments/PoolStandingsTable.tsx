import React from 'react';
import { TournamentStandingRow, TournamentTeam } from '../../types';
import { TeamLogoBadge } from './TeamLogoBadge';
import { useTournamentLang } from './TournamentLangContext';

interface PoolStandingsTableProps {
  title: string;
  subtitle?: string;
  rows: TournamentStandingRow[];
  teamMap: Map<string, TournamentTeam>;
  onSelectTeam?: (team: TournamentTeam) => void;
  compact?: boolean;
}

/** Shared Pool Standings table synchronized with `computePoolStandings` (Wins -> Set ± -> Pt ± -> H2H). */
export const PoolStandingsTable: React.FC<PoolStandingsTableProps> = ({
  title,
  subtitle,
  rows,
  teamMap,
  onSelectTeam,
  compact = false,
}) => {
  const { tr } = useTournamentLang();
  const hasDraws = rows.some((r) => r.draws > 0);
  const resolvedSubtitle =
    subtitle ?? tr(`${rows.length || 4} Đội · Vòng tròn 1 lượt`, `${rows.length || 4} Teams · Round Robin`);

  return (
    <div className="dva-glass-panel rounded-3xl overflow-hidden">
      <div
        className={`${
          compact ? 'px-4 py-2.5' : 'px-5 py-3.5'
        } bg-white/[0.03] border-b border-white/10 flex items-center justify-between gap-2`}
      >
        <h4 className="font-heading font-black text-sm text-white uppercase tracking-wider">{title}</h4>
        <span className="text-[10px] font-mono text-slate-400">{resolvedSubtitle}</span>
      </div>
      {rows.length === 0 ? (
        <div className="p-6 text-center text-xs text-slate-500">
          {tr('Chờ bốc thăm chia bảng.', 'Teams pending draw assignment.')}
        </div>
      ) : (
        <div className="overflow-x-auto no-scrollbar">
          <table className="w-full text-xs text-left">
            <thead className="bg-transparent">
              <tr className="text-[10px] uppercase tracking-wider text-slate-400 border-b border-white/[0.08] bg-transparent">
                <th className={compact ? 'py-2 px-3' : 'py-2.5 px-3'}>#</th>
                <th className={compact ? 'py-2 px-3' : 'py-2.5 px-3'}>{tr('Đội', 'Team')}</th>
                <th className={compact ? 'py-2 px-2 text-center' : 'py-2.5 px-2 text-center'}>{tr('Trận', 'P')}</th>
                <th className={compact ? 'py-2 px-2 text-center' : 'py-2.5 px-2 text-center'}>
                  {hasDraws ? tr('T-H-B', 'W-D-L') : tr('T-B', 'W-L')}
                </th>
                <th className={compact ? 'py-2 px-2 text-center' : 'py-2.5 px-2 text-center'}>Sets</th>
                <th className={compact ? 'py-2 px-2 text-center' : 'py-2.5 px-2 text-center'}>Set ±</th>
                <th className={compact ? 'py-2 px-3 text-right' : 'py-2.5 px-3 text-right'}>{tr('Điểm ±', 'Pt ±')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] bg-transparent">
              {rows.map((r) => {
                const tm = teamMap.get(r.teamId);
                return (
                  <tr key={r.teamId} className="bg-transparent hover:bg-white/[0.05] transition-colors">
                    <td className={`${compact ? 'py-2 px-3' : 'py-3 px-3'} font-mono font-black text-[#F97316]`}>
                      {r.rank}
                    </td>
                    <td className={compact ? 'py-2 px-3' : 'py-3 px-3'}>
                      <button
                        type="button"
                        disabled={!tm || !onSelectTeam}
                        onClick={() => tm && onSelectTeam?.(tm)}
                        className="flex items-center gap-2.5 text-left group cursor-pointer disabled:cursor-default"
                      >
                        <TeamLogoBadge
                          logoUrl={r.logoUrl}
                          name={r.teamName}
                          shortName={r.shortName}
                          sizeClass={compact ? 'w-7 h-7' : 'w-8 h-8'}
                          imgWidth={160}
                        />
                        <span className="font-bold text-white group-hover:text-orange-400 transition-colors">
                          {r.teamName}
                        </span>
                      </button>
                    </td>
                    <td className={`${compact ? 'py-2 px-2' : 'py-3 px-2'} text-center font-mono text-slate-400`}>
                      {r.played}
                    </td>
                    <td className={`${compact ? 'py-2 px-2' : 'py-3 px-2'} text-center font-mono text-slate-200 font-bold`}>
                      {hasDraws ? `${r.wins}-${r.draws}-${r.losses}` : `${r.wins}-${r.losses}`}
                    </td>
                    <td className={`${compact ? 'py-2 px-2' : 'py-3 px-2'} text-center font-mono text-slate-300`}>
                      {r.setsWon}:{r.setsLost}
                    </td>
                    <td className={`${compact ? 'py-2 px-2' : 'py-3 px-2'} text-center font-mono font-bold text-[#FACC15]`}>
                      {r.setsWon - r.setsLost > 0 ? `+${r.setsWon - r.setsLost}` : r.setsWon - r.setsLost}
                    </td>
                    <td className={`${compact ? 'py-2 px-3' : 'py-3 px-3'} text-right font-mono text-slate-300`}>
                      {r.pointsFor - r.pointsAgainst > 0
                        ? `+${r.pointsFor - r.pointsAgainst}`
                        : r.pointsFor - r.pointsAgainst}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="px-4 py-2 border-t border-white/[0.06] text-[10px] text-slate-400">
            {tr('Thứ tự xếp hạng:', 'Tie-breaker:')}{' '}
            <strong className="text-slate-300">
              {tr(
                'Số trận thắng (W) → Hiệu số Set (Set ±) → Hiệu số Điểm (Pt ±) → Đối đầu trực tiếp (H2H)',
                'Match Wins (W) → Set Diff (Set ±) → Point Diff (Pt ±) → Head-to-Head (H2H)'
              )}
            </strong>
          </div>
        </div>
      )}
    </div>
  );
};
