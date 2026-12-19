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
    className="w-[180px] sm:w-[250px] h-auto drop-shadow-[0_0_10px_rgba(186,230,253,0.32)]"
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

  // Pure HTML5 Canvas particle engine (<= 35 desktop, <= 16 mobile, pauses when hidden)
  useEffect(() => {
    if (theme === 'NONE') return;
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
      {/* Full-viewport single-layer Canvas for seasonal particles (never blocks clicks/scroll) */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        data-seasonal-canvas={theme}
        className="fixed inset-0 z-30 pointer-events-none dva-gpu-layer"
      />

      {theme === 'WINTER_XMAS' && (
        <>
          {/* Subtle Top Frost Edge Strip */}
          <div
            aria-hidden="true"
            className="fixed top-0 inset-x-0 bg-gradient-to-b from-sky-200/15 to-transparent h-16 pointer-events-none z-30"
          />

          {/* Santa Claus & Antlered Reindeer Sleigh gliding smoothly across the upper sky (22s cycle) */}
          <div
            aria-hidden="true"
            data-seasonal-santa="true"
            className="fixed top-[4.65rem] sm:top-[5.15rem] left-0 right-0 z-30 pointer-events-none overflow-hidden h-20"
          >
            <div className="dva-santa-flight inline-block opacity-55 sm:opacity-65">
              <SantaReindeerSleighSvg />
            </div>
          </div>

          {/* Bottom-Left Realistic Christmas Tree with Mikasa V200W Volleyball Ornaments + Merry Christmas Pill */}
          {!treeDismissed && (
            <aside
              aria-label="DVA Christmas Decoration"
              data-seasonal-tree="true"
              className="fixed bottom-20 left-3 sm:bottom-4 sm:left-4 z-40 pointer-events-none flex flex-col items-center gap-1 select-none"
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
                  decoding="async"
                  draggable={false}
                  className="w-[70px] sm:w-[104px] h-auto object-contain drop-shadow-[0_10px_22px_rgba(0,0,0,0.55)]"
                />
              </div>
              <div className="bg-white/[0.05] backdrop-blur-md border border-sky-200/20 rounded-full px-3.5 py-1.5 text-xs font-medium text-sky-100 shadow-[0_6px_18px_rgba(0,0,0,0.35)] whitespace-nowrap">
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

/** Crystalline ice-frost corner frond (mirrored cleanly across corners) */
const FrostCornerSvg: React.FC<{ className?: string }> = ({ className = '' }) => {
  const gradId = useId();
  return (
    <svg
      viewBox="0 0 112 112"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`w-20 h-20 sm:w-28 sm:h-28 pointer-events-none select-none ${className}`}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={gradId} cx="0%" cy="0%" r="100%">
          <stop offset="0%" stopColor="#bae6fd" stopOpacity="0.34" />
          <stop offset="45%" stopColor="#7dd3fc" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Soft icy glass rim mist */}
      <rect width="112" height="112" fill={`url(#${gradId})`} />
      {/* Delicate crystal ice needles */}
      <g stroke="#bae6fd" strokeLinecap="round" strokeLinejoin="round">
        <path d="M2 2 L44 44" strokeWidth="1.1" strokeOpacity="0.6" />
        <path d="M16 16 L16 5 M16 16 L5 16" strokeWidth="1" strokeOpacity="0.55" />
        <path d="M28 28 L28 14 M28 28 L14 28" strokeWidth="0.9" strokeOpacity="0.45" />
        <path d="M38 38 L38 27 M38 38 L27 38" strokeWidth="0.75" strokeOpacity="0.35" />
        <path d="M2 6 L68 6 M22 6 L30 14 M42 6 L50 13 M56 6 L62 11" strokeWidth="0.85" strokeOpacity="0.48" />
        <path d="M6 2 L6 68 M6 22 L14 30 M6 42 L13 50 M6 56 L11 62" strokeWidth="0.85" strokeOpacity="0.48" />
      </g>
      {/* Tiny glistening ice-crystal sparkles */}
      <circle cx="20" cy="11" r="1.1" fill="#e0f2fe" fillOpacity="0.7" />
      <circle cx="11" cy="20" r="1.1" fill="#e0f2fe" fillOpacity="0.7" />
      <circle cx="34" cy="18" r="0.9" fill="#7dd3fc" fillOpacity="0.6" />
      <circle cx="18" cy="34" r="0.9" fill="#7dd3fc" fillOpacity="0.6" />
      <circle cx="48" cy="12" r="0.8" fill="#bae6fd" fillOpacity="0.5" />
      <circle cx="12" cy="48" r="0.8" fill="#bae6fd" fillOpacity="0.5" />
    </svg>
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

export const XmasMerryTag: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span
    data-xmas-merry-tag="true"
    className={`inline-flex items-center gap-1.5 rounded-full bg-sky-300/[0.08] border border-sky-200/25 px-3 py-1 text-[11px] font-medium text-sky-100 tracking-wide shadow-[0_0_16px_rgba(125,211,252,0.14)] ${className}`}
  >
    <SnowflakeThinIcon className="w-3.5 h-3.5 text-sky-300 shrink-0" />
    <span>Merry Christmas</span>
  </span>
);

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
    <section aria-label="Merry Christmas — DVA Volleyball Club" data-xmas-home-section="true" className="py-10 sm:py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-white/[0.025] backdrop-blur-md border border-sky-200/20 overflow-hidden relative shadow-[0_20px_56px_rgba(0,0,0,0.38)] px-5 py-8 sm:px-10 sm:py-11">
          {/* Delicate crystalline frost corners — strictly pointer-events-none, preserves transparent glass */}
          <XmasFrostCorners />

          {/* Subtle top specular icy highlight line */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-sky-200/35 to-transparent"
          />

          <div className="relative z-10 flex flex-col items-center text-center">
            {/* Top Pill + Script-Inspired Title */}
            <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-300/[0.08] border border-sky-200/25 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-sky-200 mb-3">
              <SnowflakeThinIcon className="w-3.5 h-3.5 text-sky-300 shrink-0" />
              <span>Seasonal Special • Winter 2026</span>
            </span>

            <h2 className="font-heading font-black italic text-3xl sm:text-5xl text-transparent bg-clip-text bg-gradient-to-r from-sky-100 via-white to-amber-200 tracking-tight drop-shadow-[0_4px_20px_rgba(186,230,253,0.22)]">
              Merry Christmas
            </h2>

            {/* Transparent Multi-Subject Cutout Stage (reveals frosted glass & ambient mesh behind every subject) */}
            <div className="relative w-full max-w-3xl mx-auto mt-5 sm:mt-7 mb-4 sm:mb-6 pt-3 pb-2">
              {/* Soft atmospheric glow behind the center tree for spatial depth (no opaque backdrop) */}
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
                      className="h-32 sm:h-52 lg:h-60 w-auto object-contain drop-shadow-[0_14px_24px_rgba(0,0,0,0.55)]"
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
                      className="h-40 sm:h-64 lg:h-72 w-auto object-contain drop-shadow-[0_18px_30px_rgba(0,0,0,0.65)]"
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
                      className="h-32 sm:h-52 lg:h-60 w-auto object-contain drop-shadow-[0_14px_24px_rgba(0,0,0,0.55)]"
                    />
                  </div>
                )}
              </div>

              {/* Subtle grounded shadow ellipse on the transparent glass stage */}
              <div
                aria-hidden="true"
                className="pointer-events-none mx-auto -mt-2 h-4 w-4/5 max-w-xl rounded-full bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.48)_0%,transparent_72%)]"
              />
            </div>

            {/* Bottom Holiday Tagline + Greeting + Glassmorphic CTAs */}
            <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.26em] text-sky-200/85">
              AND HAPPY NEW YEAR · DVA VOLLEYBALL CLUB
            </p>
            <p className="text-xs sm:text-sm text-slate-300/90 leading-relaxed max-w-xl mt-2.5">
              Chúc cộng đồng bóng chuyền Hà Nội một mùa Giáng Sinh an lành và năm mới bùng nổ trên mặt sân Taraflex cùng bóng thi đấu Mikasa V200W!
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 mt-5">
              <Link
                to={commercePaused ? '/pricing' : '/services/court-booking'}
                className="group/xmas inline-flex items-center justify-center gap-2 h-10 px-5 rounded-xl text-[13px] font-semibold text-white bg-gradient-to-r from-sky-500/85 via-blue-600/85 to-indigo-600/85 hover:from-sky-400 hover:via-blue-500 hover:to-indigo-500 border border-sky-200/30 shadow-[0_4px_18px_rgba(56,189,248,0.22)] transition-all duration-200 active:scale-[0.98] whitespace-nowrap"
              >
                <Calendar className="w-4 h-4 shrink-0" />
                <span>{commercePaused ? 'Xem bảng giá sân' : 'Book Court'}</span>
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
      </div>
    </section>
  );
};

