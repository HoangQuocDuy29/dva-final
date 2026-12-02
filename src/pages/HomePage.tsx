import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { 
  Calendar, 
  UserPlus, 
  Trophy, 
  ShieldCheck, 
  Award, 
  Flame, 
  ArrowRight, 
  CheckCircle,
  Clock,
  Sparkles,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { Court, Player, NewsPost, LeadershipMember } from '../types';
import { homeService, leadershipService } from '../services/api';
import { formatEnglishDate } from '../utils/date';
import { optimizeCloudinaryUrl } from '../utils/cloudinary';
import { DEFAULT_LEADERSHIP_FALLBACK, getLeadershipInitials, getLeadershipTheme } from '../utils/leadership';
import { SlowServerPill } from '../components/common/GlassLoading';

const LeadershipCard: React.FC<{ member: LeadershipMember }> = ({ member }) => {
  const theme = getLeadershipTheme(member.accentColor);
  return (
    <div
      className={`w-[280px] sm:w-[320px] min-h-[390px] shrink-0 dva-glass-card p-6 flex flex-col justify-between shadow-xl group hover:shadow-2xl hover:-translate-y-1 ${theme.hoverBorder} select-none`}
    >
      <div className="space-y-4">
        <div className={`w-20 h-20 rounded-2xl bg-gradient-to-br ${theme.avatarGradient} overflow-hidden relative flex items-center justify-center font-athletic font-black text-2xl text-white shadow-lg mx-auto`}>
          {member.avatarUrl ? (
            <img
              src={optimizeCloudinaryUrl(member.avatarUrl, 'thumb')}
              alt={member.name}
              width={80}
              height={80}
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover relative z-10"
              onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
            />
          ) : null}
          <span className="absolute inset-0 flex items-center justify-center font-athletic font-black text-2xl text-white">
            {getLeadershipInitials(member.name)}
          </span>
        </div>

        <div className="text-center space-y-1">
          <span className={`px-2.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider border inline-block ${theme.badgeColor}`}>
            {member.badgeRole}
          </span>
          <h3 className="font-heading font-black text-lg text-white">
            {member.name}
          </h3>
          <p className={`text-[11px] font-semibold ${theme.subtitleColor}`}>
            {member.subtitle}
          </p>
        </div>

        <p className="text-xs text-slate-400 leading-relaxed text-center">
          {member.bio}
        </p>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-800/80 text-[11px] text-center text-slate-500 font-mono">
        {member.footerRole}
      </div>
    </div>
  );
};

export const HomePage: React.FC = () => {
  const [initialCache] = useState(() => homeService.getCachedSummary());
  const [courts, setCourts] = useState<Court[]>(() => initialCache?.data.courts ?? []);
  const [seniorCaptainData, setSeniorCaptainData] = useState<Player | null>(() => initialCache?.data.seniorCaptain ?? null);
  const [news, setNews] = useState<NewsPost[]>(() => initialCache?.data.news ?? []);
  const [leadershipMembers, setLeadershipMembers] = useState<LeadershipMember[]>(
    () => leadershipService.getCachedPublic() || DEFAULT_LEADERSHIP_FALLBACK
  );
  const [isLoading, setIsLoading] = useState<boolean>(() => !initialCache);

  // Leadership slider refs & state
  const sliderRef = useRef<HTMLDivElement>(null);
  const setMeasureRef = useRef<HTMLDivElement>(null);
  const [singleSetWidth, setSingleSetWidth] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const isHoveredRef = useRef(false);
  const isInteractingRef = useRef(false);
  const isDraggingRef = useRef(false);
  const startXRef = useRef(0);
  const startScrollLeftRef = useRef(0);
  const currentScrollPosRef = useRef(0);
  const resumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Measure single set width on mount and on resize
  useEffect(() => {
    const updateWidth = () => {
      if (setMeasureRef.current) {
        const width = setMeasureRef.current.offsetWidth;
        if (width > 0) {
          setSingleSetWidth(width);
          if (sliderRef.current && currentScrollPosRef.current === 0) {
            sliderRef.current.scrollLeft = width;
            currentScrollPosRef.current = width;
          }
        }
      }
    };

    updateWidth();
    const timer = setTimeout(updateWidth, 120);
    window.addEventListener('resize', updateWidth);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', updateWidth);
    };
  }, [leadershipMembers.length]);

  // Smooth continuous auto-sliding loop (pauses off-screen via IntersectionObserver & respects prefers-reduced-motion)
  useEffect(() => {
    const container = sliderRef.current;
    if (singleSetWidth <= 0 || !container) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    let animId = 0;
    let inView = true;
    const speed = 0.7;

    const step = () => {
      if (!inView) {
        animId = 0;
        return;
      }
      if (!isHoveredRef.current && !isInteractingRef.current && !isDraggingRef.current && sliderRef.current) {
        currentScrollPosRef.current -= speed;
        if (currentScrollPosRef.current <= 0) {
          currentScrollPosRef.current += singleSetWidth;
        } else if (currentScrollPosRef.current >= 2 * singleSetWidth) {
          currentScrollPosRef.current -= singleSetWidth;
        }
        sliderRef.current.scrollLeft = currentScrollPosRef.current;
      }
      animId = requestAnimationFrame(step);
    };

    const startLoop = () => {
      if (!animId && inView) animId = requestAnimationFrame(step);
    };
    const observer =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            ([entry]) => {
              inView = Boolean(entry?.isIntersecting);
              if (inView) startLoop();
            },
            { rootMargin: '120px 0px' }
          )
        : null;
    observer?.observe(container);
    startLoop();
    return () => {
      observer?.disconnect();
      if (animId) cancelAnimationFrame(animId);
    };
  }, [singleSetWidth]);

  // Global mouse up to reliably stop drag even when releasing outside container
  useEffect(() => {
    const handleGlobalMouseUp = () => {
      if (isDraggingRef.current) {
        isDraggingRef.current = false;
        if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
        resumeTimerRef.current = setTimeout(() => {
          isInteractingRef.current = false;
          if (!isHoveredRef.current) {
            setIsPaused(false);
          }
        }, 1500);
      }
    };

    window.addEventListener('mouseup', handleGlobalMouseUp);
    return () => window.removeEventListener('mouseup', handleGlobalMouseUp);
  }, []);

  // Handle user scroll (manual swipe or trackpad)
  const handleSliderScroll = () => {
    const container = sliderRef.current;
    if (!container || singleSetWidth <= 0) return;

    if (isInteractingRef.current || isDraggingRef.current) {
      currentScrollPosRef.current = container.scrollLeft;
    }

    // Seamless infinite wrap during manual scrolling
    if (container.scrollLeft <= 10) {
      container.scrollLeft += singleSetWidth;
      currentScrollPosRef.current = container.scrollLeft;
      if (isDraggingRef.current) {
        startScrollLeftRef.current += singleSetWidth;
      }
    } else if (container.scrollLeft >= 2 * singleSetWidth - 10) {
      container.scrollLeft -= singleSetWidth;
      currentScrollPosRef.current = container.scrollLeft;
      if (isDraggingRef.current) {
        startScrollLeftRef.current -= singleSetWidth;
      }
    }
  };

  // Mouse drag handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    const container = sliderRef.current;
    if (!container) return;
    isDraggingRef.current = true;
    isInteractingRef.current = true;
    setIsPaused(true);
    startXRef.current = e.pageX - container.offsetLeft;
    startScrollLeftRef.current = container.scrollLeft;
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDraggingRef.current || !sliderRef.current) return;
    e.preventDefault();
    const x = e.pageX - sliderRef.current.offsetLeft;
    const walk = (x - startXRef.current) * 1.3;
    sliderRef.current.scrollLeft = startScrollLeftRef.current - walk;
    currentScrollPosRef.current = sliderRef.current.scrollLeft;
  };

  // Mouse hover handlers
  const handleMouseEnter = () => {
    isHoveredRef.current = true;
    setIsPaused(true);
  };

  const handleMouseLeave = () => {
    isHoveredRef.current = false;
    if (!isInteractingRef.current && !isDraggingRef.current) {
      setIsPaused(false);
    }
  };

  // Touch swipe handlers
  const handleTouchStart = () => {
    isInteractingRef.current = true;
    setIsPaused(true);
    if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
  };

  const handleTouchEnd = () => {
    if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
    resumeTimerRef.current = setTimeout(() => {
      isInteractingRef.current = false;
      if (!isHoveredRef.current) {
        setIsPaused(false);
      }
    }, 1500);
  };

  // Manual step button navigation
  const handleManualScroll = (direction: 'left' | 'right') => {
    const container = sliderRef.current;
    if (!container) return;

    isInteractingRef.current = true;
    setIsPaused(true);
    if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
    resumeTimerRef.current = setTimeout(() => {
      isInteractingRef.current = false;
      if (!isHoveredRef.current) {
        setIsPaused(false);
      }
    }, 2500);

    const stepOffset = direction === 'left' ? -344 : 344;
    container.scrollBy({ left: stepOffset, behavior: 'smooth' });
  };

  useEffect(() => {
    let cancelled = false;
    leadershipService
      .getPublic()
      .then((rows) => {
        if (!cancelled && Array.isArray(rows) && rows.length > 0) {
          setLeadershipMembers(rows);
        }
      })
      .catch((err) => {
        console.error('[HomePage] Error loading leadership team:', err);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (initialCache && !initialCache.isStale) return;
    if (!initialCache) setIsLoading(true);
    homeService
      .getSummary({ forceRefresh: Boolean(initialCache?.isStale) })
      .then((summary) => {
        setCourts(summary.courts);
        setSeniorCaptainData(summary.seniorCaptain);
        setNews(summary.news);
      })
      .catch((err) => {
        console.error('[HomePage] Error loading homepage data:', err);
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, []);

  const seniorCaptain =
    seniorCaptainData ||
    ({ fullName: 'Hoàng Quốc Duy', jerseyNumber: 17, spikeTouch: 285, blockTouch: 270 } as Player);
  const latestNews = news.slice(0, 3);

  return (
    <div className="min-h-screen bg-[#0B0F19] text-white">
      
      {/* HERO SECTION */}
      <section className="relative -mt-20 pt-36 lg:pt-44 pb-16 lg:pb-24 bg-transparent text-white overflow-x-clip border-b border-white/[0.06]">
        
        {/* Subtle background ambient sports graphics */}
        <div className="absolute inset-0 opacity-20 pointer-events-none">
          <div className="absolute -top-40 -right-40 w-96 h-96 rounded-full bg-red-600 blur-3xl"></div>
          <div className="absolute -bottom-40 -left-40 w-96 h-96 rounded-full bg-orange-500 blur-3xl"></div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            
            {/* Left Column: Value Proposition & CTAs */}
            <div className="lg:col-span-7 space-y-6">
              
              <div className="inline-flex items-center gap-2 text-xs font-bold text-orange-400 bg-orange-950/60 border border-orange-800/80 px-3 py-1.5 rounded-full">
                <Flame className="w-4 h-4 text-orange-500" />
                <span className="tracking-widest uppercase">DVA Volleyball Club · Hanoi Sports Arena</span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-tight text-white font-heading">
                Elite Athleticism. <br />
                <span className="bg-gradient-to-r from-red-500 via-orange-500 to-amber-400 bg-clip-text text-transparent">
                  Championship Mindset.
                </span>
              </h1>

              <p className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
                Connecting Hanoi's vibrant volleyball community with <strong>international players</strong>, offering comprehensive local volleyball services—from high-energy open sessions on tournament-grade <strong>Taraflex courts</strong> to official <strong>Mikasa V200W</strong> match play and professional <strong>5-1 rotational coaching</strong>.
              </p>

              {/* Primary CTAs */}
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Link
                  to="/services/court-booking"
                  className="px-7 py-4 rounded-2xl font-bold text-sm text-white bg-gradient-to-r from-red-600 to-orange-500 hover:brightness-110 shadow-xl shadow-red-900/40 hover:scale-[1.02] transition-all flex items-center gap-2"
                >
                  <Calendar className="w-4 h-4" />
                  <span>Book Court Online</span>
                </Link>

                <Link
                  to="/register"
                  className="px-6 py-4 rounded-2xl font-bold text-sm text-white bg-[#161F30] hover:bg-slate-800 border border-slate-700 hover:scale-[1.02] transition-all flex items-center gap-2"
                >
                  <UserPlus className="w-4 h-4 text-orange-400" />
                  <span>Join DVA Squad</span>
                </Link>
              </div>

              {/* Guarantee highlights */}
              <div className="pt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 text-xs text-slate-400 border-t border-slate-800/80">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>550,000 VND / Hour (Min 1.5h)</span>
                </div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Free Mikasa V200W Match Ball</span>
                </div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Instant VietQR MB Bank Sync</span>
                </div>
              </div>

            </div>

            {/* Right Column: Hero Visual Card (Court Central + Captain Spotlight) */}
            <div className="lg:col-span-5">
              <div className="relative rounded-3xl overflow-hidden dva-glass-panel p-6 space-y-5">
                
                {/* Court illustration graphic with /courts/btl.webp backdrop */}
                <div className="relative h-64 rounded-2xl overflow-hidden border border-white/15 flex flex-col justify-between p-5">
                  <img src="/courts/btl.webp" alt="DVA Sports Arena" width={1280} height={720} fetchPriority="high" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-b from-[#0B0D12]/80 via-[#0B0D12]/70 to-[#0B0D12]/90" aria-hidden="true" />
                  <div className="relative z-10 flex justify-between items-start">
                    <span className="px-3 py-1 bg-red-600 text-white font-extrabold text-xs rounded-lg uppercase tracking-wider shadow">
                      CENTRAL COURT · MAIN ARENA
                    </span>
                    <span className="text-xs text-slate-200 font-mono bg-[#0B0D12]/85 px-2 py-1 rounded border border-white/15">
                      Taraflex 7.5mm
                    </span>
                  </div>

                  <div className="relative z-10 my-auto text-center space-y-2">
                    <div className="w-full h-0.5 bg-gradient-to-r from-transparent via-white/40 to-transparent"></div>
                    <div className="font-heading font-black text-2xl text-white tracking-wide drop-shadow">
                      DVA SPORTS ARENA
                    </div>
                    <p className="text-xs text-slate-200">
                      1200 Lux Glare-Free Arena Lighting · Antenna Nets
                    </p>
                  </div>

                  <div className="relative z-10 flex justify-between items-center text-xs text-slate-200 border-t border-white/15 pt-3">
                    <span className="font-semibold text-orange-400 font-mono">550,000 VND / Hour</span>
                    <span className="text-slate-300">Prime evening slots available</span>
                  </div>
                </div>

                {/* Live SENIOR Team Captain spotlight card */}
                <Link to="/players/senior" className="flex items-center gap-3.5 p-4 dva-glass-card rounded-2xl group">
                  <div className="relative shrink-0">
                    {seniorCaptain.avatarUrl ? (
                      <>
                        <img
                          src={optimizeCloudinaryUrl(seniorCaptain.avatarUrl, 'thumb')}
                          alt={seniorCaptain.fullName}
                          className="w-11 h-11 rounded-xl object-cover border border-orange-500/40"
                        />
                        <span className="absolute -bottom-1.5 -right-1.5 px-1.5 py-0.5 rounded-md bg-gradient-to-r from-red-600 to-orange-500 font-athletic font-black text-[10px] leading-none text-white shadow ring-1 ring-[#0B0D12]">
                          #{seniorCaptain.jerseyNumber || 1}
                        </span>
                      </>
                    ) : (
                      <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-red-600 to-orange-600 flex items-center justify-center font-athletic font-black text-xl text-white shadow border border-orange-500/40">
                        #{seniorCaptain.jerseyNumber || 1}
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold text-white flex flex-wrap items-center gap-2">
                      <span className="truncate">{seniorCaptain.fullName}</span>
                      <span className="text-[10px] text-orange-300 bg-orange-500/15 border border-orange-500/40 px-2 py-0.5 rounded-full font-bold whitespace-nowrap">
                        Senior Team Captain
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Spike Reach: <strong className="text-white font-mono">{seniorCaptain.spikeTouch || 285}cm</strong> · Block: <strong className="text-white font-mono">{seniorCaptain.blockTouch || 270}cm</strong>
                    </div>
                  </div>
                  <span className="p-2 text-slate-400 group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0">
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </Link>

              </div>
            </div>

          </div>
        </div>

      </section>

      {/* QUICK STATS ROW */}
      <section className="bg-white/[0.02] border-b border-white/[0.06] py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
            
            <div className="p-5 dva-glass-card">
              <div className="font-heading font-black text-3xl sm:text-4xl text-red-500 tabular-nums">
                03
              </div>
              <div className="text-xs font-bold text-slate-300 mt-1 uppercase tracking-wide">
                 Regulation Courts
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">Central Court, Court 1 & 2</div>
            </div>

            <div className="p-5 dva-glass-card">
              <div className="font-heading font-black text-3xl sm:text-4xl text-orange-400 tabular-nums">
                400+
              </div>
              <div className="text-xs font-bold text-slate-300 mt-1 uppercase tracking-wide">
                Active Club Athletes
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">Senior, Junior & Youth Squads</div>
            </div>

            <div className="p-5 dva-glass-card">
              <div className="font-heading font-black text-3xl sm:text-4xl text-white tabular-nums">
                04
              </div>
              <div className="text-xs font-bold text-slate-300 mt-1 uppercase tracking-wide">
                National Tier Coaches
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">5-1 System Specialists</div>
            </div>

            <div className="p-5 dva-glass-card">
              <div className="font-heading font-black text-3xl sm:text-4xl text-red-500 tabular-nums">
                270+
              </div>
              <div className="text-xs font-bold text-slate-300 mt-1 uppercase tracking-wide">
                Matches / Year
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">League & Tournament Play</div>
            </div>

          </div>
        </div>
      </section>

      {/* 3 REPRESENTATIVE TEAMS (Senior, Junior, Youth - as requested by admin) */}
      <section className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold text-red-500 tracking-wider uppercase">DVA Squads</span>
            <h2 className="text-3xl font-black text-white font-heading mt-1">
              3 Representative Club Squads
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Structured across 3 distinct competitive tiers: Senior (3+ Years Comp Exp), Junior (Intermediate Development), and Youth.
            </p>
          </div>
          <Link
            to="/players"
            className="text-xs font-bold text-orange-400 hover:text-orange-300 flex items-center gap-1.5"
          >
            <span>View All Team Rosters</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          
          {/* TEAM 1: SENIOR SQUAD */}
          <div className="dva-glass-card border-red-500/25 p-6 sm:p-7 shadow-2xl flex flex-col justify-between hover:border-red-500/70 relative group">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-red-950 text-red-300 border border-red-700">
                  TIER: SENIOR
                </span>
                <span className="text-xs font-mono font-bold text-orange-400">197 Roster Athletes</span>
              </div>

              <div className="h-40 rounded-2xl overflow-hidden relative bg-gradient-to-br from-red-950 via-slate-900 to-black p-4 flex flex-col justify-between border border-red-900/30">
                <img
                  src="/teams/senior.webp"
                  alt="DVA Senior Team"
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 w-full h-full object-cover opacity-40 group-hover:scale-105 transition-transform duration-500 pointer-events-none"
                  onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                />
                <div className="relative z-10 text-3xl">🏆</div>
                <div className="relative z-10">
                  <h3 className="font-heading font-black text-2xl text-white">
                    DVA Senior Team
                  </h3>
                  <p className="text-xs text-red-300 font-medium">Championship Core Squad</p>
                </div>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                Elite squad of seasoned athletes with <strong>over 3 years of competitive tournament experience</strong>. Premier team executing high-octane 5-1 offensive rotations and lock-down floor defense.
              </p>

              <div className="grid grid-cols-2 gap-2 text-[11px] bg-[#0c1017] p-3 rounded-2xl border border-slate-800">
                <div>
                  <span className="text-slate-500 block">Experience:</span>
                  <span className="font-bold text-white">&gt; 3 Years</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Formation:</span>
                  <span className="font-bold text-emerald-400">5-1 & 6-2</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Avg Height:</span>
                  <span className="font-mono font-bold text-white">180 cm</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Avg Spike Reach:</span>
                  <span className="font-mono font-bold text-orange-400">300 cm</span>
                </div>
              </div>
            </div>

            <div className="pt-5 mt-5 border-t border-slate-800">
              <Link
                to="/players/senior"
                className="w-full py-3 px-4 rounded-xl font-bold text-xs text-center block text-white bg-gradient-to-r from-red-600 to-orange-600 hover:brightness-110 transition-all shadow-md"
              >
                View Senior Squad Roster
              </Link>
            </div>
          </div>

          {/* TEAM 2: JUNIOR SQUAD */}
          <div className="dva-glass-card border-blue-500/25 p-6 sm:p-7 shadow-2xl flex flex-col justify-between hover:border-blue-500/70 relative group">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-950 text-blue-300 border border-blue-700">
                  TIER: JUNIOR
                </span>
                <span className="text-xs font-mono font-bold text-cyan-400">174 Emerging Athletes</span>
              </div>

              <div className="h-40 rounded-2xl overflow-hidden relative bg-gradient-to-br from-blue-950 via-slate-900 to-black p-4 flex flex-col justify-between border border-blue-900/30">
                <img
                  src="/teams/junior.webp"
                  alt="DVA Junior Team"
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 w-full h-full object-cover opacity-40 group-hover:scale-105 transition-transform duration-500 pointer-events-none"
                  onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                />
                <div className="relative z-10 text-3xl">⚡</div>
                <div className="relative z-10">
                  <h3 className="font-heading font-black text-2xl text-white">
                    DVA Junior Team
                  </h3>
                  <p className="text-xs text-blue-300 font-medium">Intermediate Skill Squad</p>
                </div>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                Dedicated to <strong>intermediate recreational and club players</strong> perfecting first-ball reception platform, approach biomechanics, and tactical 5-1 / 6-2 rotation flow.
              </p>

              <div className="grid grid-cols-2 gap-2 text-[11px] bg-[#0c1017] p-3 rounded-2xl border border-slate-800">
                <div>
                  <span className="text-slate-500 block">Skill Tier:</span>
                  <span className="font-bold text-white">Intermediate</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Tactical System:</span>
                  <span className="font-bold text-cyan-400">5-1</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Avg Height:</span>
                  <span className="font-mono font-bold text-white">170 cm</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Avg Spike Reach:</span>
                  <span className="font-mono font-bold text-cyan-400">280 cm</span>
                </div>
              </div>
            </div>

            <div className="pt-5 mt-5 border-t border-slate-800">
              <Link
                to="/players/junior"
                className="w-full py-3 px-4 rounded-xl font-bold text-xs text-center block text-white bg-gradient-to-r from-blue-600 to-cyan-600 hover:brightness-110 transition-all shadow-md"
              >
                View Junior Squad Roster
              </Link>
            </div>
          </div>

          {/* TEAM 3: YOUTH SQUAD */}
          <div className="dva-glass-card border-emerald-500/25 p-6 sm:p-7 shadow-2xl flex flex-col justify-between hover:border-emerald-500/70 relative group">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-950 text-emerald-300 border border-emerald-700">
                  TIER: YOUTH
                </span>
                <span className="text-xs font-mono font-bold text-emerald-400">20+ Youth Trainees</span>
              </div>

              <div className="h-40 rounded-2xl overflow-hidden relative bg-gradient-to-br from-emerald-950 via-slate-900 to-black p-4 flex flex-col justify-between border border-emerald-900/30">
                <img
                  src="/teams/youth.webp"
                  alt="DVA Youth"
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 w-full h-full object-cover opacity-40 group-hover:scale-105 transition-transform duration-500 pointer-events-none"
                  onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                />
                <div className="relative z-10 text-3xl">🌱</div>
                <div className="relative z-10">
                  <h3 className="font-heading font-black text-2xl text-white">
                    DVA Youth
                  </h3>
                  <p className="text-xs text-emerald-300 font-medium">Youth</p>
                </div>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                Nurturing young talents. Developing athletic motor skills, platform fundamentals, quick court reflexes, and teamwork spirit.
              </p>

              <div className="grid grid-cols-2 gap-2 text-[11px] bg-[#0c1017] p-3 rounded-2xl border border-slate-800">
                <div>
                  <span className="text-slate-500 block">Tier:</span>
                  <span className="font-bold text-emerald-400">Youth</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Rotation:</span>
                  <span className="font-bold text-white">4-2</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Avg Height :</span>
                  <span className="font-bold text-white">165 cm</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Environment:</span>
                  <span className="font-bold text-emerald-400">Encouraging & Safe</span>
                </div>
              </div>
            </div>

            <div className="pt-5 mt-5 border-t border-slate-800">
              <Link
                to="/players/youth"
                className="w-full py-3 px-4 rounded-xl font-bold text-xs text-center block text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:brightness-110 transition-all shadow-md"
              >
                View Youth Roster
              </Link>
            </div>
          </div>

        </div>
      </section>

      {/* LEADERSHIP, MANAGEMENT & CONTENT CREATOR SHOWCASE */}
      <section className="py-16 bg-transparent border-t border-white/[0.06] relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold text-orange-400 uppercase tracking-wider">Leadership & Operations</span>
              <h2 className="text-3xl font-black text-white font-heading mt-1">
                Club Leadership, Technical & Media Team
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
                The core team managing club operations, system infrastructure, youth player activities, and community communications at DVA Volleyball Club.
              </p>
            </div>

            
          </div>

          {/* Carousel Slider with transparent CSS mask-image edge fade */}
          <div className="relative -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 [mask-image:linear-gradient(to_right,transparent,black_3%,black_97%,transparent)] [-webkit-mask-image:linear-gradient(to_right,transparent,black_3%,black_97%,transparent)]">
            <div
              ref={sliderRef}
              onScroll={handleSliderScroll}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseEnter={handleMouseEnter}
              onMouseLeave={handleMouseLeave}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="overflow-x-auto scrollbar-none flex cursor-grab active:cursor-grabbing select-none py-4 px-2"
              style={{ WebkitOverflowScrolling: 'touch' }}
            >
              <div className="flex">
                {/* Set 0 (Buffer Set for seamless backward wrap) */}
                <div ref={setMeasureRef} className="flex gap-6 shrink-0 pr-6">
                  {leadershipMembers.map((member, idx) => (
                    <LeadershipCard key={`set0-${member.id}-${idx}`} member={member} />
                  ))}
                </div>

                {/* Set 1 (Main Set) */}
                <div className="flex gap-6 shrink-0 pr-6">
                  {leadershipMembers.map((member, idx) => (
                    <LeadershipCard key={`set1-${member.id}-${idx}`} member={member} />
                  ))}
                </div>

                {/* Set 2 (Buffer Set for seamless forward wrap) */}
                <div className="flex gap-6 shrink-0 pr-6">
                  {leadershipMembers.map((member, idx) => (
                    <LeadershipCard key={`set2-${member.id}-${idx}`} member={member} />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION: COURTS OVERVIEW */}
      <section className="py-16 bg-white/[0.02] border-t border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold text-red-500 tracking-wider uppercase">Facility Highlights</span>
              <h2 className="text-3xl font-black text-white font-heading mt-1">
                Indoor Courts
              </h2>
            </div>
            <Link
              to="/services/court-booking"
              className="text-xs font-bold text-orange-400 hover:text-orange-300 flex items-center gap-1.5"
            >
              <span>Check Time Slots & Rates</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {isLoading ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={`skeleton-court-${i}`} className="dva-skeleton rounded-3xl overflow-hidden min-h-[360px]">
                    <div className="dva-skeleton-bar h-44 w-full rounded-none" />
                    <div className="p-6 space-y-3">
                      <div className="dva-skeleton-bar h-4 w-3/4" />
                      <div className="dva-skeleton-bar h-3 w-full" />
                      <div className="dva-skeleton-bar h-3 w-5/6" />
                      <div className="pt-4">
                        <div className="dva-skeleton-bar h-10 w-full rounded-xl" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <SlowServerPill active />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 dva-content-reveal">
              {courts.map((court) => (
                <div
                  key={court.id}
                  className="dva-glass-card overflow-hidden shadow-xl flex flex-col justify-between"
                >
                  <div>
                    <div className="relative h-44 w-full overflow-hidden bg-slate-900">
                      <img
                        src={optimizeCloudinaryUrl(court.imageUrl, 'card')}
                        alt={court.name}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#161F30] via-black/50 to-black/30" />

                      <div className="absolute top-4 left-4 right-4 flex justify-between items-start">
                        <span className="px-2.5 py-0.5 rounded text-[11px] font-extrabold uppercase bg-red-600 text-white shadow-md">
                          {court.code}
                        </span>
                        <span className="font-mono text-xs bg-[#0B0D12]/85 px-2.5 py-0.5 rounded text-orange-400 font-bold border border-orange-500/30">
                          {court.hourlyRate ? `${Math.round(court.hourlyRate / 1000)}k/h` : '500k/h'}
                        </span>
                      </div>

                      <div className="absolute bottom-3 left-4 right-4">
                        <h3 className="font-heading font-black text-xl text-white drop-shadow-md">
                          {court.name}
                        </h3>
                        <p className="text-xs text-slate-300 mt-0.5">{court.floorType}</p>
                      </div>
                    </div>

                    <div className="p-6 space-y-4">
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {court.description}
                      </p>

                      <div className="space-y-2 border-t border-slate-800 pt-4 text-xs text-slate-400">
                        {(court.includes || []).slice(0, 3).map((item: string, idx: number) => (
                          <div key={idx} className="flex items-start gap-2">
                            <CheckCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                            <span>{item}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="p-6 pt-0">
                    <Link
                      to={`/services/court-booking?courtId=${court.id}`}
                      className="w-full py-3 px-4 rounded-xl font-bold text-xs text-center block text-white bg-red-600 hover:bg-red-500 transition-colors shadow-md"
                    >
                      Book {court.name.split('(')[0].trim()}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* SECTION: NEWS TEASER */}
      <section className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="flex justify-between items-end">
          <div>
            <span className="text-xs font-bold text-red-500 tracking-wider uppercase">Club Bulletin</span>
            <h2 className="text-3xl font-black text-white font-heading mt-1">
              Latest News & Technical Articles
            </h2>
          </div>
          <Link
            to="/news"
            className="text-xs font-bold text-orange-400 hover:text-orange-300 flex items-center gap-1.5"
          >
            <span>Read All Articles</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 ${isLoading ? '' : 'dva-content-reveal'}`}>
          {isLoading ? (
            Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={`news-skel-${idx}`}
                className="dva-skeleton rounded-3xl p-6 flex flex-col justify-between space-y-4 min-h-[240px]"
              >
                <div className="space-y-3">
                  <div className="dva-skeleton-bar w-20 h-4 rounded-full" />
                  <div className="dva-skeleton-bar w-full h-5" />
                  <div className="dva-skeleton-bar w-3/4 h-5" />
                  <div className="dva-skeleton-bar w-full h-3.5" />
                  <div className="dva-skeleton-bar w-5/6 h-3.5" />
                </div>
                <div className="pt-3 border-t border-white/[0.07] flex justify-between items-center">
                  <div className="dva-skeleton-bar w-24 h-3.5" />
                  <div className="dva-skeleton-bar w-20 h-3.5" />
                </div>
              </div>
            ))
          ) : latestNews.length === 0 ? (
            <div className="col-span-full py-12 text-center text-slate-500 bg-[#161F30]/50 border border-slate-800 rounded-3xl">
              No articles have been published yet.
            </div>
          ) : (
            latestNews.map((news) => (
              <article
                key={news.id}
                className="dva-glass-card p-6 flex flex-col justify-between shadow-xl space-y-4"
              >
                <div className="space-y-3">
                  <span className="px-2.5 py-0.5 rounded text-[10px] font-black uppercase bg-red-950 text-red-400 border border-red-800">
                    {news.category}
                  </span>
                  <h3 className="font-heading font-black text-base text-white hover:text-orange-400 transition-colors">
                    <Link to={`/news/${news.id}`}>{news.title}</Link>
                  </h3>
                  <p className="text-xs text-slate-400 line-clamp-3 leading-relaxed">
                    {news.excerpt}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-800 flex justify-between items-center text-xs">
                  <span className="text-slate-500">{formatEnglishDate(news.publishedAt || news.createdAt)}</span>
                  <Link
                    to={`/news/${news.id}`}
                    className="font-bold text-orange-400 hover:underline flex items-center gap-1"
                  >
                    <span>Read Story</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </article>
            ))
          )}
        </div>
      </section>

    </div>
  );
};
