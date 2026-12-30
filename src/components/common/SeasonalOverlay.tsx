import React, { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, Trophy } from 'lucide-react';
import type { SeasonalTheme } from '../../types';

interface SeasonalOverlayProps {
  theme: SeasonalTheme;
}

interface Particle {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
  phase: number;
  swaySpeed: number;
  swayAmp: number;
  rot: number;
  rotSpeed: number;
  soft: boolean;
  color: string;
}

const DESKTOP_MAX_PARTICLES = 32; // <= 35 on Desktop
const MOBILE_MAX_PARTICLES = 14; // <= 16 on Mobile (< 640px)

const TET_COLORS = ['#FDA4AF', '#FBCFE8', '#F9A8D4', '#FEF08A', '#FDE047'];
const HALLOWEEN_COLORS = ['#FB923C', '#F97316', '#C084FC', '#A855F7'];

function createParticle(theme: Exclude<SeasonalTheme, 'NONE'>, w: number, h: number, randomY: boolean): Particle {
  if (theme === 'WINTER_XMAS') {
    const soft = Math.random() < 0.45;
    return {
      x: Math.random() * w,
      y: randomY ? Math.random() * h : -12 - Math.random() * 40,
      r: soft ? 2.4 + Math.random() * 2.2 : 1.1 + Math.random() * 1.6,
      vx: 0.22 + Math.random() * 0.35, // gentle diagonal drift
      vy: soft ? 0.55 + Math.random() * 0.65 : 0.75 + Math.random() * 0.95,
      alpha: 0.25 + Math.random() * 0.5, // strictly 0.25 - 0.75
      phase: Math.random() * Math.PI * 2,
      swaySpeed: 0.008 + Math.random() * 0.012,
      swayAmp: 0.25 + Math.random() * 0.45,
      rot: 0,
      rotSpeed: 0,
      soft,
      color: '#FFFFFF',
    };
  }

  if (theme === 'TET_LUNAR') {
    return {
      x: Math.random() * w,
      y: randomY ? Math.random() * h : -16 - Math.random() * 40,
      r: 3.4 + Math.random() * 3.2,
      vx: 0.25 + Math.random() * 0.4,
      vy: 0.45 + Math.random() * 0.65,
      alpha: 0.38 + Math.random() * 0.42,
      phase: Math.random() * Math.PI * 2,
      swaySpeed: 0.012 + Math.random() * 0.016,
      swayAmp: 0.45 + Math.random() * 0.6,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.03,
      soft: false,
      color: TET_COLORS[Math.floor(Math.random() * TET_COLORS.length)],
    };
  }

  // HALLOWEEN: slow floating orange/purple glowing motes
  return {
    x: Math.random() * w,
    y: randomY ? Math.random() * h : h + 14 + Math.random() * 40,
    r: 2.6 + Math.random() * 3.6,
    vx: (Math.random() - 0.5) * 0.22,
    vy: -(0.22 + Math.random() * 0.42),
    alpha: 0.3 + Math.random() * 0.45,
    phase: Math.random() * Math.PI * 2,
    swaySpeed: 0.014 + Math.random() * 0.016,
    swayAmp: 0.3 + Math.random() * 0.45,
    rot: 0,
    rotSpeed: 0,
    soft: true,
    color: HALLOWEEN_COLORS[Math.floor(Math.random() * HALLOWEEN_COLORS.length)],
  };
}

/**
 * Silhouette SVG: Santa Claus on sleigh with gift sack + 2 prancing antlered reindeer
 * Glides left-to-right smoothly across upper sky via CSS @keyframes (pure transform).
 */
const SantaReindeerSleighSvg: React.FC = () => (
  <svg
    viewBox="0 0 320 76"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="w-[180px] sm:w-[250px] h-auto"
    aria-hidden="true"
  >
    {/* Subtle stardust trail behind sleigh */}
    <circle cx="8" cy="46" r="1.4" fill="#BAE6FD" opacity="0.55" />
    <circle cx="19" cy="40" r="1.1" fill="#FDE68A" opacity="0.6" />
    <circle cx="29" cy="49" r="1.6" fill="#E0F2FE" opacity="0.45" />
    <circle cx="38" cy="43" r="1.0" fill="#FDE68A" opacity="0.55" />

    {/* Sleigh + Runners */}
    <g fill="#E0F2FE">
      {/* Curved bottom runner */}
      <path
        d="M42 61 C54 65, 96 65, 114 58 C122 55, 127 49, 125 44 C124 41, 120 42, 120 45 C120 49, 115 53, 108 55 L46 56 C41 56, 39 58, 42 61 Z"
        opacity="0.92"
      />
      {/* Runner struts */}
      <rect x="60" y="50" width="3" height="8" rx="1" />
      <rect x="98" y="49" width="3" height="8" rx="1" />
      {/* Sleigh body */}
      <path d="M51 35 C53 45, 58 52, 68 53 L103 53 C112 52, 118 44, 119 36 C114 37, 108 40, 102 42 L74 42 C65 42, 60 36, 56 32 C53 30, 50 32, 51 35 Z" />
      {/* Gift sack behind Santa */}
      <path d="M58 37 C56 26, 64 20, 74 22 C81 24, 83 32, 81 40 Z" opacity="0.88" />
      {/* Santa torso & seated silhouette */}
      <path d="M79 41 C80 31, 86 24, 93 25 C99 26, 102 33, 102 41 Z" />
      {/* Santa arm holding reins */}
      <path d="M97 31 L109 34 L108 37 L96 35 Z" />
      {/* Santa head & beard */}
      <circle cx="91" cy="20" r="4.6" />
      <path d="M94 21 C98 22, 99 26, 95 28 C93 28, 91 26, 91 24 Z" />
      {/* Santa hat trailing back + pom-pom */}
      <path d="M87 17 C86 12, 91 10, 95 14 C91 14, 88 15, 82 18 Z" />
      <circle cx="81" cy="18.5" r="1.8" fill="#FDE68A" />
    </g>

    {/* Taut reins connecting Santa's hand to both reindeer */}
    <path
      d="M108 35 Q148 39 188 33 Q226 37 265 29"
      stroke="#BAE6FD"
      strokeWidth="1.2"
      strokeLinecap="round"
      opacity="0.72"
    />

    {/* Rear Prancing Reindeer (with distinct branched antlers) */}
    <g transform="translate(154, 14)" fill="#E0F2FE">
      {/* Body */}
      <path d="M12 28 C16 22, 30 20, 40 24 C44 26, 44 33, 38 35 C29 37, 17 37, 12 33 Z" />
      {/* Tail */}
      <path d="M12 28 L7 25 L10 31 Z" />
      {/* Neck & head */}
      <path d="M36 25 L43 13 L48 15 L44 27 Z" />
      <path d="M43 12 L54 14 C55 16, 53 18, 49 18 L42 17 Z" />
      {/* Ear */}
      <path d="M43 13 L39 9 L45 11 Z" />
      {/* Branched Antlers (sừng tuần lộc rõ nét) */}
      <path
        d="M44 12 L42 3 M42 8 L37 5 M42 6 L46 3 M46 12 L49 3 M48 8 L53 6 M49 5 L46 1"
        stroke="#E0F2FE"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Prancing legs */}
      <path
        d="M39 32 L46 43 L52 44 M35 33 L39 45 L44 47 M18 33 L11 45 L7 47 M15 32 L6 40 L3 43"
        stroke="#E0F2FE"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>

    {/* Lead Prancing Reindeer — Rudolph (with distinct branched antlers + soft warm nose glow) */}
    <g transform="translate(232, 8)" fill="#E0F2FE">
      {/* Body */}
      <path d="M12 28 C16 22, 30 20, 40 24 C44 26, 44 33, 38 35 C29 37, 17 37, 12 33 Z" />
      {/* Tail */}
      <path d="M12 28 L7 25 L10 31 Z" />
      {/* Neck & head */}
      <path d="M36 25 L43 13 L48 15 L44 27 Z" />
      <path d="M43 12 L54 14 C55 16, 53 18, 49 18 L42 17 Z" />
      {/* Ear */}
      <path d="M43 13 L39 9 L45 11 Z" />
      {/* Branched Antlers */}
      <path
        d="M44 12 L42 2 M42 7 L37 4 M42 5 L46 2 M46 12 L50 2 M48 7 L54 5 M49 4 L46 0.5"
        stroke="#E0F2FE"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Prancing legs */}
      <path
        d="M39 32 L47 42 L53 43 M35 33 L40 45 L45 47 M18 33 L11 45 L7 47 M15 32 L6 40 L3 43"
        stroke="#E0F2FE"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Subtle glowing Rudolph nose */}
      <circle cx="55.5" cy="15.5" r="2.2" fill="#F87171" opacity="0.95" />
      <circle cx="55.5" cy="15.5" r="4.5" fill="#F87171" opacity="0.28" />
    </g>
  </svg>
);

export const SeasonalOverlay: React.FC<SeasonalOverlayProps> = ({ theme }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [treeDismissed, setTreeDismissed] = useState(false);

  // Reset corner tree dismissal whenever theme changes
  useEffect(() => {
    setTreeDismissed(false);
  }, [theme]);

  // Pure HTML5 Canvas particle engine (desktop >= 768px only; disabled on mobile/touch to guarantee 60fps zoom)
  useEffect(() => {
    if (theme === 'NONE') return;
    if (
      window.matchMedia?.('(max-width: 767px)').matches ||
      window.matchMedia?.('(pointer: coarse)').matches
    ) {
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let particles: Particle[] = [];
    let rafId = 0;

    const getTargetCount = (vw: number) => (vw < 640 ? MOBILE_MAX_PARTICLES : DESKTOP_MAX_PARTICLES);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const target = getTargetCount(width);
      if (particles.length > target) {
        particles = particles.slice(0, target);
      } else {
        while (particles.length < target) {
          particles.push(createParticle(theme, width, height, true));
        }
      }
    };

    const drawParticle = (p: Particle, time: number) => {
      if (theme === 'WINTER_XMAS') {
        if (p.soft) {
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 2.1);
          g.addColorStop(0, `rgba(255, 255, 255, ${p.alpha.toFixed(3)})`);
          g.addColorStop(0.55, `rgba(224, 242, 254, ${(p.alpha * 0.45).toFixed(3)})`);
          g.addColorStop(1, 'rgba(224, 242, 254, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 2.1, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(241, 245, 249, ${p.alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
        return;
      }

      if (theme === 'TET_LUNAR') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.r * 1.15, p.r * 0.58, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      // HALLOWEEN glowing firefly/ember motes
      const pulse = 0.72 + 0.28 * Math.sin(time * 0.002 + p.phase);
      const a = Math.max(0.15, Math.min(0.8, p.alpha * pulse));
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 2.6);
      g.addColorStop(0, p.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const step = (time: number) => {
      if (document.hidden) {
        rafId = 0;
        return;
      }

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.phase += p.swaySpeed;
        p.x += p.vx + Math.sin(p.phase) * p.swayAmp;
        p.y += p.vy;
        p.rot += p.rotSpeed;

        if (theme === 'HALLOWEEN') {
          if (p.y < -20) {
            particles[i] = createParticle(theme, width, height, false);
          } else if (p.x < -20) {
            p.x = width + 16;
          } else if (p.x > width + 20) {
            p.x = -16;
          }
        } else {
          if (p.y > height + 20) {
            particles[i] = createParticle(theme, width, height, false);
          } else if (p.x > width + 20) {
            p.x = -16;
          } else if (p.x < -20) {
            p.x = width + 16;
          }
        }

        drawParticle(p, time);
      }

      rafId = window.requestAnimationFrame(step);
    };

    resize();

    if (prefersReducedMotion) {
      // Draw a single calm static frame when reduced motion is requested
      ctx.clearRect(0, 0, width, height);
      particles.forEach((p) => drawParticle(p, 0));
      return () => {
        ctx.clearRect(0, 0, width, height);
      };
    }

    const startLoop = () => {
      if (!rafId && !document.hidden) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    const handleVisibility = () => {
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else {
        startLoop();
      }
    };

    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', handleVisibility);
    startLoop();

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibility);
      ctx.clearRect(0, 0, width, height);
    };
  }, [theme]);

  // 0% resource cost when NONE
  if (theme === 'NONE') return null;

  return (
    <>
      {/* Full-viewport single-layer Canvas for seasonal particles (desktop only; hidden on mobile < 768px) */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        data-seasonal-canvas={theme}
        className="hidden md:block fixed inset-0 z-30 pointer-events-none dva-gpu-layer"
      />

      {theme === 'WINTER_XMAS' && (
        <>
          {/* Subtle Top Frost Edge Strip */}
          <div
            aria-hidden="true"
            className="fixed top-0 inset-x-0 bg-gradient-to-b from-sky-200/15 to-transparent h-16 pointer-events-none z-30"
          />

          {/* Santa Claus & Antlered Reindeer Sleigh gliding smoothly across upper sky (desktop only) */}
          <div
            aria-hidden="true"
            data-seasonal-santa="true"
            className="hidden md:block fixed top-[4.65rem] sm:top-[5.15rem] left-0 right-0 z-30 pointer-events-none overflow-hidden h-20"
          >
            <div className="dva-santa-flight inline-block opacity-55 sm:opacity-65">
              <SantaReindeerSleighSvg />
            </div>
          </div>

          {/* Bottom-Left Realistic Christmas Tree (wide desktop >= 1280px only so mobile & tablet forms are never covered) */}
          {!treeDismissed && (
            <aside
              aria-label="DVA Christmas Decoration"
              data-seasonal-tree="true"
              className="hidden xl:flex fixed bottom-4 left-4 z-40 pointer-events-none flex-col items-center gap-1 select-none"
            >
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setTreeDismissed(true)}
                  aria-label="Thu gọn cây thông Giáng sinh"
                  title="Thu gọn"
                  className="pointer-events-auto absolute -top-1 -right-1 z-10 w-5 h-5 rounded-full bg-[#0B0D12]/80 hover:bg-[#0B0D12] border border-sky-200/30 text-sky-100/80 hover:text-white text-xs leading-none flex items-center justify-center transition-colors cursor-pointer"
                >
                  ×
                </button>
                <img
                  src="/images/seasonal/xmas-tree-mikasa.webp"
                  alt="Cây thông Noel DVA treo bóng chuyền Mikasa V200W"
                  width={104}
                  height={160}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  className="w-[104px] h-auto object-contain drop-shadow-[0_10px_22px_rgba(0,0,0,0.55)]"
                />
              </div>
              <div className="bg-[#0B0D12]/85 border border-sky-200/20 rounded-full px-3.5 py-1.5 text-xs font-medium text-sky-100 shadow-[0_6px_18px_rgba(0,0,0,0.35)] whitespace-nowrap">
                Merry Christmas
              </div>
            </aside>
          )}
        </>
      )}
    </>
  );
};

/* ============================================================================
 * WINTER_XMAS UI Accents — Frosted Register Card & HomePage Christmas Banner
 * Strictly single-layer GPU glassmorphism (no nested backdrop-blur) & pointer-events-none.
 * ============================================================================ */

const SnowflakeThinIcon: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93L4.93 19.07" />
    <path d="M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5M4.5 9.5L7 12l-2.5 2.5M19.5 9.5L17 12l2.5 2.5" />
  </svg>
);

/** Deterministic micro frost-grain stipple (computed once at module load — 0 runtime cost) */
interface FrostSpeck {
  x: number;
  y: number;
  s: number;
  o: number;
}

const FROST_CORNER_SPECKS: FrostSpeck[] = (() => {
  let seed = 20261220;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const specks: FrostSpeck[] = [];
  // Dense, velvety fine frost-grain stipple heavily concentrated at corner (0,0) and softly fading along edges
  for (let i = 0; i < 280; i++) {
    let x: number;
    let y: number;
    const mode = rand();
    if (mode < 0.42) {
      // Very dense frozen corner core (tight milky frost texture)
      const r = Math.pow(rand(), 1.85) * 78;
      const angle = rand() * (Math.PI / 2);
      x = Math.cos(angle) * r;
      y = Math.sin(angle) * r;
    } else if (mode < 0.68) {
      // Soft mid-range corner scatter
      const r = Math.pow(rand(), 1.4) * 145;
      const angle = rand() * (Math.PI / 2);
      x = Math.cos(angle) * r;
      y = Math.sin(angle) * r;
    } else if (mode < 0.88) {
      // Smooth top-rim frost mist creep
      x = rand() * 205;
      y = Math.pow(rand(), 2.4) * 44;
    } else {
      // Smooth side-rim frost mist creep
      x = Math.pow(rand(), 2.4) * 42;
      y = rand() * 135;
    }
    const dist = Math.hypot(x * 0.72, y);
    const fade = Math.max(0.06, Math.pow(1 - Math.min(1, dist / 160), 1.25));
    specks.push({
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
      s: Math.round((0.55 + rand() * 1.15) * 10) / 10,
      o: Math.round((0.18 + rand() * 0.68) * fade * 100) / 100,
    });
  }
  return specks;
})();

/** Dense, fine frosted-glass corner ice: smooth frosty mist + fine stipple grain + delicate non-crossing ice needles */
const FrostCornerSvg: React.FC<{ className?: string }> = ({ className = '' }) => {
  const gradId = useId();
  const coreId = useId();
  return (
    <svg
      viewBox="0 0 220 160"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`w-[155px] h-[112px] sm:w-[220px] sm:h-[160px] pointer-events-none select-none ${className}`}
      aria-hidden="true"
    >
      <defs>
        {/* Outer soft frosty veil fading smoothly into dark glass */}
        <radialGradient id={gradId} cx="0%" cy="0%" r="96%" fx="2%" fy="2%">
          <stop offset="0%" stopColor="#f1f5f9" stopOpacity="0.46" />
          <stop offset="22%" stopColor="#dbeafe" stopOpacity="0.26" />
          <stop offset="48%" stopColor="#cbd5e1" stopOpacity="0.11" />
          <stop offset="76%" stopColor="#94a3b8" stopOpacity="0.03" />
          <stop offset="100%" stopColor="#94a3b8" stopOpacity="0" />
        </radialGradient>
        {/* Dense frozen ice buildup hugging the inner corner pocket */}
        <radialGradient id={coreId} cx="0%" cy="0%" r="48%" fx="0%" fy="0%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.42" />
          <stop offset="42%" stopColor="#e0f2fe" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#bae6fd" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Smooth layered frosted-ice condensation (dense at corner, velvety fade outward) */}
      <rect width="220" height="160" fill={`url(#${gradId})`} />
      <rect width="120" height="100" fill={`url(#${coreId})`} />

      {/* Delicate, ultra-fine feathered frost needles & crystal stipple (desktop only; keeps mobile <= 8 SVG rects total) */}
      <g className="hidden md:inline" stroke="#f1f5f9" strokeLinecap="round" strokeLinejoin="round">
        {/* Soft corner ice fern 1 */}
        <path
          d="M4 4 L28 24 M12 11 L17 5 M12 11 L6 16 M20 17 L26 12 M20 17 L15 23"
          strokeWidth="0.65"
          strokeOpacity="0.34"
        />
        {/* Soft corner ice fern 2 */}
        <path
          d="M2 16 L20 34 M9 23 L16 20 M9 23 L5 29 M15 29 L22 27"
          strokeWidth="0.55"
          strokeOpacity="0.28"
        />
        {/* Soft corner ice fern 3 */}
        <path
          d="M18 2 L38 16 M26 8 L32 3 M26 8 L23 14 M33 13 L39 9"
          strokeWidth="0.55"
          strokeOpacity="0.28"
        />
        {/* Fine short rime sprigs hanging gently from top rim */}
        <path
          d="M54 0 L59 12 M57 6 L63 4 M57 7 L51 10"
          strokeWidth="0.55"
          strokeOpacity="0.26"
        />
        <path
          d="M88 0 L84 11 M86 5 L92 8 M86 6 L80 9"
          strokeWidth="0.5"
          strokeOpacity="0.22"
        />
        <path
          d="M126 0 L130 9 M128 4 L134 6"
          strokeWidth="0.45"
          strokeOpacity="0.16"
        />
        {/* Fine short rime sprig along side rim */}
        <path
          d="M0 52 L11 56 M5 54 L9 49 M6 54 L10 60"
          strokeWidth="0.5"
          strokeOpacity="0.22"
        />
      </g>

      {/* Ultra-fine stippled ice-crystal dust (desktop only — avoids 1,120 SVG nodes on mobile zoom) */}
      <g className="hidden md:inline" fill="#f1f5f9">
        {FROST_CORNER_SPECKS.map((sp, idx) => (
          <rect key={idx} x={sp.x} y={sp.y} width={sp.s} height={sp.s} rx={0.2} fillOpacity={sp.o} />
        ))}
      </g>
    </svg>
  );
};

/** Soft, natural pillowy snowdrift resting flush along a rounded card's top border */
export const XmasCardSnowCap: React.FC<{ className?: string }> = ({ className = '' }) => {
  const fillGradId = useId();
  const edgeFadeId = useId();
  const maskId = useId();

  return (
    <div
      aria-hidden="true"
      data-xmas-snow-cap="true"
      className={`pointer-events-none select-none absolute -top-[8px] sm:-top-[9px] inset-x-4 sm:inset-x-5 z-20 ${className}`}
    >
      {/* #2 — Peeking chunky brown reindeer antlers rising gently from behind the snowdrift mound */}
      <span
        data-xmas-snow-antlers="true"
        className="pointer-events-none select-none absolute -top-[24px] sm:-top-[28px] right-7 sm:right-12 z-0 flex items-end gap-1.5 drop-shadow-[0_2px_8px_rgba(0,0,0,0.55)]"
      >
        <AntlerBranchSvg className="w-7 h-7 sm:w-8 sm:h-8 -rotate-8" />
        <span className="w-2 h-2 rounded-full bg-rose-500 border border-rose-200/50 shadow-[0_0_8px_rgba(244,63,94,0.9)] mb-1.5" />
        <AntlerBranchSvg className="w-7 h-7 sm:w-8 sm:h-8 -scale-x-100 rotate-8" />
      </span>

      <svg
        viewBox="0 0 800 24"
        preserveAspectRatio="none"
        className="relative z-10 w-full h-[10px] sm:h-[11px] block"
        aria-hidden="true"
      >
        <defs>
          {/* Soft snowy crest fading cleanly into cool ice-blue at the contact seam */}
          <linearGradient id={fillGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f8fafc" stopOpacity="0.95" />
            <stop offset="55%" stopColor="#e2effd" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#cbdcf2" stopOpacity="0.82" />
          </linearGradient>
          {/* Smooth horizontal taper so both tips melt gently into the rounded corner shoulders */}
          <linearGradient id={edgeFadeId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="4%" stopColor="#ffffff" stopOpacity="0.88" />
            <stop offset="9%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="91%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="96%" stopColor="#ffffff" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
          <mask id={maskId}>
            <rect width="800" height="24" fill={`url(#${edgeFadeId})`} />
          </mask>
        </defs>

        <g mask={`url(#${maskId})`}>
          {/* Full organic snow mound seated flush along y=24 (overlaps 2px onto top glass border: zero gap) */}
          <path
            d="M0 24
               C16 17, 46 11, 88 12
               C132 13, 168 5, 224 8
               C276 11, 314 14, 368 10
               C422 6, 468 3, 524 8
               C576 12, 618 11, 668 8
               C714 5, 756 10, 782 17
               C791 20, 796 22, 800 24 Z"
            fill={`url(#${fillGradId})`}
          />
        </g>
      </svg>
    </div>
  );
};

export const XmasFrostCorners: React.FC = () => (
  <div aria-hidden="true" data-xmas-frost="all" className="pointer-events-none absolute inset-0 z-[2] overflow-hidden rounded-[inherit]">
    <FrostCornerSvg className="absolute top-0 left-0" />
    <FrostCornerSvg className="absolute top-0 right-0 -scale-x-100" />
    <FrostCornerSvg className="absolute bottom-0 left-0 -scale-y-100" />
    <FrostCornerSvg className="absolute bottom-0 right-0 -scale-x-100 -scale-y-100" />
  </div>
);

/** Chunky, plush chestnut-brown reindeer antler (filled silhouette with soft felt shading & warm rim) */
const AntlerBranchSvg: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => {
  const fillId = useId();
  const hiId = useId();
  return (
    <svg
      viewBox="0 0 64 76"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        {/* Warm plush chestnut-brown felt shading */}
        <linearGradient id={fillId} x1="18%" y1="4%" x2="82%" y2="96%">
          <stop offset="0%" stopColor="#D48440" />
          <stop offset="42%" stopColor="#A55722" />
          <stop offset="82%" stopColor="#7C3C14" />
          <stop offset="100%" stopColor="#5C2A0C" />
        </linearGradient>
        {/* Subtle warm caramel inner rim sheen so brown antlers pop cleanly on dark glass */}
        <linearGradient id={hiId} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor="#F6C58F" stopOpacity="0.82" />
          <stop offset="55%" stopColor="#C87A3B" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#4A2008" stopOpacity="0.7" />
        </linearGradient>
      </defs>
      {/* Plump rounded left reindeer antler matching felt reference:
          base stem + lower outer brow nub + 3-lobed outer palm + middle inner nub + 3-lobed top crown */}
      <path
        d="M44 73
           L54 70
           C52 61, 49 52, 46 44
           C51 39, 55 34, 56 29
           C57 25, 53 22, 49 24
           C46 26, 44 29, 42 32
           C40 27, 39 22, 39 17
           C40 12, 37 8, 33 9
           C30 10, 29 13, 29 16
           C27 10, 23 3, 18 3
           C14 3, 12 7, 14 12
           C16 15, 17 17, 17 18
           C13 15, 8 15, 7 19
           C6 22, 9 26, 15 29
           C21 32, 27 36, 30 41
           C26 38, 22 33, 17 31
           C13 29, 10 32, 11 36
           C11 37, 12 38, 12 38
           C8 35, 3 36, 3 40
           C3 43, 6 45, 9 46
           C5 46, 2 49, 4 53
           C6 56, 12 56, 19 54
           C26 53, 32 54, 36 58
           C38 60, 39 62, 40 65
           C36 61, 30 58, 26 60
           C23 62, 24 67, 29 70
           C34 72, 39 73, 44 73 Z"
        fill={`url(#${fillId})`}
        stroke={`url(#${hiId})`}
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      {/* Subtle plush center highlight streak for 3D felt warmth */}
      <path
        d="M46 65 C44 55, 39 45, 33 34 C28 26, 23 18, 19 10 M31 46 C24 44, 17 44, 10 47"
        stroke="#F6C58F"
        strokeOpacity="0.28"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
};

/** #1 — Merry Christmas tag framed by chunky plush brown reindeer antlers */
export const XmasMerryTag: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span
    data-xmas-merry-tag="true"
    className={`inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-rose-500/[0.14] via-amber-500/[0.10] to-sky-300/[0.08] border border-amber-200/25 px-3 py-1 text-[11px] font-medium text-amber-100 tracking-wide shadow-[0_0_16px_rgba(251,191,36,0.14)] ${className}`}
  >
    <AntlerBranchSvg className="w-4 h-4 shrink-0 drop-shadow-[0_1px_3px_rgba(0,0,0,0.45)]" />
    <SnowflakeThinIcon className="w-3 h-3 text-amber-200 shrink-0" />
    <span>Merry Christmas</span>
    <AntlerBranchSvg className="w-4 h-4 -scale-x-100 shrink-0 drop-shadow-[0_1px_3px_rgba(0,0,0,0.45)]" />
  </span>
);

/** #3 — Cute chunky brown reindeer antlers perched atop the DVA round logo (Navbar & /login) */
export const XmasLogoAntlers: React.FC<{ size?: 'sm' | 'md' | 'lg' }> = ({ size = 'sm' }) => {
  const layout =
    size === 'lg'
      ? { wrap: '-top-6 -inset-x-4', antler: 'w-11 h-11' }
      : size === 'md'
        ? { wrap: '-top-3.5 -inset-x-2', antler: 'w-6 h-6' }
        : { wrap: '-top-3 -inset-x-2', antler: 'w-5 h-5' };

  return (
    <span
      aria-hidden="true"
      data-xmas-logo-antlers={size}
      className={`pointer-events-none select-none absolute ${layout.wrap} z-20 flex items-end justify-between drop-shadow-[0_2px_6px_rgba(0,0,0,0.55)]`}
    >
      <AntlerBranchSvg className={`${layout.antler} -rotate-6`} />
      <AntlerBranchSvg className={`${layout.antler} -scale-x-100 rotate-6`} />
    </span>
  );
};

/** #4 — Plush brown antler crest hugging the Submit button icon */
export const XmasSubmitAntlers: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="relative inline-flex items-center gap-1.5" data-xmas-submit-antlers="true">
    <AntlerBranchSvg className="w-5 h-5 -rotate-6 drop-shadow-[0_1px_4px_rgba(0,0,0,0.5)] shrink-0" />
    {children}
    <AntlerBranchSvg className="w-5 h-5 -scale-x-100 rotate-6 drop-shadow-[0_1px_4px_rgba(0,0,0,0.5)] shrink-0" />
  </span>
);

/** Ultra-thin feathered snow dust resting gently on the upper rim of festive Submit buttons */
export const XmasButtonSnowRim: React.FC = () => {
  const maskId = useId();
  const fadeId = useId();
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none select-none absolute -top-[4px] inset-x-7 sm:inset-x-10 z-20 block"
    >
      <svg viewBox="0 0 400 10" preserveAspectRatio="none" className="w-full h-[5px] block">
        <defs>
          <linearGradient id={fadeId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="10%" stopColor="#ffffff" stopOpacity="0.95" />
            <stop offset="90%" stopColor="#ffffff" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
          <mask id={maskId}>
            <rect width="400" height="10" fill={`url(#${fadeId})`} />
          </mask>
        </defs>
        <path
          mask={`url(#${maskId})`}
          d="M0 10 C22 5, 60 3, 108 5 C156 7, 194 2, 248 4 C302 6, 344 3, 380 6 C390 7, 396 9, 400 10 Z"
          fill="#fef9c3"
          fillOpacity="0.88"
        />
      </svg>
    </span>
  );
};

const FestiveSparkleStar: React.FC<{ className?: string; color?: string }> = ({
  className = 'w-4 h-4',
  color = '#BAE6FD',
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M12 2L13.8 9.2L21 12L13.8 14.8L12 22L10.2 14.8L3 12L10.2 9.2L12 2Z"
      fill={color}
    />
  </svg>
);

const FestiveSnowAsterisk: React.FC<{ className?: string; color?: string }> = ({
  className = 'w-3.5 h-3.5',
  color = '#E0F2FE',
}) => (
  <svg viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" className={className} aria-hidden="true">
    <path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" />
  </svg>
);

export const XmasHomeBannerSection: React.FC<{ commercePaused?: boolean }> = ({ commercePaused = false }) => {
  const [hiddenImgs, setHiddenImgs] = useState<Record<string, boolean>>({});
  const hideImg = (key: string) => setHiddenImgs((prev) => ({ ...prev, [key]: true }));

  return (
    <section aria-label="Merry Christmas — DVA Volleyball Club" data-xmas-home-section="true" className="relative py-12 sm:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative z-10 flex flex-col items-center text-center">
            {/* Top Pill + Script-Inspired Title */}
            <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-300/[0.08] border border-sky-200/25 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-sky-200 mb-3">
              <SnowflakeThinIcon className="w-3.5 h-3.5 text-sky-300 shrink-0" />
              <span>Seasonal Special • Winter 2026</span>
            </span>

            <h2 className="font-heading font-black italic text-3xl sm:text-5xl leading-tight px-3 py-1 text-transparent bg-clip-text bg-gradient-to-r from-sky-100 via-white to-amber-200 tracking-tight md:drop-shadow-[0_4px_20px_rgba(186,230,253,0.22)]">
              Merry Christmas
            </h2>

            {/* Transparent Multi-Subject Cutout Stage (floats directly over the open page canvas) */}
            <div className="relative w-full max-w-3xl mx-auto mt-5 sm:mt-7 mb-4 sm:mb-6 pt-3 pb-2">
              {/* Soft atmospheric glow behind the center tree for spatial depth */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-56 h-56 sm:w-80 sm:h-72 rounded-full bg-[radial-gradient(circle,rgba(251,191,36,0.12)_0%,rgba(125,211,252,0.08)_45%,transparent_72%)]"
              />

              {/* Floating storybook stars & snow asterisks scattered around the transparent cutouts */}
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-visible">
                <FestiveSnowAsterisk className="w-3.5 h-3.5 sm:w-4 sm:h-4 absolute top-3 left-[8%] sm:left-[12%] opacity-75" color="#E0F2FE" />
                <FestiveSparkleStar className="w-4 h-4 sm:w-5 sm:h-5 absolute top-1 left-[27%] sm:left-[28%] opacity-80" color="#FBBF24" />
                <FestiveSnowAsterisk className="w-3 h-3 sm:w-3.5 sm:h-3.5 absolute top-14 left-[3%] sm:left-[7%] opacity-60" color="#BAE6FD" />
                <FestiveSnowAsterisk className="w-3.5 h-3.5 sm:w-4 sm:h-4 absolute top-2 right-[28%] opacity-75" color="#F8FAFC" />
                <FestiveSparkleStar className="w-4 h-4 sm:w-5 sm:h-5 absolute top-1 right-[10%] sm:right-[13%] opacity-80" color="#FDA4AF" />
                <FestiveSparkleStar className="w-3.5 h-3.5 sm:w-4 sm:h-4 absolute top-16 right-[4%] sm:right-[8%] opacity-75" color="#7DD3FC" />
                <FestiveSnowAsterisk className="w-3 h-3 absolute bottom-10 left-[32%] opacity-55 hidden sm:block" color="#FDE68A" />
                <FestiveSnowAsterisk className="w-3 h-3 absolute bottom-12 right-[32%] opacity-55 hidden sm:block" color="#BAE6FD" />
              </div>

              {/* 3 Separate Transparent WebP Cutouts with Staggered Depth */}
              <div
                data-xmas-cutout-stage="true"
                className="relative z-10 flex items-end justify-center gap-1 sm:gap-6 lg:gap-10 px-1"
              >
                {/* Subject 1: Cute Waving Santa holding Mikasa V200W */}
                {!hiddenImgs.santa && (
                  <div className="relative flex flex-col items-center shrink-0 translate-y-1 transition-transform duration-300 hover:-translate-y-1">
                    <img
                      src="/images/seasonal/xmas-santa-mikasa.webp"
                      alt="Ông già Noel vẫy tay cầm bóng chuyền Mikasa V200W"
                      width={220}
                      height={290}
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                      onError={() => hideImg('santa')}
                      className="h-32 sm:h-52 lg:h-60 w-auto object-contain md:drop-shadow-[0_14px_24px_rgba(0,0,0,0.55)]"
                    />
                  </div>
                )}

                {/* Subject 2 (Center Foreground): Lush Christmas Tree with Mikasa V200W Ornaments */}
                {!hiddenImgs.tree && (
                  <div className="relative z-10 flex flex-col items-center shrink-0 transition-transform duration-300 hover:-translate-y-1">
                    <img
                      src="/images/seasonal/xmas-tree-mikasa.webp"
                      alt="Cây thông Noel treo bóng chuyền Mikasa V200W"
                      width={210}
                      height={280}
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                      onError={() => hideImg('tree')}
                      className="h-40 sm:h-64 lg:h-72 w-auto object-contain md:drop-shadow-[0_18px_30px_rgba(0,0,0,0.65)]"
                    />
                  </div>
                )}

                {/* Subject 3: Cute Baby Reindeer with Antlers, Gift Boxes & Mikasa V200W */}
                {!hiddenImgs.reindeer && (
                  <div className="relative flex flex-col items-center shrink-0 translate-y-1 transition-transform duration-300 hover:-translate-y-1">
                    <img
                      src="/images/seasonal/xmas-reindeer-mikasa.webp"
                      alt="Tuần lộc Giáng sinh có sừng bên hộp quà và bóng Mikasa V200W"
                      width={240}
                      height={240}
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                      onError={() => hideImg('reindeer')}
                      className="h-32 sm:h-52 lg:h-60 w-auto object-contain md:drop-shadow-[0_14px_24px_rgba(0,0,0,0.55)]"
                    />
                  </div>
                )}
              </div>

              {/* Subtle grounded shadow ellipse */}
              <div
                aria-hidden="true"
                className="pointer-events-none mx-auto -mt-2 h-4 w-4/5 max-w-xl rounded-full bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.48)_0%,transparent_72%)]"
              />
            </div>

            {/* Bottom Holiday Tagline + English Greeting + Glassmorphic CTAs */}
            <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.26em] text-sky-200/85">
              AND HAPPY NEW YEAR · DVA VOLLEYBALL CLUB
            </p>
            <p className="text-xs sm:text-sm text-slate-300/90 leading-relaxed max-w-xl mt-2.5">
              Wishing Hanoi&apos;s volleyball community a peaceful and joyful Christmas season!
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 mt-5">
              <Link
                to={commercePaused ? '/pricing' : '/services/court-booking'}
                className="group/xmas inline-flex items-center justify-center gap-2 h-10 px-5 rounded-xl text-[13px] font-semibold text-white bg-gradient-to-r from-sky-500/85 via-blue-600/85 to-indigo-600/85 hover:from-sky-400 hover:via-blue-500 hover:to-indigo-500 border border-sky-200/30 shadow-[0_4px_18px_rgba(56,189,248,0.22)] transition-all duration-200 active:scale-[0.98] whitespace-nowrap"
              >
                <Calendar className="w-4 h-4 shrink-0" />
                <span>{commercePaused ? 'View Pricing' : 'Book Court'}</span>
                <ArrowRight className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover/xmas:translate-x-0.5" />
              </Link>

              <Link
                to="/tournaments"
                className="group/xmas-sec inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl text-[13px] font-medium text-sky-100 hover:text-white bg-white/[0.05] hover:bg-white/[0.11] border border-sky-200/20 hover:border-sky-200/40 transition-all duration-200 active:scale-[0.98] whitespace-nowrap"
              >
                <Trophy className="w-4 h-4 text-amber-300 shrink-0" />
                <span>View Tournaments</span>
                <ArrowRight className="w-4 h-4 text-sky-300/80 group-hover/xmas-sec:translate-x-0.5 transition-transform shrink-0" />
              </Link>
            </div>
        </div>
      </div>
    </section>
  );
};

