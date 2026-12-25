import React, { useState, useEffect, useRef } from 'react';
import { ArrowUp } from 'lucide-react';

const RING_RADIUS = 20;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export const BackToTop: React.FC = () => {
  const [isVisible, setIsVisible] = useState(false);
  const circleRef = useRef<SVGCircleElement | null>(null);
  const visibleRef = useRef(false);

  useEffect(() => {
    let rafId = 0;

    const updateScroll = () => {
      rafId = 0;
      const scrollY = window.scrollY;
      const nextVisible = scrollY > 300;
      if (nextVisible !== visibleRef.current) {
        visibleRef.current = nextVisible;
        setIsVisible(nextVisible);
      }
      if (circleRef.current) {
        const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
        const progress = maxScroll > 0 ? Math.min(1, Math.max(0, scrollY / maxScroll)) : 0;
        circleRef.current.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - progress));
      }
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateScroll);
    };

    updateScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!isVisible) return null;

  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label="Back to top"
      title="Back to top"
      className="fixed bottom-5 right-5 z-40 w-11 h-11 rounded-full bg-[#0B0E14]/90 md:bg-[#0B0E14]/85 md:backdrop-blur-md border border-white/[0.14] text-slate-200 hover:text-white hover:border-orange-500/50 shadow-[0_8px_24px_rgba(0,0,0,0.45)] flex items-center justify-center cursor-pointer active:scale-95 transition-colors duration-200 focus:outline-none focus-visible:ring-1 focus-visible:ring-orange-500/50 group"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 44 44"
        className="pointer-events-none absolute inset-0 w-full h-full -rotate-90"
      >
        <defs>
          <linearGradient id="dva-back-to-top-ring" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#dc2626" />
            <stop offset="100%" stopColor="#f97316" />
          </linearGradient>
        </defs>
        <circle
          ref={circleRef}
          cx="22"
          cy="22"
          r={RING_RADIUS}
          fill="none"
          stroke="url(#dva-back-to-top-ring)"
          strokeWidth={2}
          strokeLinecap="round"
          strokeDasharray={RING_CIRCUMFERENCE}
          strokeDashoffset={RING_CIRCUMFERENCE}
        />
      </svg>
      <ArrowUp className="relative z-10 w-4 h-4 stroke-[2.25] group-hover:-translate-y-0.5 transition-transform" />
    </button>
  );
};
