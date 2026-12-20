import React, { useEffect, useRef, useState } from 'react';

const prefersReduced = () =>
  typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

export const onSpotlightMove = (e: React.MouseEvent<HTMLElement>) => {
  if (typeof window === 'undefined' || !window.matchMedia?.('(hover: hover)').matches) return;
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
};

export const Reveal: React.FC<{ children: React.ReactNode; delay?: number; className?: string }> = ({
  children, delay = 0, className = '',
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(() => prefersReduced() || typeof IntersectionObserver === 'undefined');

  useEffect(() => {
    if (shown || !ref.current) return;
    const io = new IntersectionObserver(([e]) => {
      if (e?.isIntersecting) { setShown(true); io.disconnect(); }
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [shown]);

  return (
    <div
      ref={ref}
      style={delay > 0 ? { transitionDelay: `${Math.min(delay, 280)}ms` } : undefined}
      className={`transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${shown ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-5'} ${className}`}
    >
      {children}
    </div>
  );
};

export const ScrollProgressBar: React.FC<{ resetKey?: string }> = ({ resetKey }) => {
  const barRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (barRef.current) barRef.current.style.transform = `scaleX(${max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0})`;
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); if (raf) cancelAnimationFrame(raf); };
  }, [resetKey]);

  return (
    <div
      ref={barRef}
      aria-hidden="true"
      style={{ transform: 'scaleX(0)' }}
      className="fixed top-0 left-0 right-0 z-50 h-[2px] origin-left pointer-events-none bg-gradient-to-r from-red-600 via-orange-500 to-amber-400 will-change-transform"
    />
  );
};

export const AnimatedNumber: React.FC<{
  value: number; duration?: number; active?: boolean; pad?: number; prefix?: string; suffix?: string;
  format?: (n: number) => string; className?: string;
}> = ({ value, duration = 900, active = true, pad, prefix = '', suffix = '', format, className }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const lastRef = useRef(0);
  const [inView, setInView] = useState(() => prefersReduced() || typeof IntersectionObserver === 'undefined');
  const [display, setDisplay] = useState(() => (prefersReduced() ? value : 0));

  useEffect(() => {
    if (!active || inView || !ref.current) return;
    const io = new IntersectionObserver(([e]) => {
      if (e?.isIntersecting) { setInView(true); io.disconnect(); }
    }, { threshold: 0.1 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [active, inView]);

  useEffect(() => {
    if (!active || !inView) return;
    if (prefersReduced() || value === lastRef.current) { lastRef.current = value; setDisplay(value); return; }
    const from = lastRef.current;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const next = t < 1 ? from + (value - from) * (1 - (1 - t) ** 3) : value;
      lastRef.current = next;
      setDisplay(next);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration, active, inView]);

  const n = Math.round(display);
  return <span ref={ref} className={className}>{format ? format(n) : `${prefix}${pad ? String(n).padStart(pad, '0') : n}${suffix}`}</span>;
};
