import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { User } from 'lucide-react';
import { Player, VolleyballPosition, countryCodeToFlagEmoji } from '../../types';
import { getSkillRankMeta, UNRANKED_BADGE_CLASS } from '../../shared/skillRanks';
import { optimizeCloudinaryUrl } from '../../utils/cloudinary';

const formatHometownEnglish = (raw?: string): string =>
  !raw ? '' : raw
    .replace(/Hà Nội/gi, 'Hanoi').replace(/TP\.\s*Hồ Chí Minh|Hồ Chí Minh/gi, 'Ho Chi Minh City')
    .replace(/Đà Nẵng/gi, 'Da Nang').replace(/Hải Phòng/gi, 'Hai Phong').replace(/Bình Dương/gi, 'Binh Duong')
    .replace(/Đồng Nai/gi, 'Dong Nai').replace(/Nam Định/gi, 'Nam Dinh').replace(/Khánh Hòa/gi, 'Khanh Hoa')
    .replace(/Bắc Ninh/gi, 'Bac Ninh').replace(/Nghệ An/gi, 'Nghe An').replace(/Thanh Hóa/gi, 'Thanh Hoa')
    .replace(/Thái Bình/gi, 'Thai Binh').replace(/Quảng Ninh/gi, 'Quang Ninh').replace(/Cần Thơ/gi, 'Can Tho')
    .replace(/Việt Nam/gi, 'Vietnam');

const getPositionBadgeStyle = (pos: VolleyballPosition) => {
  switch (pos) {
    case 'MB': return { label: 'MIDDLE BLOCKER', bg: 'bg-[#10B981]' };
    case 'L': return { label: 'LIBERO', bg: 'bg-[#8B5CF6]' };
    case 'OH': return { label: 'OUTSIDE HITTER', bg: 'bg-[#EF4444]' };
    case 'OP': return { label: 'OPPOSITE SPIKER', bg: 'bg-[#F97316]' };
    case 'S': return { label: 'SETTER', bg: 'bg-[#0EA5E9]' };
    default: return { label: pos, bg: 'bg-slate-700' };
  }
};

export const PlayerCard: React.FC<{ player: Player }> = ({ player }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const posMeta = getPositionBadgeStyle(player.position);
  const isTeamCaptain = Boolean(player.captain || player.isCaptain);
  const resolvedCountryCode = (player.countryCode || 'VN').toUpperCase();
  const resolvedCountryName = player.country || player.countryName || 'Vietnam';
  const resolvedFlag = player.countryFlag || countryCodeToFlagEmoji(resolvedCountryCode);
  const resolvedJoined = player.joined ?? player.joinedYear ?? 2025;
  const rankMeta = getSkillRankMeta(player.skillRank);
  const formattedCity = player.hometownCountry ? formatHometownEnglish(player.hometownCountry).trim() : '';
  const formattedCountry = formatHometownEnglish(resolvedCountryName).trim();
  const originLabel = formattedCity
    ? formattedCity.toLowerCase().includes(formattedCountry.toLowerCase())
      ? formattedCity
      : `${formattedCity}, ${formattedCountry}`
    : formattedCountry;

  return (
    <div
      className={`w-full max-w-md mx-auto h-full dva-glass-card p-4 sm:p-5 shadow-xl flex flex-col justify-between relative group hover:scale-[1.01] transition-transform duration-200 ${
        isTeamCaptain
          ? 'border-2 border-amber-500/80 shadow-lg shadow-amber-500/10 hover:border-amber-400 ring-1 ring-amber-400/30'
          : 'border border-white/10 hover:border-white/25'
      }`}
    >
      <div className="flex flex-col">
        <div className="flex items-center justify-between min-h-[26px] mb-2.5">
          {isTeamCaptain ? (
            <span className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-500 via-yellow-400 to-orange-500 text-slate-950 text-[10px] font-black uppercase tracking-widest shadow-md shadow-amber-500/30 border border-yellow-200 flex items-center gap-1">
              ★ CAPTAIN
            </span>
          ) : (
            <div />
          )}
          <div
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.04] border border-white/10 text-xs select-none"
            title={`${resolvedCountryName} (${resolvedCountryCode})`}
          >
            <span className="text-sm leading-none">{resolvedFlag}</span>
            <span className="font-sans tabular-nums font-bold text-[10px] text-slate-300">{resolvedCountryCode}</span>
          </div>
        </div>

        <div className="relative w-32 h-40 sm:w-36 sm:h-44 mx-auto rounded-2xl overflow-hidden border border-white/15 bg-gradient-to-b from-white/[0.06] to-transparent shadow-[0_12px_30px_rgba(0,0,0,0.45)] flex items-center justify-center">
          {player.avatarUrl && !imgFailed ? (
            <img
              src={optimizeCloudinaryUrl(player.avatarUrl, 320)}
              alt={player.fullName}
              width={144}
              height={176}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-slate-800/80 via-slate-900/90 to-red-950/70 flex items-center justify-center">
              <User className="w-12 h-12 text-white/25" />
            </div>
          )}
          <span
            className="absolute bottom-2 right-2 bg-[#0B0D12]/90 border border-orange-500/40 text-orange-400 font-sans tabular-nums font-bold text-xs px-2 py-0.5 rounded-lg shadow-lg"
            aria-label={`Jersey number ${player.jerseyNumber}`}
          >
            #{player.jerseyNumber}
          </span>
        </div>

        <div className="mt-3">
          <h3 className="font-heading font-extrabold text-base sm:text-[17px] leading-snug text-white text-center tracking-wide flex items-center justify-center gap-1.5" title={player.fullName}>
            <span className="truncate">{player.fullName}</span>
            {player.gender && (
              <span title={player.gender === 'MALE' ? 'Male' : 'Female'} className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[11px] font-bold border shrink-0 select-none ${player.gender === 'MALE' ? 'bg-sky-500/15 text-sky-300 border-sky-400/40' : 'bg-pink-500/15 text-pink-300 border-pink-400/40'}`}>
                {player.gender === 'MALE' ? '♂' : '♀'}
              </span>
            )}
          </h3>
          <div className="flex flex-nowrap items-center justify-center gap-1.5 mt-2 overflow-hidden">
            <span className={`${posMeta.bg} text-white px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider shadow-sm whitespace-nowrap shrink-0`}>{posMeta.label}</span>
            <Link
              to="/information/skill-levels"
              title={rankMeta ? `USAV ${rankMeta.code} — ${rankMeta.labelEn} (View skill level guide)` : 'Unranked — View USAV skill level guide'}
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border transition-all hover:scale-105 whitespace-nowrap shrink-0 ${rankMeta ? rankMeta.badgeClass : UNRANKED_BADGE_CLASS}`}
            >
              <span>{rankMeta ? `RANK: ${rankMeta.code}` : 'UNRANKED'}</span>
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 mt-3.5">
          {[
            ['HEIGHT', player.height ? `${player.height}cm` : '—'],
            ['REACH', player.spikeTouch ? `${player.spikeTouch}cm` : '—'],
            ['BLOCK', player.blockTouch > 0 ? `${player.blockTouch}cm` : '—'],
            ['BORN', player.bornYear || '—'],
          ].map(([label, val]) => (
            <div key={String(label)} className="py-2 px-2 rounded-xl bg-white/[0.035] border border-white/10 text-center">
              <span className="text-[10px] tracking-wider text-slate-400 font-semibold uppercase block">{label}</span>
              <span className="font-sans tabular-nums font-bold text-xs sm:text-sm text-white">{val}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-3.5 pt-2.5 border-t border-white/10 space-y-2">
        <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-300 truncate" title={`${originLabel} · Joined ${resolvedJoined}`}>
          <span className="shrink-0 leading-none">{resolvedFlag}</span>
          <span className="truncate font-medium text-slate-200">{originLabel}</span>
          <span className="text-slate-500 shrink-0">·</span>
          <span className="shrink-0 text-slate-400 font-sans tabular-nums">Joined {resolvedJoined}</span>
        </div>
        <p className="text-[11px] text-slate-400 italic leading-5 line-clamp-2 min-h-[2.5rem] text-center">{player.bio ? `"${player.bio}"` : ''}</p>
      </div>
    </div>
  );
};
