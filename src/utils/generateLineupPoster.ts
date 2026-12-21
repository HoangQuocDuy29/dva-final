import type { SkillRank, Tournament, VolleyballPosition } from '../types';
import { POSITION_QUOTA_ORDER, formatTournamentScheduleDisplay } from '../shared/tournaments';
import { optimizeCloudinaryUrl } from './cloudinary';

const W = 1080, H = 1350, SCALE = 2; // 2160 × 2700px (2x Retina)
const F_HEAD = '"Outfit", Inter, system-ui, -apple-system, sans-serif';
const F_BODY = '"Plus Jakarta Sans", Inter, system-ui, -apple-system, sans-serif';
const F_MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

export interface LineupPosterTournament { name: string; startDate: string; endDate?: string | null; startTime?: string | null; endTime?: string | null; location?: string | null; }
export interface LineupPosterPlayer { fullName: string; position: VolleyballPosition; jerseyNumber?: number | null; avatarUrl?: string | null; skillRank?: SkillRank | string | null; countryCode?: string | null; isCaptain?: boolean; }
export interface LineupPosterOptions { teamLogoUrl?: string | null; maxPlayers?: number; }

const POS: Record<VolleyballPosition, { label: string; accent: string; bg: string; border: string }> = {
  OH: { label: 'OUTSIDE HITTER', accent: '#38BDF8', bg: 'rgba(56,189,248,0.16)', border: 'rgba(56,189,248,0.48)' },
  MB: { label: 'MIDDLE BLOCKER', accent: '#34D399', bg: 'rgba(52,211,153,0.16)', border: 'rgba(52,211,153,0.48)' },
  OP: { label: 'OPPOSITE', accent: '#FB923C', bg: 'rgba(251,146,60,0.16)', border: 'rgba(251,146,60,0.48)' },
  S:  { label: 'SETTER', accent: '#FBBF24', bg: 'rgba(251,191,36,0.16)', border: 'rgba(251,191,36,0.48)' },
  L:  { label: 'LIBERO', accent: '#C084FC', bg: 'rgba(192,132,252,0.16)', border: 'rgba(192,132,252,0.48)' },
};

const loadImgEl = (src: string, ms = 4000) => new Promise<HTMLImageElement | null>((resolve) => {
  const img = new Image(); img.crossOrigin = 'anonymous';
  const t = window.setTimeout(() => resolve(null), ms);
  img.onload = () => { window.clearTimeout(t); resolve(img.naturalWidth > 0 ? img : null); };
  img.onerror = () => { window.clearTimeout(t); resolve(null); };
  img.src = src;
});

async function loadImageSafe(rawUrl?: string | null): Promise<{ img: HTMLImageElement; revoke?: () => void } | null> {
  const url = optimizeCloudinaryUrl((rawUrl || '').trim(), 480);
  if (!url) return null;
  const local = url.startsWith('/') || url.startsWith('data:') || url.startsWith('blob:')
    || (() => { try { return new URL(url, window.location.origin).origin === window.location.origin; } catch { return false; } })();
  if (local) { const img = await loadImgEl(url); return img ? { img } : null; }
  const ctrl = new AbortController(), timer = window.setTimeout(() => ctrl.abort(), 5000);
  try {
    const res = await fetch(url, { mode: 'cors', credentials: 'omit', signal: ctrl.signal });
    const blob = res.ok ? await res.blob() : null;
    if (!blob || !blob.type.startsWith('image/')) return null;
    const objUrl = URL.createObjectURL(blob), img = await loadImgEl(objUrl, 3000);
    if (!img) { URL.revokeObjectURL(objUrl); return null; }
    return { img, revoke: () => URL.revokeObjectURL(objUrl) };
  } catch { return null; } finally { window.clearTimeout(timer); }
}

const rrect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); else ctx.rect(x, y, w, h); ctx.closePath();
};
const ellipsize = (ctx: CanvasRenderingContext2D, text: string, maxW: number) => {
  if (ctx.measureText(text).width <= maxW) return text;
  let s = text; while (s.length > 1 && ctx.measureText(`${s}…`).width > maxW) s = s.slice(0, -1); return `${s.trimEnd()}…`;
};
const drawCircleImg = (ctx: CanvasRenderingContext2D, img: HTMLImageElement, cx: number, cy: number, r: number, bias = 0.24) => {
  const s = Math.max((r * 2) / img.naturalWidth, (r * 2) / img.naturalHeight), dw = img.naturalWidth * s, dh = img.naturalHeight * s;
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.drawImage(img, cx - dw / 2, cy - r - (dh - r * 2) * bias, dw, dh); ctx.restore();
};
const drawCenter = (ctx: CanvasRenderingContext2D, text: string, cx: number, y: number, maxW: number, startPx: number, minPx: number, weight: number, font: string, color: string) => {
  let sz = startPx; ctx.font = `${weight} ${sz}px ${font}`;
  while (sz > minPx && ctx.measureText(text).width > maxW) { sz -= 2; ctx.font = `${weight} ${sz}px ${font}`; }
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(ellipsize(ctx, text, maxW), cx, y);
};

function drawPlayerSlot(
  ctx: CanvasRenderingContext2D, p: LineupPosterPlayer, x: number, y: number, w: number, h: number,
  st: (typeof POS)[VolleyballPosition], img: HTMLImageElement | null, cols: number
) {
  rrect(ctx, x, y, w, h, 18);
  const bg = ctx.createLinearGradient(x, y, x + w, y + h); bg.addColorStop(0, 'rgba(255,255,255,0.065)'); bg.addColorStop(1, 'rgba(255,255,255,0.025)');
  ctx.fillStyle = bg; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.11)'; ctx.lineWidth = 1.25; ctx.stroke();
  ctx.fillStyle = st.accent; rrect(ctx, x + 1, y + 14, 3.5, h - 28, 2); ctx.fill();

  const avR = Math.round(Math.max(24, Math.min(cols === 3 ? 30 : 37, (h - 22) / 2)));
  const avX = x + (cols === 3 ? 16 : 20) + avR, avY = y + h / 2;
  ctx.beginPath(); ctx.arc(avX, avY, avR, 0, Math.PI * 2); ctx.fillStyle = '#141D2F'; ctx.fill();
  let drew = false;
  if (img) { try { drawCircleImg(ctx, img, avX, avY, avR, 0.24); drew = true; } catch { /* fallback */ } }
  if (!drew) {
    const parts = (p.fullName || '').trim().split(/\s+/).filter(Boolean);
    const ini = !parts.length ? 'DV' : (parts.length === 1 ? parts[0].slice(0, 2) : `${Array.from(parts[0])[0]}${Array.from(parts[parts.length - 1])[0]}`).toUpperCase();
    ctx.font = `800 ${Math.round(avR * 0.74)}px ${F_HEAD}`; ctx.fillStyle = '#E2E8F0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(ini, avX, avY + 1);
  }
  ctx.beginPath(); ctx.arc(avX, avY, avR + 0.75, 0, Math.PI * 2); ctx.strokeStyle = st.border; ctx.lineWidth = 2; ctx.stroke();

  if (p.jerseyNumber != null && Number(p.jerseyNumber) > 0) {
    const jt = `#${Math.round(Number(p.jerseyNumber))}`; ctx.font = `900 ${cols === 3 ? 11 : 12}px ${F_MONO}`;
    const jW = Math.max(30, Math.ceil(ctx.measureText(jt).width + 12)), jH = cols === 3 ? 20 : 22, jX = avX + avR - jW + 6, jY = avY + avR - jH + 5;
    rrect(ctx, jX, jY, jW, jH, 7); ctx.fillStyle = '#07090F'; ctx.fill(); ctx.strokeStyle = '#F97316'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#FACC15'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(jt, jX + jW / 2, jY + jH / 2 + 0.5);
  }

  const tx = avX + avR + (cols === 3 ? 14 : 18), maxW = x + w - tx - 14;
  const namePx = cols === 3 ? (h >= 96 ? 20 : 18) : h >= 112 ? 26 : h >= 92 ? 23 : 20, metaPx = cols === 3 ? 13 : h >= 112 ? 16 : 15;
  const off = Math.round(namePx * 0.54), nameY = y + h / 2 - off, metaY = y + h / 2 + off + 2;
  ctx.font = `800 ${namePx}px ${F_HEAD}`;
  const name = ellipsize(ctx, (p.fullName || '').trim(), Math.max(40, maxW - (p.isCaptain ? 28 : 0)));
  ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(name, tx, nameY);
  if (p.isCaptain) {
    const capX = tx + ctx.measureText(name).width + 8;
    rrect(ctx, capX, nameY - 10, 20, 20, 6); ctx.fillStyle = 'rgba(250,204,21,0.18)'; ctx.fill(); ctx.strokeStyle = 'rgba(250,204,21,0.55)'; ctx.lineWidth = 1.25; ctx.stroke();
    ctx.font = `900 12px ${F_HEAD}`; ctx.fillStyle = '#FACC15'; ctx.textAlign = 'center'; ctx.fillText('C', capX + 10, nameY + 0.5);
  }

  const meta: Array<[string, string]> = [[p.position, st.accent]];
  if (p.skillRank) meta.push([`USAV ${String(p.skillRank).trim().toUpperCase()}`, '#FCD34D']);
  if (p.countryCode) meta.push([String(p.countryCode).trim().toUpperCase(), '#CBD5E1']);
  ctx.font = `700 ${metaPx}px ${F_BODY}`; ctx.textAlign = 'left';
  const dot = '  •  ', dotW = ctx.measureText(dot).width;
  let sx = tx;
  meta.forEach(([txt, col], i) => {
    if (i > 0) { if (sx + dotW >= x + w - 12) return; ctx.fillStyle = 'rgba(148,163,184,0.55)'; ctx.fillText(dot, sx, metaY); sx += dotW; }
    const rem = x + w - 12 - sx; if (rem <= 10) return;
    const t = ellipsize(ctx, txt, rem); ctx.fillStyle = col; ctx.fillText(t, sx, metaY); sx += ctx.measureText(t).width;
  });
}

export const buildLineupPosterFilename = (teamName: string) =>
  `${(teamName || 'dva-team').trim().toLowerCase().replace(/['’`]/g, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'dva-team'}-lineup.png`;

export function resolveDvaTeamInfoForTournament(t: Pick<Tournament, 'teams' | 'genderRestriction'>) {
  const tm = (t.teams || []).find((x) => x.isAutoSynced) || (t.teams || []).find((x) => x.isDvaTeam) || (t.teams || []).find((x) => /^dva\b/i.test((x.name || '').trim()));
  const fb = t.genderRestriction === 'FEMALE' ? "DVA WOMEN'S" : t.genderRestriction === 'MALE' ? "DVA MEN'S" : 'DVA VOLLEYBALL CLUB';
  return { teamName: tm?.name?.trim() || fb, teamLogoUrl: tm?.logoUrl?.trim() || '/logo.webp' };
}

export async function renderLineupPosterBlob(tournament: LineupPosterTournament, teamName: string, players: ReadonlyArray<LineupPosterPlayer>, options: LineupPosterOptions = {}): Promise<Blob> {
  if (typeof document !== 'undefined' && 'fonts' in document) await Promise.race([document.fonts.ready.catch(() => undefined), new Promise((r) => window.setTimeout(r, 400))]);
  const limited = players.slice(0, Math.max(1, options.maxPlayers ?? 14));
  const grouped = POSITION_QUOTA_ORDER.map((pos) => ({
    pos,
    players: limited.filter((p) => p.position === pos).sort((a, b) => Number(Boolean(b.isCaptain)) - Number(Boolean(a.isCaptain)) || ((a.jerseyNumber && a.jerseyNumber > 0 ? a.jerseyNumber : 9999) - (b.jerseyNumber && b.jerseyNumber > 0 ? b.jerseyNumber : 9999)) || a.fullName.localeCompare(b.fullName, 'vi')),
  })).filter((g) => g.players.length > 0);
  const logoSrc = options.teamLogoUrl?.trim() || '/logo.webp';
  const [logoRes, avatarRes] = await Promise.all([
    loadImageSafe(logoSrc).then((r) => r || (logoSrc !== '/logo.webp' ? loadImageSafe('/logo.webp') : null)),
    Promise.all(limited.map(async (p) => [p, await loadImageSafe(p.avatarUrl)] as const)),
  ]);
  const revokers: Array<() => void> = logoRes?.revoke ? [logoRes.revoke] : [];
  const avatarMap = new Map<LineupPosterPlayer, HTMLImageElement | null>();
  avatarRes.forEach(([p, r]) => { avatarMap.set(p, r?.img ?? null); if (r?.revoke) revokers.push(r.revoke); });
  try {
    const canvas = document.createElement('canvas'); canvas.width = W * SCALE; canvas.height = H * SCALE;
    const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Canvas 2D unavailable.');
    ctx.scale(SCALE, SCALE); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#07090F'; ctx.fillRect(0, 0, W, H);
    for (const [gx, gy, gr, c0, c1] of [[160, 160, 660, 'rgba(185,28,28,0.36)', 'rgba(185,28,28,0.09)'], [930, 1190, 680, 'rgba(234,88,12,0.30)', 'rgba(234,88,12,0.08)']] as const) {
      const g = ctx.createRadialGradient(gx, gy, 20, gx, gy, gr); g.addColorStop(0, c0); g.addColorStop(0.5, c1); g.addColorStop(1, 'transparent');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    rrect(ctx, 26, 26, W - 52, H - 52, 28); ctx.strokeStyle = 'rgba(255,255,255,0.11)'; ctx.lineWidth = 1.5; ctx.stroke();
    const topBar = ctx.createLinearGradient(360, 26, 720, 26); topBar.addColorStop(0, 'transparent'); topBar.addColorStop(0.25, '#DC2626'); topBar.addColorStop(0.75, '#F97316'); topBar.addColorStop(1, 'transparent');
    ctx.fillStyle = topBar; ctx.fillRect(360, 25, 360, 4);

    const cx = W / 2, logoCy = 78, logoR = 30;
    if (logoRes?.img) { ctx.beginPath(); ctx.arc(cx, logoCy, logoR, 0, Math.PI * 2); ctx.fillStyle = '#0F172A'; ctx.fill(); drawCircleImg(ctx, logoRes.img, cx, logoCy, logoR, 0.5); }
    else { const cg = ctx.createLinearGradient(cx - logoR, logoCy - logoR, cx + logoR, logoCy + logoR); cg.addColorStop(0, '#991B1B'); cg.addColorStop(1, '#F97316'); ctx.beginPath(); ctx.arc(cx, logoCy, logoR, 0, Math.PI * 2); ctx.fillStyle = cg; ctx.fill(); drawCenter(ctx, 'DVA', cx, logoCy + 1, 50, 22, 18, 900, F_HEAD, '#FFF'); }
    ctx.beginPath(); ctx.arc(cx, logoCy, logoR + 1.5, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(251,146,60,0.85)'; ctx.lineWidth = 2.5; ctx.stroke();
    drawCenter(ctx, `OFFICIAL ROSTER  •  ${(tournament.name || 'TOURNAMENT').trim().toUpperCase()}`, cx, 130, 940, 17, 13, 800, F_HEAD, '#FB923C');
    drawCenter(ctx, (teamName || 'DVA VOLLEYBALL CLUB').trim().toUpperCase(), cx, 184, 940, 60, 36, 900, F_HEAD, '#FFFFFF');
    const info = [formatTournamentScheduleDisplay(tournament).replace(/\s*·\s*/g, ' • '), (tournament.location || '').trim()].filter(Boolean).join('  •  ');
    if (info) drawCenter(ctx, info, cx, 232, 956, 18, 14, 600, F_BODY, '#CBD5E1');
    const div = ctx.createLinearGradient(56, 260, W - 56, 260); div.addColorStop(0, 'transparent'); div.addColorStop(0.5, 'rgba(249,115,22,0.45)'); div.addColorStop(1, 'transparent');
    ctx.fillStyle = div; ctx.fillRect(56, 260, W - 112, 1.5);

    const bodyX = 52, bodyW = W - 104, bodyTop = 278, bodyH = 982;
    if (!grouped.length) {
      drawCenter(ctx, 'No selected athletes in roster yet', cx, bodyTop + bodyH / 2, bodyW, 24, 18, 700, F_HEAD, '#94A3B8');
    } else {
      const use3Col = grouped.reduce((s, g) => s + Math.ceil(g.players.length / 2), 0) > 7;
      const plans = grouped.map((g) => { const cols = use3Col && g.players.length >= 3 ? 3 : 2; return { ...g, cols, rows: Math.ceil(g.players.length / cols) }; });
      const totalRows = plans.reduce((s, g) => s + g.rows, 0);
      let secH = totalRows >= 7 ? 30 : 34, hdrGap = totalRows >= 7 ? 8 : 10, rowGap = totalRows >= 7 ? 11 : 14, secGap = totalRows >= 7 ? 15 : 20;
      const over = () => plans.length * (secH + hdrGap) + Math.max(0, plans.length - 1) * secGap + Math.max(0, totalRows - plans.length) * rowGap;
      let cardH = Math.min(126, Math.floor((bodyH - over()) / Math.max(1, totalRows)));
      if (cardH < 74) { secH = 26; hdrGap = 6; rowGap = 8; secGap = 10; cardH = Math.max(60, Math.floor((bodyH - over()) / Math.max(1, totalRows))); }
      let y = bodyTop + Math.floor(Math.max(0, bodyH - (over() + totalRows * cardH)) / 2);
      for (const g of plans) {
        const st = POS[g.pos], midY = y + secH / 2;
        rrect(ctx, bodyX, midY - 13, 54, 26, 8); ctx.fillStyle = st.bg; ctx.fill(); ctx.strokeStyle = st.border; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.font = `900 14px ${F_HEAD}`; ctx.fillStyle = st.accent; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(g.pos, bodyX + 27, midY + 0.5);
        ctx.font = `800 16px ${F_HEAD}`; ctx.fillStyle = '#E2E8F0'; ctx.textAlign = 'left'; ctx.fillText(st.label, bodyX + 66, midY + 0.5);
        const lw = ctx.measureText(st.label).width;
        ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(bodyX + 80 + lw, midY, Math.max(0, bodyW - 110 - lw), 1);
        ctx.font = `700 15px ${F_MONO}`; ctx.fillStyle = st.accent; ctx.textAlign = 'right'; ctx.fillText(`${g.players.length}`, bodyX + bodyW, midY + 0.5);
        y += secH + hdrGap;
        const colGap = g.cols === 3 ? 14 : 18, cardW = (bodyW - colGap * (g.cols - 1)) / g.cols;
        g.players.forEach((p, idx) => drawPlayerSlot(ctx, p, bodyX + (idx % g.cols) * (cardW + colGap), y + Math.floor(idx / g.cols) * (cardH + rowGap), cardW, cardH, st, avatarMap.get(p) ?? null, g.cols));
        y += g.rows * cardH + Math.max(0, g.rows - 1) * rowGap + secGap;
      }
    }
    ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(56, 1274, W - 112, 1);
    drawCenter(ctx, 'dva-volleyball-hanoi.com  •  Dynamic Volleyball Attacker', cx, 1302, 920, 17, 14, 700, F_HEAD, '#CBD5E1');
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Failed to encode PNG.'))), 'image/png', 1.0));
  } finally { revokers.forEach((fn) => fn()); }
}

const triggerDownload = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob), a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(a); a.click(); a.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1500);
};

export async function copyLineupPosterToClipboard(tournament: LineupPosterTournament, teamName: string, players: ReadonlyArray<LineupPosterPlayer>, options: LineupPosterOptions = {}): Promise<{ mode: 'copied' | 'downloaded'; filename: string }> {
  const filename = buildLineupPosterFilename(teamName);
  let cached: Blob | null = null;
  const blobPromise = renderLineupPosterBlob(tournament, teamName, players, options).then((b) => (cached = b));
  if (typeof navigator !== 'undefined' && navigator.clipboard?.write && typeof window !== 'undefined' && window.ClipboardItem) {
    try { await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blobPromise })]); return { mode: 'copied', filename }; }
    catch { try { await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': cached ?? (await blobPromise) })]); return { mode: 'copied', filename }; } catch { /* fallback */ } }
  }
  triggerDownload(cached ?? (await blobPromise), filename);
  return { mode: 'downloaded', filename };
}

export async function downloadLineupPosterPng(tournament: LineupPosterTournament, teamName: string, players: ReadonlyArray<LineupPosterPlayer>, options: LineupPosterOptions = {}) {
  const filename = buildLineupPosterFilename(teamName);
  triggerDownload(await renderLineupPosterBlob(tournament, teamName, players, options), filename);
  return { filename };
}
