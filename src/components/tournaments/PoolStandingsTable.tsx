import React from 'react';
import { TournamentStandingRow, TournamentTeam } from '../../types';
import { TeamLogoBadge } from './TeamLogoBadge';

interface PoolStandingsTableProps {
  title: string;
  subtitle?: string;
  rows: TournamentStandingRow[];
  teamMap: Map<string, TournamentTeam>;
  onSelectTeam?: (team: TournamentTeam) => void;
  compact?: boolean;
}

/** Shared FIVB Pool Standings table (1–4 ranking) reused across Bracket and Schedule tabs. */
export const PoolStandingsTable: React.FC<PoolStandingsTableProps> = ({
  title,
  subtitle = '4 Teams · Round Robin',
  rows,
  teamMap,
  onSelectTeam,
  compact = false,
}) => (
  <div className="dva-glass-panel rounded-3xl overflow-hidden">
    <div
      className={`${
        compact ? 'px-4 py-2.5' : 'px-5 py-3.5'
      } bg-white/[0.03] border-b border-white/10 flex items-center justify-between gap-2`}
    >
      <h4 className="font-heading font-black text-sm text-white uppercase tracking-wider">{title}</h4>
      <span className="text-[10px] font-mono text-slate-400">{subtitle}</span>
    </div>
    {rows.length === 0 ? (
      <div className="p-6 text-center text-xs text-slate-500">Teams pending draw assignment.</div>
    ) : (
      <div className="overflow-x-auto no-scrollbar">
        <table className="w-full text-xs text-left">
          <thead className="bg-transparent">
            <tr className="text-[10px] uppercase tracking-wider text-slate-400 border-b border-white/[0.08] bg-transparent">
              <th className={compact ? 'py-2 px-3' : 'py-2.5 px-3'}>#</th>
              <th className={compact ? 'py-2 px-3' : 'py-2.5 px-3'}>Team</th>
              <th className={compact ? 'py-2 px-2 text-center' : 'py-2.5 px-2 text-center'}>P</th>
              <th className={compact ? 'py-2 px-2 text-center' : 'py-2.5 px-2 text-center'}>W-L</th>
              <th className={compact ? 'py-2 px-2 text-center' : 'py-2.5 px-2 text-center'}>Sets</th>
              <th className={compact ? 'py-2 px-2 text-center' : 'py-2.5 px-2 text-center'}>Set ±</th>
              <th className={compact ? 'py-2 px-3 text-right' : 'py-2.5 px-3 text-right'}>Pt ±</th>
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
                    {r.wins}-{r.losses}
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
          Tie-breaker: <strong className="text-slate-300">Match Wins → Set Diff → Point Diff → Head-to-Head</strong>
        </div>
      </div>
    )}
  </div>
);
