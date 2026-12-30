import React, { useEffect, useState } from 'react';
import { Check, Download, Image as ImageIcon, Loader2, ShieldCheck, Users } from 'lucide-react';
import { Player, PublicCheckInAttendee, Tournament, TournamentCheckInPublicResponse, VolleyballPosition } from '../../types';
import { authService, tournamentService } from '../../services/api';
import { POSITION_QUOTA_ORDER } from '../../shared/tournaments';
import {
  copyLineupPosterToClipboard,
  downloadLineupPosterPng,
  resolveDvaTeamInfoForTournament,
} from '../../utils/generateLineupPoster';
import { PlayerCard } from '../players/PlayerCard';
import { useTournamentLang } from './TournamentLangContext';

const POS_META: Record<VolleyballPosition, { name: string; badge: string }> = {
  OH: { name: 'Outside Hitter', badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  MB: { name: 'Middle Blocker', badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  OP: { name: 'Opposite Hitter', badge: 'bg-orange-500/15 text-orange-300 border-orange-500/30' },
  S: { name: 'Setter', badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  L: { name: 'Libero', badge: 'bg-purple-500/15 text-purple-300 border-purple-500/30' },
};

const toRosterPlayer = (p: PublicCheckInAttendee): Player => ({
  id: p.id, fullName: p.fullName, jerseyNumber: p.jerseyNumber ?? 0, position: p.position,
  level: p.level || 'SENIOR', height: p.height ?? 0, weight: 0,
  spikeTouch: p.spikeTouch ?? 0, blockTouch: p.blockTouch ?? 0,
  bornYear: p.birthYear ?? undefined, gender: p.gender ?? null, skillRank: p.skillRank ?? null,
  avatarUrl: p.avatarUrl || '', hometownCountry: p.hometownCountry || '',
  countryName: p.countryName || (p.isGuest ? 'Guest Player' : 'Vietnam'),
  countryCode: p.countryCode || 'VN', countryFlag: p.countryFlag || undefined,
  joinedYear: p.joinedYear ?? new Date().getFullYear(), bio: p.bio || '', isCaptain: Boolean(p.isCaptain),
});

export const TournamentOfficialRosterView: React.FC<{ tournament: Tournament }> = ({ tournament }) => {
  const { tr } = useTournamentLang();
  const [data, setData] = useState<TournamentCheckInPublicResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [posterBusy, setPosterBusy] = useState<'copy' | 'download' | null>(null);
  const [posterCopied, setPosterCopied] = useState(false);
  const [posterNotice, setPosterNotice] = useState<string | null>(null);

  const isSuperAdmin = authService.hasToken() && authService.getCurrentUser().role === 'SUPERADMIN';

  useEffect(() => {
    let active = true;
    setLoading(true);
    tournamentService.getPublicCheckIn(tournament.slug).then((r) => active && setData(r)).catch(() => active && setData(null)).finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [tournament.slug]);

  if (loading && !data) return <div className="rounded-2xl bg-white/[0.03] backdrop-blur-md border border-white/[0.08] p-10 text-center space-y-2"><Loader2 className="w-6 h-6 text-[#F97316] animate-spin mx-auto" /><p className="text-xs text-slate-400">{tr('Đang tải danh sách đội hình chính thức...', 'Loading official tournament roster...')}</p></div>;

  const selected = data?.officialRoster || [];
  const reserves = data?.reserveRoster || [];
  const totalQuota = data?.totals.totalQuota || 0;
  const gridCls = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4';
  const byPos = Object.fromEntries(POSITION_QUOTA_ORDER.map((pos) => [pos, selected.filter((p) => p.position === pos)])) as Record<VolleyballPosition, PublicCheckInAttendee[]>;

  const handlePoster = async (downloadOnly = false) => {
    if (!selected.length || posterBusy) return;
    const { teamName, teamLogoUrl } = resolveDvaTeamInfoForTournament(tournament);
    setPosterBusy(downloadOnly ? 'download' : 'copy');
    const flash = (msg: string) => { setPosterNotice(msg); window.setTimeout(() => setPosterNotice((p) => (p === msg ? null : p)), 3800); };
    try {
      if (downloadOnly) {
        const res = await downloadLineupPosterPng(tournament, teamName, selected, { teamLogoUrl });
        flash(`Downloaded ${res.filename}.`);
      } else {
        const res = await copyLineupPosterToClipboard(tournament, teamName, selected, { teamLogoUrl });
        setPosterCopied(true);
        window.setTimeout(() => setPosterCopied(false), 2400);
        flash(res.mode === 'copied' ? 'Lineup poster (2160×2700 Retina) copied to clipboard.' : `Clipboard image unavailable — downloaded ${res.filename}.`);
      }
    } catch { flash('Unable to generate lineup poster.'); } finally { setPosterBusy(null); }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white/[0.03] backdrop-blur-md border border-white/[0.08] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5"><ShieldCheck className="w-5 h-5 text-[#F97316] shrink-0" /><h2 className="font-heading font-black text-base sm:text-lg text-white">{tr('Đội Hình Chính Thức', 'Official Roster')}</h2><span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 font-mono text-xs font-bold text-emerald-300 tabular-nums">{selected.length}{totalQuota > 0 ? ` / ${totalQuota}` : ''} {tr('Đã chọn', 'Selected')}</span></div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1.5">{POSITION_QUOTA_ORDER.map((pos) => <span key={pos} className={`px-2 py-0.5 rounded-full border font-mono text-[11px] font-bold tabular-nums ${POS_META[pos].badge}`}>{pos} {byPos[pos].length}/{data?.counts[pos]?.quota ?? 0}</span>)}</div>
          {isSuperAdmin && selected.length > 0 && (
            <div className="inline-flex items-center gap-1.5 pl-1">
              <button type="button" disabled={posterBusy !== null} onClick={() => void handlePoster(false)} title="Copy 2x Retina Lineup Poster PNG to clipboard" className="px-3 py-1.5 rounded-xl bg-orange-500/[0.12] hover:bg-orange-500/[0.20] border border-orange-400/35 text-orange-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors">
                {posterBusy === 'copy' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : posterCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <ImageIcon className="w-3.5 h-3.5" />}
                <span>Copy Poster</span>
              </button>
              <button type="button" disabled={posterBusy !== null} onClick={() => void handlePoster(true)} title="Download 2x Retina Lineup Poster PNG" aria-label="Download Lineup Poster PNG" className="p-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.12] text-slate-300 hover:text-white inline-flex items-center justify-center cursor-pointer disabled:opacity-50 transition-colors">
                {posterBusy === 'download' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              </button>
            </div>
          )}
        </div>
      </div>
      {posterNotice && <div className="rounded-xl bg-emerald-500/10 border border-emerald-400/30 px-3.5 py-2 text-xs font-semibold text-emerald-200">{posterNotice}</div>}
      {POSITION_QUOTA_ORDER.map((pos) => {
        const group = byPos[pos];
        return (
          <section key={pos} className="space-y-3">
            <div className="flex items-center justify-between gap-2"><div className="flex items-center gap-2"><span className={`px-2 py-0.5 rounded-md border text-[11px] font-black ${POS_META[pos].badge}`}>{pos}</span><h3 className="font-heading font-bold text-sm sm:text-base text-white">{POS_META[pos].name}</h3></div><span className="font-mono text-xs font-bold text-slate-400 tabular-nums">{group.length}/{data?.counts[pos]?.quota ?? 0}</span></div>
            {group.length === 0 ? <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.015] px-4 py-6 text-center text-xs text-slate-400">Pending selection for this position</div> : <div className={gridCls}>{group.map((p) => <PlayerCard key={p.id} player={toRosterPlayer(p)} />)}</div>}
          </section>
        );
      })}
      {reserves.length > 0 && (
        <section className="space-y-3 pt-2 border-t border-white/10">
          <div className="flex items-center gap-2"><Users className="w-4 h-4 text-amber-300" /><h3 className="font-heading font-bold text-sm sm:text-base text-white">Reserve / Bench</h3><span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 font-mono text-[11px] font-bold text-amber-300 tabular-nums">{reserves.length}</span></div>
          <div className={gridCls}>{reserves.map((p) => <PlayerCard key={p.id} player={toRosterPlayer(p)} />)}</div>
        </section>
      )}
    </div>
  );
};
