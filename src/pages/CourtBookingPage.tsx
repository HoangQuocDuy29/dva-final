import React, { useState, useEffect, useMemo, useCallback, useRef, Component, ErrorInfo, ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  Calendar as CalendarIcon, 
  Clock, 
  ShieldCheck, 
  Check, 
  CreditCard, 
  QrCode, 
  CheckCircle2, 
  AlertCircle, 
  Droplet, 
  Flame, 
  UserCheck,
  Send,
  Sparkles,
  Info,
  RefreshCw,
  Lock,
  Link2,
  ChevronRight,
  MapPin
} from 'lucide-react';
import { Booking, Court, BookingAddons, ClosedSlot } from '../types';
import {
  ADDON_PRICES,
  CourtTimeSlot,
  getScheduleSlotsForCourtAndDate,
  getSlotsForSubCourt,
  getDayOfWeekKey,
  parseSlotLabel,
  rangesOverlap,
  compareSlotsByStartTime,
  sortSlotsByStartTime,
} from '../shared/schedule';
import { bookingService, courtService } from '../services/api';
import { optimizeCloudinaryUrl } from '../utils/cloudinary';
import { VietQRModal } from '../components/common/VietQRModal';
import { ContactBanner } from '../components/common/ContactBanner';
import { CommercePauseBanner } from '../components/common/CommercePauseBanner';
import { TermsConsentCheckbox } from '../components/TermsConsentCheckbox';
import { CheckoutStepper, CheckoutReconcileNote } from '../components/CheckoutStepper';
import { withCurrentLangParam } from '../lib/i18n';
import { ConnectionRetryCard } from '../components/common/GlassLoading';
import { useSystemStatus } from '../context/SystemStatusContext';
import { useSafariResumeRefresh } from '../utils/safariLifecycle';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

class CourtBookingErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('CourtBooking caught error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0B0F19] text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#161F30] border border-red-800 rounded-3xl p-8 text-center space-y-4">
            <div className="w-14 h-14 bg-red-950 text-red-500 rounded-2xl flex items-center justify-center mx-auto border border-red-700">
              <AlertCircle className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-bold font-heading text-white">Court Engine Recovery</h2>
            <p className="text-xs text-slate-300">
              A temporary display error was caught. Click below to reload court availability.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-6 py-3 bg-red-600 hover:bg-red-500 text-white font-bold text-xs rounded-xl transition-all cursor-pointer"
            >
              Reload Court Booking Engine
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// Schedule rules & pricing constants are shared with the server (single source of truth)
export type { CourtTimeSlot } from '../shared/schedule';
export { getScheduleSlotsForCourtAndDate } from '../shared/schedule';

// Shared single-layer Glassmorphism tokens (backdrop-blur only on top-level section panels)
const GLASS_PANEL = 'bg-white/[0.03] backdrop-blur-md border border-white/[0.08] rounded-2xl shadow-[0_8px_32px_rgba(0,0,0,0.28)]';
const GLASS_CARD = 'bg-white/[0.025] border border-white/[0.07] hover:bg-white/[0.05] transition-colors';
const GLASS_SELECTED = 'border-orange-500/70 bg-orange-500/[0.08]';

const CourtBookingContent: React.FC = () => {
  const { commercePaused, message: commercePauseMessage } = useSystemStatus();
  const [searchParams] = useSearchParams();
  const paramCourt = (searchParams.get('court') || searchParams.get('courtId') || '').trim();
  const paramSubCourt = (searchParams.get('subCourt') || searchParams.get('sub') || '').trim().replace(/^court\s+/i, 'Sân ');
  const paramDate = (searchParams.get('date') || '').trim();
  const paramTime = (searchParams.get('slots') || searchParams.get('time') || '').trim();
  const paramAutoScroll = searchParams.get('autoScroll') === '1' || searchParams.get('autoScroll') === 'true';

  // Real-time current date helper
  const getTodayDateString = () => {
    try {
      const d = new Date();
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    } catch {
      return '2026-10-20';
    }
  };

  const todayStr = useMemo(() => getTodayDateString(), []);

  // Generate next 14 days for quick date selector
  const upcomingDays = useMemo(() => {
    const list = [];
    const base = new Date();
    for (let i = 0; i < 14; i++) {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      const dateStr = `${yyyy}-${mm}-${dd}`;
      const dayName = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-US', { weekday: 'short' });
      const monthDay = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      list.push({ dateStr, dayName, monthDay, isWeekend: d.getDay() === 0 || d.getDay() === 6 });
    }
    return list;
  }, []);

  // Hydrate courts from SWR cache so selectedCourtId is known immediately (eliminates initial double-fetch)
  const [initialCourtsCache] = useState(() => courtService.getCachedCourts());
  const [courts, setCourts] = useState<Court[]>(() =>
    initialCourtsCache ? initialCourtsCache.data.filter((fc) => fc.isActive !== false) : []
  );
  const [isLoadingCourts, setIsLoadingCourts] = useState<boolean>(() => !initialCourtsCache);
  const [courtsLoadError, setCourtsLoadError] = useState<string | null>(null);
  const [selectedCourtId, setSelectedCourtId] = useState<string>(() => {
    const cachedActive = initialCourtsCache?.data.filter((fc) => fc.isActive !== false) ?? [];
    if (paramCourt) {
      const hit = cachedActive.find((c) => c.id === paramCourt || c.code?.toLowerCase() === paramCourt.toLowerCase());
      return hit ? hit.id : paramCourt;
    }
    return cachedActive[0]?.id || '';
  });
  const courtsLoadedRef = useRef(Boolean(initialCourtsCache && !initialCourtsCache.isStale));

  const [bookingDate, setBookingDate] = useState<string>(() =>
    /^\d{4}-\d{2}-\d{2}$/.test(paramDate) && paramDate >= todayStr ? paramDate : todayStr
  );
  const [existingBookings, setExistingBookings] = useState<Booking[]>([]);
  const [closedSlots, setClosedSlots] = useState<ClosedSlot[]>([]);
  const [realtimeLoadedKey, setRealtimeLoadedKey] = useState<string>('');
  const [prefillNotice, setPrefillNotice] = useState<{ type: 'ready' | 'unavailable'; text: string } | null>(null);
  const [copiedShareLink, setCopiedShareLink] = useState(false);
  const prefillDoneRef = useRef(false);
  const contactSectionRef = useRef<HTMLDivElement | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const selectedCourt: Court | undefined = courts.find((c) => c.id === selectedCourtId) || courts[0];

  const subCourts = useMemo(() => {
    if (selectedCourt?.subCourts && selectedCourt.subCourts.length > 0) {
      return selectedCourt.subCourts;
    }
    if (selectedCourt?.id === 'court-btl' || selectedCourt?.code === 'BTL_TT') {
      return ['Sân A', 'Sân B'];
    }
    return [];
  }, [selectedCourt]);

  const hasSubCourts = subCourts.length > 0;
  const [selectedSubCourt, setSelectedSubCourt] = useState<string>(() => paramSubCourt || 'Sân A');

  // Synchronize default subCourt when court changes
  useEffect(() => {
    if (hasSubCourts) {
      if (!subCourts.includes(selectedSubCourt)) {
        setSelectedSubCourt(subCourts[0]);
      }
    }
  }, [hasSubCourts, subCourts, selectedCourtId]);

  const isCourtMaintenance = (court?: Court | null): boolean =>
    Boolean(court && (court.status === 'MAINTENANCE' || court.isMaintenance === true || court.isAvailable === false));

  const selectedCourtIsMaintenance = isCourtMaintenance(selectedCourt);

  const formatSubCourtLabel = (sc?: string): string => {
    if (!sc) return '';
    if (sc === 'Sân A') return 'Court A';
    if (sc === 'Sân B') return 'Court B';
    return sc.replace(/^Sân\s+/i, 'Court ');
  };

  const formatCourtAddress = (addr?: string): string => {
    if (!addr) return 'DVA Sports Center';
    return addr
      .replace('155 Trường Chinh, Thanh Xuân, Hà Nội', '155 Truong Chinh, Thanh Xuan, Hanoi')
      .replace('Lê Trọng Tấn, Thanh Xuân, Hà Nội', 'Le Trong Tan, Thanh Xuan, Hanoi')
      .replace('Khu Liên hợp Thể thao Quốc gia Mỹ Đình, Nam Từ Liêm, Hà Nội', 'My Dinh National Sports Complex, Nam Tu Liem, Hanoi');
  };

  // Compute dynamic slots based on court's weeklySchedule & selected date (Day of week)
  const availableSlots = useMemo(() => {
    const slots = getScheduleSlotsForCourtAndDate(
      selectedCourt?.id || selectedCourtId,
      bookingDate,
      selectedCourt?.weeklySchedule,
      hasSubCourts ? selectedSubCourt : undefined
    );
    return sortSlotsByStartTime(slots);
  }, [selectedCourt, selectedCourtId, bookingDate, hasSubCourts, selectedSubCourt]);

  // Selected Slot State: null by default so user picks deliberately
  const [selectedSlotObj, setSelectedSlotObj] = useState<CourtTimeSlot | null>(null);

  // If court or date changes, reset slot if it does not exist in the newly configured schedule
  useEffect(() => {
    if (selectedSlotObj) {
      const exists = availableSlots.some(s => s.label === selectedSlotObj.label);
      if (!exists) {
        setSelectedSlotObj(null);
      }
    }
  }, [availableSlots]);

  // If the currently selected court enters MAINTENANCE mode while the user is on the page, warn and clear slot
  useEffect(() => {
    if (selectedCourtIsMaintenance) {
      setSelectedSlotObj(null);
      setErrorMessage(
        `⚠️ Court "${selectedCourt?.name}" has entered maintenance mode and is temporarily unavailable. Please select another court.`
      );
    }
  }, [selectedCourtIsMaintenance, selectedCourt?.id]);

  // Customer Form State
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [notes, setNotes] = useState('');

  // Addons State (all optional add-ons default to 0 / unchecked)
  const [addons, setAddons] = useState<BookingAddons>({
    mineralWaterBottles: 0,
    mikasaBallCrate: false,
    certifiedReferee: false,
  });

  // Modal & Checkout states
  const [activeBooking, setActiveBooking] = useState<Booking | null>(() => {
    try {
      const saved = sessionStorage.getItem('dva_active_booking');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [showQRModal, setShowQRModal] = useState<boolean>(() => {
    try {
      return !!sessionStorage.getItem('dva_active_booking');
    } catch {
      return false;
    }
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [termsAgreed, setTermsAgreed] = useState(false);
  const [termsError, setTermsError] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successReceipt, setSuccessReceipt] = useState<Booking | null>(null);

  const handleCloseQRModal = () => {
    setShowQRModal(false);
    try {
      sessionStorage.removeItem('dva_active_booking');
    } catch {
      // ignore
    }
  };

  // Load static courts list once on mount / resume (never re-fetched on every date/court switch)
  const loadCourts = useCallback(async (forceRefresh = false, showSpinner = false) => {
    if (showSpinner) setIsLoadingCourts(true);
    setCourtsLoadError(null);
    try {
      const fetchedCourts = await courtService.getCourts({ forceRefresh });
      const activeCourts = Array.isArray(fetchedCourts)
        ? fetchedCourts.filter((fc) => fc.isActive !== false)
        : [];
      setCourts(activeCourts);
      courtsLoadedRef.current = true;
      if (activeCourts.length > 0) {
        setSelectedCourtId((prev) => {
          const hit = activeCourts.find((c) => c.id === prev || (prev && c.code?.toLowerCase() === prev.toLowerCase()));
          return hit ? hit.id : activeCourts[0].id;
        });
      }
    } catch (err: any) {
      console.warn('Courts load notice:', err);
      setCourtsLoadError(err?.message || 'Không thể tải danh sách sân.');
    } finally {
      setIsLoadingCourts(false);
    }
  }, []);

  useEffect(() => {
    if (courtsLoadedRef.current) return;
    void loadCourts(Boolean(initialCourtsCache?.isStale), !initialCourtsCache);
  }, [initialCourtsCache, loadCourts]);

  // Load real-time bookings & closed slots only once a court is selected (eliminates mount double-fetch)
  const fetchRealtimeStatus = useCallback(async (silent: boolean = false) => {
    if (!selectedCourtId) return;
    if (!silent) setIsRefreshing(true);
    try {
      const [fetchedBookings, fetchedClosed] = await Promise.all([
        bookingService.getBookings({ date: bookingDate, courtId: selectedCourtId }),
        courtService.getClosedSlots(selectedCourtId, bookingDate),
      ]);
      setExistingBookings(Array.isArray(fetchedBookings) ? fetchedBookings : []);
      setClosedSlots(Array.isArray(fetchedClosed) ? fetchedClosed : []);
      setRealtimeLoadedKey(`${selectedCourtId}|${bookingDate}`);
    } catch (err) {
      console.warn('Real-time sync notice:', err);
    } finally {
      if (!silent) setIsRefreshing(false);
    }
  }, [selectedCourtId, bookingDate]);

  useEffect(() => {
    if (!selectedCourtId) return;
    void fetchRealtimeStatus(false);

    // Auto-sync every 10s ONLY when tab is visible
    const syncInterval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      void fetchRealtimeStatus(true);
    }, 10_000);

    return () => {
      clearInterval(syncInterval);
    };
  }, [selectedCourtId, bookingDate, fetchRealtimeStatus]);

  useSafariResumeRefresh(
    () => {
      if (courts.length === 0 || courtsLoadError) {
        void loadCourts(true, courts.length === 0);
      }
      void fetchRealtimeStatus(true);
    },
    { minHiddenMs: 10_000, isEmpty: courts.length === 0 || Boolean(courtsLoadError) }
  );

  // Pricing calculation
  const sessionHours = selectedSlotObj?.durationHours || 1.5;
  const hourlyRate = selectedCourt?.hourlyRate || 550000;
  const courtPrice = Math.round(hourlyRate * sessionHours);

  const waterPrice = (addons?.mineralWaterBottles || 0) * ADDON_PRICES.mineralWaterBottle;
  const ballCratePrice = addons?.mikasaBallCrate ? ADDON_PRICES.mikasaBallCrate : 0;
  const refereePrice = addons?.certifiedReferee ? ADDON_PRICES.certifiedReferee : 0;
  const addonsPrice = waterPrice + ballCratePrice + refereePrice;
  const totalPrice = courtPrice + addonsPrice;

  // Auto-generate dynamic transfer syntax:
  // Must include: which time slot/ca, and court name!
  const generatedTransferContent = useMemo(() => {
    const courtTag = selectedCourt?.shortName || (selectedCourtId === 'court-btl' ? 'BTL TT' : (selectedCourtId === 'court-thecong' ? 'THE CONG' : 'MY DINH'));
    const subMemo = hasSubCourts && selectedSubCourt ? ` ${selectedSubCourt.toUpperCase()}` : '';
    const startClean = (selectedSlotObj?.start || '18:00').replace(':', 'H');
    const endClean = (selectedSlotObj?.end || '19:30').replace(':', 'H');
    const dateNum = (bookingDate || '20261020').replace(/-/g, '');
    return `DVA ${courtTag}${subMemo} ${startClean} ${endClean} ${dateNum}`.replace(/[^a-zA-Z0-9 ]/g, '').toUpperCase();
  }, [selectedCourt, selectedCourtId, selectedSlotObj, bookingDate, hasSubCourts, selectedSubCourt]);

  const getSlotStatus = (slot: CourtTimeSlot, subCourtTarget?: string): 'AVAILABLE' | 'HOLDING' | 'BOOKED' | 'CLOSED' => {
    // 0. Nếu toàn bộ sân đang trong chế độ bảo trì của Admin
    if (selectedCourtIsMaintenance) return 'CLOSED';

    const effectiveSubCourt = subCourtTarget !== undefined ? subCourtTarget : (hasSubCourts ? selectedSubCourt : undefined);

    // 1. Check nếu Admin đã Lock/Close khung giờ này (overlap-aware, same rule as the server)
    const isClosedByAdmin = closedSlots.some((cs) => {
      if (cs.courtId !== selectedCourtId || cs.date !== bookingDate) return false;
      // If closed slot specifies a subCourt, it only applies to that subCourt!
      if (effectiveSubCourt && cs.subCourt && cs.subCourt !== effectiveSubCourt) {
        return false;
      }
      const range = parseSlotLabel(cs.slotLabel);
      return !!range && rangesOverlap(slot.start, slot.end, range.start, range.end);
    });
    if (isClosedByAdmin) return 'CLOSED';

    if (!Array.isArray(existingBookings)) return 'AVAILABLE';

    const overlapping = (status: Booking['paymentStatus']) =>
      existingBookings.find((b) => {
        if (!b) return false;
        if (b.courtId !== selectedCourtId || b.bookingDate !== bookingDate || b.paymentStatus !== status) {
          return false;
        }
        // Sub-court isolation:
        // If effectiveSubCourt is specified (e.g. "Sân A"), bookings for a DIFFERENT subCourt (e.g. "Sân B") do not overlap!
        if (effectiveSubCourt && b.subCourt && b.subCourt !== effectiveSubCourt) {
          return false;
        }
        return rangesOverlap(slot.start, slot.end, b.startTime, b.endTime);
      });

    // 2. Check nếu ca đã thanh toán thành công (Màu xám BOOKED)
    if (overlapping('PAID')) return 'BOOKED';

    // 3. Check nếu ca đang chờ chuyển khoản VietQR (Màu vàng hổ phách HOLDING)
    if (overlapping('PENDING')) return 'HOLDING';

    return 'AVAILABLE';
  };

  // One-shot URL pre-fill hydration ONLY after live availability has loaded (never selects unavailable/booked slots)
  useEffect(() => {
    if (!paramTime || prefillDoneRef.current || !selectedCourt || selectedCourt.id !== selectedCourtId || realtimeLoadedKey !== `${selectedCourtId}|${bookingDate}`) return;
    prefillDoneRef.current = true;
    const freeSlot = paramTime.split(',').map((t) => t.trim()).filter(Boolean)
      .map((tok) => { const r = parseSlotLabel(tok); return availableSlots.find((s) => (r ? s.start === r.start && s.end === r.end : s.start === tok.padStart(5, '0') || s.label === tok)); })
      .find((s): s is CourtTimeSlot => s !== undefined && getSlotStatus(s) === 'AVAILABLE');
    if (freeSlot) {
      setSelectedSlotObj({ ...freeSlot, subCourt: hasSubCourts ? selectedSubCourt : undefined });
      setPrefillNotice({ type: 'ready', text: 'Đã chọn sẵn lịch sân cho bạn — vui lòng kiểm tra lại và điền thông tin để nhận mã VietQR.' });
      if (paramAutoScroll) window.setTimeout(() => contactSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 120);
    } else {
      setSelectedSlotObj(null);
      setPrefillNotice({ type: 'unavailable', text: `Khung giờ trong link (${paramTime}) hiện đã có người đặt hoặc tạm đóng. Vui lòng chọn khung giờ khác còn trống.` });
    }
  }, [paramTime, paramAutoScroll, selectedCourt, selectedCourtId, bookingDate, realtimeLoadedKey, availableSlots, existingBookings, closedSlots, hasSubCourts, selectedSubCourt]);

  const handleCopyBookingLink = () => {
    if (!selectedCourt || !selectedSlotObj) return;
    const params = new URLSearchParams({ court: selectedCourt.id, ...(hasSubCourts && selectedSubCourt ? { subCourt: selectedSubCourt } : {}), date: bookingDate, time: `${selectedSlotObj.start}-${selectedSlotObj.end}`, autoScroll: '1' });
    const url = withCurrentLangParam(`${window.location.origin}/services/court-booking?${params.toString()}`);
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(url).catch(() => {});
    else { const ta = document.createElement('textarea'); ta.value = url; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta); }
    setCopiedShareLink(true);
    window.setTimeout(() => setCopiedShareLink(false), 2500);
  };

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (selectedCourtIsMaintenance) {
      setErrorMessage('This court is currently under maintenance. Please select another court or check back later.');
      setSelectedSlotObj(null);
      fetchRealtimeStatus();
      return;
    }

    if (commercePaused) {
      setErrorMessage(
        commercePauseMessage ||
          'Hệ thống đang tạm dừng tiếp nhận đặt lịch và thanh toán trực tuyến để bảo trì. Vui lòng liên hệ Zalo 0768 299 329.'
      );
      return;
    }

    if (!customerName.trim() || !customerPhone.trim() || !customerEmail.trim()) {
      setErrorMessage('Please fill in all required fields (Full Name, Phone Number, and Email Address).');
      return;
    }

    if (!selectedCourt) {
      setErrorMessage('Please select a court before confirming your reservation.');
      return;
    }

    if (!selectedSlotObj) {
      setErrorMessage('Please choose an available time slot.');
      return;
    }

    if (!termsAgreed) {
      setTermsError(true);
      return;
    }

    // Verify slot is not closed by admin
    const currentStatus = getSlotStatus(selectedSlotObj);
    if (currentStatus === 'CLOSED') {
      setErrorMessage('This court session is currently closed for maintenance or fully booked. Please select another slot.');
      fetchRealtimeStatus();
      return;
    }

    setIsSubmitting(true);
    try {
      // Only the customer's choices are sent - the server recomputes prices & validates the slot itself.
      const finalBooking = await bookingService.createBooking({
        courtId: selectedCourt.id,
        subCourt: hasSubCourts ? selectedSubCourt : undefined,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerEmail: customerEmail.trim(),
        bookingDate,
        startTime: selectedSlotObj.start,
        endTime: selectedSlotObj.end,
        addons,
        notes: notes.trim(),
      });

      setExistingBookings((prev) => [finalBooking, ...prev.filter(b => b.id !== finalBooking.id)]);
      setActiveBooking(finalBooking);
      setShowQRModal(true);
      setTermsAgreed(false);
      setTermsError(false);
      try {
        sessionStorage.setItem('dva_active_booking', JSON.stringify(finalBooking));
      } catch {
        // ignore
      }
      // Google Sheets sync is performed by the server when the booking is created.
    } catch (err: any) {
      // e.g. 409: someone else took the slot a moment ago - show the real reason and refresh availability
      setErrorMessage(err?.message || 'Could not create the booking. Please try again.');
      setSelectedSlotObj(null);
      fetchRealtimeStatus();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePaymentSuccess = (updatedBooking: Booking) => {
    setShowQRModal(false);
    try {
      sessionStorage.removeItem('dva_active_booking');
    } catch {
      // ignore
    }
    setSuccessReceipt(updatedBooking);
    setExistingBookings((prev) =>
      prev.map((b) => (b.id === updatedBooking.id ? updatedBooking : b))
    );
  };

  // Helper to format date display in English
  const formatFriendlyDate = (dateStr: string) => {
    try {
      const [y, m, d] = dateStr.split('-').map(Number);
      return new Date(y, m - 1, d).toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric'
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0F19] text-white py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        
        {/* Header */}
        <div className="border-b border-white/[0.08] pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold text-red-500 uppercase tracking-widest bg-red-950/60 border border-red-800 px-3 py-1 rounded-full">
              DVA Real-Time Court Reservation
            </span>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-white font-heading mt-3">
              Book Court Online
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-3xl leading-relaxed">
              Real-time court availability with automated banking transfer syntax · 550,000 VND / hour · Includes 1 Free Official Mikasa V200W Olympic Match Ball.
            </p>
          </div>

          <button
            onClick={() => fetchRealtimeStatus()}
            disabled={isRefreshing}
            className="self-start md:self-auto px-4 py-2 bg-white/[0.04] border border-white/[0.09] hover:bg-white/[0.08] rounded-xl text-xs font-bold text-slate-300 hover:text-white flex items-center gap-2 cursor-pointer transition-colors shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-orange-400' : ''}`} />
            <span>Check Live Availability</span>
          </button>
        </div>

        {/* COMMERCE PAUSE / MAINTENANCE BANNER */}
        <CommercePauseBanner />

        {/* ERROR NOTIFICATION BANNER */}
        {errorMessage && (
          <div className="bg-red-950/80 border-2 border-red-600 text-red-200 p-4 rounded-2xl text-xs font-semibold flex items-center justify-between gap-3 animate-in fade-in">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <button
              onClick={() => setErrorMessage(null)}
              className="text-red-400 hover:text-white font-bold px-2 py-1"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* SUCCESS CONFIRMATION RECEIPT BANNER */}
        {successReceipt && (
          <div className="bg-emerald-950/80 border-2 border-emerald-500 rounded-3xl p-6 sm:p-8 shadow-2xl text-emerald-100 space-y-4 animate-in fade-in">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold shrink-0">
                <Check className="w-7 h-7" />
              </div>
              <div>
                <h3 className="font-heading font-extrabold text-xl text-white">
                  Booking Confirmed & Payment Reconciled!
                </h3>
                <p className="text-xs text-emerald-300">
                  Transfer Reference: <strong className="font-mono text-white bg-emerald-900/60 px-2 py-0.5 rounded">{successReceipt.transferContent || successReceipt.bookingCode}</strong> · Confirmation email dispatched to <strong>{successReceipt.customerEmail}</strong>.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-white/[0.03] p-4 rounded-2xl border border-emerald-500/30 text-xs">
              <div>
                <span className="text-slate-400 block text-[11px]">Court:</span>
                <span className="font-bold text-white text-sm">
                  {successReceipt.courtName}{successReceipt.subCourt ? ` - ${formatSubCourtLabel(successReceipt.subCourt)}` : ''}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Date & Session:</span>
                <span className="font-bold text-white text-sm">{successReceipt.bookingDate} ({successReceipt.startTime} - {successReceipt.endTime})</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Customer:</span>
                <span className="font-bold text-white text-sm">{successReceipt.customerName} ({successReceipt.customerPhone})</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Total Paid:</span>
                <span className="font-bold text-orange-400 font-mono text-sm">
                  {new Intl.NumberFormat('en-US').format(successReceipt.totalPrice)} VND
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs text-emerald-300 gap-2 pt-2 border-t border-emerald-900">
              <span>Your complimentary Mikasa V200W match ball and reserved court will be ready upon check-in.</span>
              <button
                onClick={() => setSuccessReceipt(null)}
                className="text-xs font-bold text-white underline hover:no-underline cursor-pointer"
              >
                Book another court session
              </button>
            </div>
            {/* Show emergency contact banner on completed booking screen */}
            <div className="pt-2">
              <ContactBanner />
            </div>
          </div>
        )}

        {/* 3-STEP CHECKOUT PROGRESS BAR */}
        <CheckoutStepper
          currentStep={showQRModal || successReceipt ? 3 : selectedCourt && selectedSlotObj ? 2 : 1}
          completed={Boolean(successReceipt)}
        />

        {/* STEP 1: OFFICIAL COURTS (COMPACT MOBILE OVERLAY + FULL-WIDTH DESKTOP HERO WHEN 1 COURT) */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-white font-heading flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-red-600 text-white text-xs flex items-center justify-center font-bold">
                1
              </span>
              <span>Select Court</span>
            </h2>
          </div>

          <div className={!isLoadingCourts && courts.length === 1 ? 'w-full' : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6'}>
            {isLoadingCourts ? (
              Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={`court-skel-${idx}`}
                  className={`${GLASS_PANEL} overflow-hidden flex flex-col justify-between animate-pulse h-96`}
                >
                  <div className="h-48 w-full bg-white/[0.05]" />
                  <div className="p-4 space-y-3">
                    <div className="w-2/3 h-5 bg-white/[0.06] rounded" />
                    <div className="w-full h-3 bg-white/[0.04] rounded" />
                    <div className="w-4/5 h-3 bg-white/[0.04] rounded" />
                    <div className="pt-4 flex justify-between items-center">
                      <div className="w-24 h-6 bg-white/[0.06] rounded" />
                      <div className="w-16 h-4 bg-white/[0.06] rounded" />
                    </div>
                  </div>
                </div>
              ))
            ) : courtsLoadError && courts.length === 0 ? (
              <div className="col-span-full">
                <ConnectionRetryCard
                  compact
                  message={courtsLoadError}
                  retrying={isLoadingCourts}
                  onRetry={() => void loadCourts(true, true)}
                />
              </div>
            ) : courts.length === 0 ? (
              <div className={`col-span-full py-12 text-center text-slate-400 ${GLASS_PANEL}`}>
                No active courts available at the moment.
              </div>
            ) : (
              courts.map((court) => {
                const isSelected = court.id === selectedCourtId;
                const isMaintenance = isCourtMaintenance(court);
                const isSingleCourt = courts.length === 1;
                const hasDualCourts = (court.subCourts?.length ?? 0) >= 2 || court.id === 'court-btl' || court.code === 'BTL_TT';
                const cardStateClass = isMaintenance
                  ? 'bg-white/[0.02] backdrop-blur-md border-amber-700/60 opacity-65 cursor-not-allowed select-none'
                  : isSelected
                  ? 'bg-white/[0.03] backdrop-blur-md border-orange-500/70 shadow-[0_8px_32px_rgba(0,0,0,0.32)] ring-1 ring-orange-500/25 cursor-pointer'
                  : 'bg-white/[0.03] backdrop-blur-md border-white/[0.08] hover:bg-white/[0.06] shadow-[0_8px_32px_rgba(0,0,0,0.28)] cursor-pointer';
                const codeBadgeClass = isMaintenance
                  ? 'bg-amber-900/90 text-amber-200 border border-amber-600'
                  : isSelected
                  ? 'bg-red-600 text-white shadow-lg'
                  : 'bg-black/75 text-slate-200 border border-white/10';

                return (
                  <button
                    key={court.id}
                    type="button"
                    disabled={isMaintenance}
                    onClick={() => {
                      if (isMaintenance) return;
                      setSelectedCourtId(court.id);
                      setErrorMessage(null);
                    }}
                    className={`text-left rounded-2xl border overflow-hidden transition-colors relative group ${
                      isSingleCourt ? 'w-full flex flex-col md:flex-row' : 'flex flex-col justify-between'
                    } ${cardStateClass}`}
                  >
                    {/* Court Photograph */}
                    <div className={`relative overflow-hidden bg-slate-900/60 ${isSingleCourt ? 'w-full h-48 md:h-auto md:w-[42%] md:min-h-[220px] shrink-0' : 'h-48 md:h-44 w-full'}`}>
                      <img
                        src={optimizeCloudinaryUrl(court.imageUrl, 'card')}
                        alt={court.name}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className={`${isSingleCourt ? 'md:absolute md:inset-0 ' : ''}w-full h-full object-cover transition-transform duration-500 ${
                          isMaintenance ? 'grayscale-[60%] brightness-50' : 'group-hover:scale-105'
                        }`}
                      />
                      <div className={`absolute inset-0 bg-gradient-to-t from-[#0B0E14] via-[#0B0E14]/70 to-transparent ${isSingleCourt ? 'md:from-black/50 md:via-transparent md:to-black/20' : ''}`} />

                      {isMaintenance && (
                        <div className="absolute inset-0 bg-black/65 flex items-center justify-center p-4 z-10">
                          <div className="px-3.5 py-2 rounded-2xl bg-amber-950/95 border-2 border-amber-500 text-amber-200 font-extrabold text-xs text-center shadow-2xl">
                            🛠️ Maintenance / Temporarily Closed
                          </div>
                        </div>
                      )}

                      <div className="absolute top-3 left-3 right-3 flex items-center justify-between z-20">
                        <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider ${codeBadgeClass}`}>
                          {court.code}
                        </span>
                        <div className={isSingleCourt ? 'md:hidden' : ''}>
                          {isMaintenance ? (
                            <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-red-950/90 text-red-300 border border-red-700">
                              Maintenance
                            </span>
                          ) : isSelected ? (
                            <div className="w-7 h-7 rounded-full bg-red-600 text-white flex items-center justify-center shadow-lg">
                              <Check className="w-4 h-4 stroke-[3]" />
                            </div>
                          ) : null}
                        </div>
                      </div>

                      <div className={`absolute bottom-3 left-3 right-3 z-20 ${isSingleCourt ? 'md:hidden' : ''}`}>
                        <h3 className="font-heading font-black text-xl text-white drop-shadow-md leading-tight">
                          {court.name}
                        </h3>
                        <span className="text-[11px] text-orange-300 font-mono font-semibold flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span className="truncate">{formatCourtAddress(court.address)}</span>
                        </span>
                      </div>
                    </div>

                    {/* Court Details Body */}
                    <div className={`flex-1 flex flex-col justify-between ${isSingleCourt ? 'p-4 md:p-6 md:gap-4' : 'p-4 sm:p-5 gap-3'}`}>
                      <div className="space-y-3">
                        {isSingleCourt && (
                          <div className="hidden md:flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <h3 className="font-heading font-black text-2xl text-white leading-tight">
                                {court.name}
                              </h3>
                              <span className="text-xs text-orange-300 font-mono font-semibold flex items-center gap-1 mt-1">
                                <MapPin className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">{formatCourtAddress(court.address)}</span>
                              </span>
                            </div>
                            {isMaintenance ? (
                              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-950/90 text-amber-300 border border-amber-600/60 shrink-0">
                                Maintenance
                              </span>
                            ) : isSelected ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-orange-500/20 text-orange-300 border border-orange-500/40 shrink-0">
                                <span>Selected</span>
                                <Check className="w-3.5 h-3.5 stroke-[3]" />
                              </span>
                            ) : null}
                          </div>
                        )}

                        <p className="text-xs md:text-sm text-slate-300 leading-relaxed line-clamp-3 md:line-clamp-none">
                          {court.description}
                        </p>

                        {isSingleCourt && (
                          <div className="hidden md:flex flex-wrap gap-2 pt-0.5">
                            {['Taraflex Pro Flooring', hasDualCourts ? '2 Independent Courts (A & B)' : 'Official Competition Court', 'Free 1 Mikasa V200W Ball'].map((pill) => (
                              <span key={pill} className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/[0.04] border border-white/[0.09] text-slate-200">
                                {pill}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="border-t border-white/[0.08] pt-3 mt-3 md:pt-3.5 md:mt-0 flex items-center justify-between gap-2 text-xs">
                        {isMaintenance ? (
                          <span className="text-amber-400 font-bold truncate">🛠️ Under Maintenance</span>
                        ) : (
                          <span className="text-slate-400 font-medium truncate">
                            {isSingleCourt ? (
                              <>
                                <span className="md:hidden">Taraflex Pro Flooring</span>
                                <span className="hidden md:inline">FIVB Indoor Standard · Instant VietQR</span>
                              </>
                            ) : (
                              'Taraflex Pro Flooring'
                            )}
                          </span>
                        )}
                        <span className={`font-bold text-amber-400 font-mono whitespace-nowrap shrink-0 ${isSingleCourt ? 'text-sm md:text-lg' : 'text-sm'}`}>
                          {court.hourlyRate.toLocaleString('en-US')} VND/h
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* STEP 2: REAL-TIME DATES (PRESENT TO FUTURE) & DYNAMIC COURT-SPECIFIC SLOTS */}
        <div className={`space-y-6 ${GLASS_PANEL} p-6 sm:p-8`}>
          
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/[0.08] pb-5">
            <div>
              <h2 className="text-base font-extrabold text-white font-heading flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-red-600 text-white text-xs flex items-center justify-center font-bold">
                  2
                </span>
                <span>Select Date & Time</span>
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Active Court: <strong className="text-orange-400 font-bold">{selectedCourt?.name || (isLoadingCourts ? 'Loading...' : 'No court selected')}</strong> · Showing verified slots for: <strong className="text-white">{formatFriendlyDate(bookingDate)}</strong>
              </p>
            </div>

            {/* Custom Date Input for any future date */}
            <div className="relative flex items-center w-full sm:w-auto">
              <CalendarIcon className="w-4 h-4 text-orange-400 pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 z-10 shrink-0" />
              <input
                type="date"
                value={bookingDate}
                min={todayStr}
                onChange={(e) => setBookingDate(e.target.value)}
                className="dva-glass-input appearance-none [-webkit-appearance:none] min-h-[44px] h-[44px] w-full sm:w-auto pl-11 pr-4 flex items-center text-[16px] sm:text-xs font-sans tabular-nums font-bold text-white [color-scheme:dark] cursor-pointer"
              />
            </div>
          </div>

          {/* Quick Date Strip (Today, Tomorrow, Up to 14 days) */}
          <div className="space-y-2">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
              Quick Date Select (Present to Future):
            </span>
            <div className="flex flex-nowrap overflow-x-auto scrollbar-none gap-2 py-2 -mx-2 px-2 sm:mx-0 sm:px-0">
              {upcomingDays.map((day) => {
                const isDaySelected = day.dateStr === bookingDate;
                return (
                  <button
                    key={day.dateStr}
                    type="button"
                    onClick={() => setBookingDate(day.dateStr)}
                    className={`px-3 sm:px-3.5 py-2 sm:py-2.5 rounded-2xl flex flex-col items-center justify-center min-w-[76px] sm:min-w-[85px] cursor-pointer border shrink-0 ${
                      isDaySelected
                        ? 'border-orange-500/80 bg-gradient-to-b from-red-600 to-orange-600 text-white shadow-lg ring-2 ring-orange-500/30'
                        : `${GLASS_CARD} text-slate-300`
                    }`}
                  >
                    <span className={`text-[9px] sm:text-[10px] font-black uppercase tracking-wider ${isDaySelected ? 'text-red-100' : day.isWeekend ? 'text-orange-400' : 'text-slate-400'}`}>
                      {day.dayName}
                    </span>
                    <span className="text-xs font-mono font-extrabold mt-0.5">
                      {day.monthDay}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Status Legend */}
          <div className="flex flex-wrap items-center gap-5 text-xs text-slate-400 pt-2 border-t border-white/[0.08]">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-emerald-500"></span>
              <span>Available</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-amber-500"></span>
              <span>Holding Payment</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-slate-600"></span>
              <span>Booked</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-red-900 border border-red-700"></span>
              <span>Maintenance</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-orange-500"></span>
              <span>Peak Hours / Standard Hours</span>
            </div>
          </div>

          {/* Sub-Court Tab Switcher for clusters like BTL Thong Tin */}
          {hasSubCourts && (
            <div className="pt-2 border-t border-white/[0.08] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-orange-400" />
                    <span>Select Sub-Court - {selectedCourt?.name || ''}:</span>
                  </span>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Two independent competition courts operate simultaneously. Availability for Court A and Court B is tracked separately.
                  </p>
                </div>
                <span className="text-[10px] font-mono font-bold text-slate-400 bg-white/[0.03] px-2.5 py-1 rounded-lg border border-white/[0.08] shrink-0">
                  Selected: <strong className="text-orange-400">{formatSubCourtLabel(selectedSubCourt)}</strong>
                </span>
              </div>

              {/* Sub-court Tabs (Mobile: flex-col or compact grid; Tablet/Laptop: 2 tabs) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 w-full sm:max-w-xl">
                {subCourts.map((sc) => {
                  const isTabSelected = selectedSubCourt === sc;
                  const currentDay = getDayOfWeekKey(bookingDate);
                  const configuredLabels = getSlotsForSubCourt(selectedCourt?.weeklySchedule, currentDay, sc);
                  const scSlots = getScheduleSlotsForCourtAndDate(
                    selectedCourt?.id || selectedCourtId,
                    bookingDate,
                    selectedCourt?.weeklySchedule,
                    sc
                  );
                  const availableCount = scSlots.filter((s) => getSlotStatus(s, sc) === 'AVAILABLE').length;

                  return (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => {
                        setSelectedSubCourt(sc);
                        if (selectedSlotObj && selectedSlotObj.subCourt && selectedSlotObj.subCourt !== sc) {
                          const sameSlot = scSlots.find((s) => s.label === selectedSlotObj.label);
                          if (sameSlot && getSlotStatus(sameSlot, sc) === 'AVAILABLE') {
                            setSelectedSlotObj({ ...sameSlot, subCourt: sc });
                          } else {
                            setSelectedSlotObj(null);
                          }
                        }
                      }}
                      className={`p-3 sm:p-3.5 rounded-2xl border flex items-center justify-between cursor-pointer gap-2 ${
                        isTabSelected
                          ? `${GLASS_SELECTED} text-white ring-1 ring-orange-500/30 shadow-lg`
                          : `${GLASS_CARD} text-slate-300`
                      }`}
                    >
                      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-xl flex items-center justify-center font-black text-xs shrink-0 ${
                            isTabSelected
                              ? 'bg-gradient-to-br from-red-600 to-orange-500 text-white shadow'
                              : 'bg-white/[0.06] text-slate-300'
                          }`}
                        >
                          {sc.replace('Sân ', '').replace('Court ', '')}
                        </div>
                        <div className="text-left truncate">
                          <span className="font-heading font-black text-sm block text-white flex items-center gap-1.5 truncate">
                            <span>{formatSubCourtLabel(sc)}</span>
                          </span>
                          <span className="text-[10px] text-slate-400 block truncate">
                            Independent Competition Court
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-col items-end shrink-0">
                        <span
                          className={`text-[10px] font-black px-2 py-0.5 rounded-md border uppercase tracking-wider whitespace-nowrap shrink-0 ${
                            availableCount > 0
                              ? 'bg-emerald-950/80 text-emerald-400 border-emerald-800/80'
                              : 'bg-red-950/80 text-red-400 border-red-800/80'
                          }`}
                        >
                          {availableCount} slots open
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Dynamic Slot Grid based on court rules */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-bold text-white uppercase tracking-wider">
                Available Sessions for {selectedCourt?.name || '...'}{hasSubCourts ? ` (${formatSubCourtLabel(selectedSubCourt)})` : ''}:
              </span>
              <span className="text-[11px] text-slate-400">
                {availableSlots.length} available sessions configured
              </span>
            </div>

            {selectedCourtIsMaintenance && (
              <div className="mb-4 p-4 rounded-2xl bg-amber-950/80 border-2 border-amber-500 text-amber-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="font-extrabold text-sm text-amber-300">
                    🛠️ Under Maintenance / Temporarily Closed ({selectedCourt?.name || ''})
                  </div>
                  <p className="text-amber-100/90">
                    This court is currently undergoing maintenance. All time slots for this court are temporarily locked. Please select another active court.
                  </p>
                </div>
                {courts.some((c) => !isCourtMaintenance(c)) && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextActive = courts.find((c) => !isCourtMaintenance(c));
                      if (nextActive) {
                        setSelectedCourtId(nextActive.id);
                        setErrorMessage(null);
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs shrink-0 cursor-pointer transition-colors"
                  >
                    Switch to Active Court
                  </button>
                )}
              </div>
            )}

            {prefillNotice?.type === 'unavailable' && (
              <div role="alert" className="mb-4 p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/40 text-amber-200 text-xs font-semibold flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" /><span>{prefillNotice.text}</span>
              </div>
            )}

            {/* Available Sessions Grid */}
            {isLoadingCourts ? (
              <div className="grid grid-cols-1 sm:grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={`slot-skel-${idx}`}
                    className="p-4 rounded-2xl border border-white/[0.07] bg-white/[0.025] animate-pulse flex items-center justify-between h-20"
                  >
                    <div className="space-y-2">
                      <div className="w-24 h-4 bg-white/[0.06] rounded" />
                      <div className="w-16 h-3 bg-white/[0.04] rounded" />
                    </div>
                    <div className="w-16 h-6 bg-white/[0.06] rounded-full" />
                  </div>
                ))}
              </div>
            ) : availableSlots.length === 0 ? (
              <div className="py-8 text-center text-slate-400 bg-white/[0.025] rounded-2xl border border-white/[0.07]">
                {selectedCourtIsMaintenance ? 'Court is currently under maintenance. No active sessions available.' : 'No time slots are configured for this date.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4">
                {availableSlots
                  .slice()
                  .sort(compareSlotsByStartTime)
                  .map((slot) => {
                const status = getSlotStatus(slot);
                const isSelected = selectedSlotObj?.label === slot.label && (!hasSubCourts || selectedSlotObj?.subCourt === selectedSubCourt);
                const isAvailable = status === 'AVAILABLE';
                const calculatedPrice = Math.round(hourlyRate * slot.durationHours);
                const timeRangeText = slot.start && slot.end ? `${slot.start} - ${slot.end}` : slot.label;
                const extraNote = slot.label.replace(timeRangeText, '').replace(/[()]/g, '').trim();

                return (
                  <button
                    key={slot.label}
                    type="button"
                    disabled={!isAvailable && !isSelected}
                    onClick={() => {
                      if (!isAvailable && !isSelected) return;
                      setSelectedSlotObj(prev =>
                        prev?.label === slot.label && (!hasSubCourts || prev?.subCourt === selectedSubCourt)
                          ? null
                          : { ...slot, subCourt: hasSubCourts ? selectedSubCourt : undefined }
                      );
                      setPrefillNotice((prev) => (prev?.type === 'unavailable' ? null : prev));
                    }}
                    className={`p-3 sm:p-4 rounded-2xl border text-left relative overflow-hidden w-full min-w-0 flex flex-col justify-between ${
                      isSelected
                        ? `${GLASS_SELECTED} text-white ring-1 ring-orange-500/35 shadow-lg cursor-pointer`
                        : isAvailable
                        ? `${GLASS_CARD} hover:border-orange-500/40 text-slate-200 cursor-pointer`
                        : status === 'HOLDING'
                        ? 'border-amber-500/30 bg-amber-500/[0.06] text-amber-300 cursor-not-allowed opacity-75'
                        : status === 'CLOSED'
                        ? 'border-red-500/25 bg-red-500/[0.05] text-red-400 cursor-not-allowed opacity-60'
                        : 'border-white/[0.05] bg-white/[0.015] text-slate-500 cursor-not-allowed opacity-50'
                    }`}
                  >
                    {/* Hàng trên: Icon đồng hồ + Khung giờ đầy đủ căn bên trái, các badge căn bên phải */}
                    <div className="flex items-center justify-between gap-1.5 sm:gap-2 w-full">
                      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
                        <Clock className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${isSelected ? 'text-orange-400' : 'text-slate-400'}`} />
                        <span className={`font-mono font-semibold text-xs sm:text-sm tracking-tight whitespace-nowrap ${
                          isSelected ? 'text-white' : 'text-slate-100'
                        }`}>
                          {timeRangeText}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                        {hasSubCourts && (
                          <span className={`px-1.5 sm:px-2 py-0.5 rounded-md text-[10px] sm:text-xs font-bold tracking-normal sm:tracking-wider whitespace-nowrap shrink-0 ${
                            isSelected
                              ? 'bg-orange-500/20 text-orange-200 border border-orange-500/40'
                              : 'bg-orange-950/70 text-orange-300 border border-orange-800/70'
                          }`}>
                            {formatSubCourtLabel(selectedSubCourt).toUpperCase()}
                          </span>
                        )}

                        <span className={`px-1.5 sm:px-2 py-0.5 rounded-md text-[10px] sm:text-xs font-bold uppercase tracking-normal sm:tracking-wider whitespace-nowrap shrink-0 ${
                          isSelected 
                            ? 'bg-orange-500 text-white shadow-sm' 
                            : isAvailable
                            ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-800/80'
                            : status === 'HOLDING'
                            ? 'bg-amber-950/80 text-amber-400 border border-amber-800/80'
                            : status === 'CLOSED'
                            ? 'bg-red-950/80 text-red-400 border border-red-800/80'
                            : 'bg-white/[0.05] text-slate-400'
                        }`}>
                          {isSelected ? 'Selected' : status === 'AVAILABLE' ? 'Available' : status === 'HOLDING' ? 'Holding' : status === 'CLOSED' ? 'Maintenance' : 'Booked'}
                        </span>
                      </div>
                    </div>

                    {/* Session duration, Peak/Standard Hours indicator, and calculated rate */}
                    <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-white/[0.08] text-[11px] sm:text-xs w-full">
                      <span className={isSelected ? 'text-orange-200/90 font-medium' : 'text-slate-400 font-medium'}>
                        {slot.durationHours}h · {(slot.start >= '17:30' || slot.start === '18:00' || slot.start === '19:30') ? 'Peak Hours' : 'Standard Hours'}{extraNote ? ` (${extraNote})` : ''}
                      </span>
                      <span className="font-mono font-bold text-xs sm:text-sm text-orange-400">
                        {calculatedPrice.toLocaleString('en-US')} VND
                      </span>
                    </div>
                  </button>
                );
              })}
              </div>
            )}
          </div>

        </div>

        {/* STEP 3: ADD-ONS & CUSTOMER FORM */}
        <form onSubmit={handleBookingSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Add-on Services & Inputs (Left 7 cols) */}
          <div className={`lg:col-span-7 ${GLASS_PANEL} p-6 sm:p-8 space-y-6`}>
            <h2 className="text-base font-extrabold text-white font-heading flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-red-600 text-white text-xs flex items-center justify-center font-bold">
                3
              </span>
              <span>Court Add-ons & Amenities</span>
            </h2>

            <div className="space-y-4">
              
              {/* Add-on 1: Water */}
              <div className={`p-4 rounded-2xl border flex items-center justify-between ${(addons?.mineralWaterBottles || 0) > 0 ? GLASS_SELECTED : GLASS_CARD}`}>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/25 flex items-center justify-center shrink-0">
                    <Droplet className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-bold text-xs text-white">Chilled Mineral Water / Pocari Sweat</h4>
                    <p className="text-[11px] text-slate-400">15,000 VND / Bottle (Chilled & served court-side)</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAddons(prev => ({ ...prev, mineralWaterBottles: Math.max(0, (prev?.mineralWaterBottles || 0) - 1) }))}
                    className="w-8 h-8 rounded-lg border border-white/[0.1] bg-white/[0.05] font-bold text-white hover:bg-white/[0.1] transition-colors cursor-pointer"
                  >
                    -
                  </button>
                  <span className="font-mono font-bold text-xs w-6 text-center text-white">{addons?.mineralWaterBottles || 0}</span>
                  <button
                    type="button"
                    onClick={() => setAddons(prev => ({ ...prev, mineralWaterBottles: (prev?.mineralWaterBottles || 0) + 1 }))}
                    className="w-8 h-8 rounded-lg border border-white/[0.1] bg-white/[0.05] font-bold text-white hover:bg-white/[0.1] transition-colors cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Add-on 2: Ball crate */}
              <label className={`p-4 rounded-2xl border flex items-center justify-between cursor-pointer ${addons?.mikasaBallCrate ? GLASS_SELECTED : GLASS_CARD}`}>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/25 flex items-center justify-center shrink-0">
                    <Flame className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-bold text-xs text-white">Extra Mikasa 1-Ball Training Crate</h4>
                    <p className="text-[11px] text-slate-400">+100,000 VND / Session (Ideal for team spiking drills)</p>
                  </div>
                </div>

                <input
                  type="checkbox"
                  checked={addons?.mikasaBallCrate || false}
                  onChange={(e) => setAddons(prev => ({ ...prev, mikasaBallCrate: e.target.checked }))}
                  className="w-5 h-5 accent-red-600 rounded cursor-pointer"
                />
              </label>

              {/* Add-on 3: Certified Referee */}
              <label className={`p-4 rounded-2xl border flex items-center justify-between cursor-pointer ${addons?.certifiedReferee ? GLASS_SELECTED : GLASS_CARD}`}>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-red-500/10 text-red-400 border border-red-500/25 flex items-center justify-center shrink-0">
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-bold text-xs text-white">Certified Official Referee</h4>
                    <p className="text-[11px] text-slate-400">+200,000 VND / Match (Match officiating & whistle)</p>
                  </div>
                </div>

                <input
                  type="checkbox"
                  checked={addons?.certifiedReferee || false}
                  onChange={(e) => setAddons(prev => ({ ...prev, certifiedReferee: e.target.checked }))}
                  className="w-5 h-5 accent-red-600 rounded cursor-pointer"
                />
              </label>

            </div>

            {/* Customer Inputs */}
            <div ref={contactSectionRef} className="border-t border-white/10 pt-5 space-y-4 scroll-mt-24">
              {prefillNotice?.type === 'ready' && (
                <div role="status" className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/35 text-emerald-200 text-xs font-semibold flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" /><span>{prefillNotice.text}</span>
                </div>
              )}
              <h3 className="font-bold text-xs text-white uppercase tracking-wider">
                Booking Contact Information:
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Marcus Tran"
                    className="dva-glass-input w-full px-3.5 py-2.5 text-[16px] sm:text-xs"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-300 mb-1">
                    Phone Number (WhatsApp / Zalo) *
                  </label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="0903 123 456"
                    className="dva-glass-input w-full px-3.5 py-2.5 text-[16px] sm:text-xs font-sans tabular-nums"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-300 mb-1">
                    Email Address (For Instant Receipt) *
                  </label>
                  <input
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="marcus.tran@gmail.com"
                    className="dva-glass-input w-full px-3.5 py-2.5 text-[16px] sm:text-xs"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-300 mb-1">
                    Notes or Net Height Preference (Optional):
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Set net height for Men (2.43m) or Women (2.24m)"
                    className="dva-glass-input w-full px-3.5 py-2.5 text-[16px] sm:text-xs"
                  />
                </div>
              </div>
            </div>

          </div>

          {/* Pricing Summary, Auto VietQR Transfer Memo & Checkout Button (Right 5 cols) */}
          <div className="lg:col-span-5 space-y-4">
            
            <div className={`${GLASS_PANEL} p-6 sm:p-8 space-y-5`}>
              <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
                <h3 className="font-heading font-extrabold text-base text-white">Order Summary & Checkout</h3>
                {selectedSlotObj && selectedCourt && (
                  <button type="button" onClick={handleCopyBookingLink} className={`px-3 py-1.5 rounded-full text-[11px] font-bold border inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${copiedShareLink ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300' : 'bg-white/[0.06] border-white/15 hover:bg-white/[0.12] text-orange-300 hover:text-white'}`}>
                    {copiedShareLink ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                    <span>{copiedShareLink ? 'Đã copy link!' : 'Copy Link gửi khách'}</span>
                  </button>
                )}
              </div>

              <div className="space-y-3 text-xs">
                
                <div className="flex justify-between text-slate-400">
                  <span>Selected Court:</span>
                  <span className="font-bold text-white text-right">
                    {selectedCourt?.name}{hasSubCourts ? ` - ${formatSubCourtLabel(selectedSubCourt)}` : ''}
                  </span>
                </div>

                <div className="flex justify-between text-slate-400">
                  <span>Session Slot:</span>
                  <span className="font-bold text-white">{selectedSlotObj?.label || 'Not selected'} ({sessionHours}h)</span>
                </div>

                <div className="flex justify-between text-slate-400">
                  <span>Date:</span>
                  <span className="font-bold text-white">{bookingDate}</span>
                </div>

                <div className="flex justify-between text-slate-400">
                  <span>Court Fee ({sessionHours}h @ {(hourlyRate / 1000).toLocaleString('en-US')}k/h):</span>
                  <span className="font-mono font-semibold text-white">{courtPrice.toLocaleString('en-US')} VND</span>
                </div>

                <div className="flex justify-between text-slate-400">
                  <span>Selected Add-ons:</span>
                  <span className={`font-mono font-semibold ${addonsPrice > 0 ? 'text-orange-400' : 'text-slate-300'}`}>
                    {addonsPrice > 0 ? `+${addonsPrice.toLocaleString('en-US')} VND` : '0 VND'}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-emerald-400 font-semibold bg-emerald-500/[0.08] p-3 rounded-xl border border-emerald-500/25">
                  <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-400" />
                  <span>Includes 1 Free Mikasa V200W Match Ball</span>
                </div>

                {/* AUTO-GENERATED TRANSFER MEMO PREVIEW */}
                <div className="bg-white/[0.025] p-3.5 rounded-2xl border border-orange-500/35 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-orange-400 uppercase font-black tracking-wider flex items-center gap-1">
                      <QrCode className="w-3.5 h-3.5" />
                      <span>Auto-Generated Bank Transfer Memo</span>
                    </span>
                    <span className="text-[9px] bg-orange-500/15 text-orange-300 border border-orange-500/30 px-1.5 py-0.5 rounded font-mono">VietQR Ready</span>
                  </div>
                  <div className="font-mono font-black text-xs text-white tracking-wide bg-white/[0.04] p-2 rounded-lg border border-white/[0.08] select-all">
                    {generatedTransferContent}
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Includes your chosen court and session time. Scanned instantly via your mobile banking app.
                  </p>
                </div>

                <div className="border-t border-white/[0.08] pt-3 flex justify-between items-baseline">
                  <span className="font-bold text-white text-sm">Total Due:</span>
                  <span className="font-mono font-black text-2xl text-orange-400 tabular-nums">
                    {totalPrice.toLocaleString('en-US')} VND
                  </span>
                </div>

              </div>

              {commercePaused ? (
                <div className="rounded-2xl bg-white/[0.04] border border-amber-500/35 p-4 text-center space-y-2.5">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300 text-[11px] font-black uppercase tracking-wider">
                    Đang bảo trì — Tạm dừng đặt sân trực tuyến
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {commercePauseMessage}
                  </p>
                  <a
                    href="https://zalo.me/0768299329"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-2 w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-110 text-slate-950 font-extrabold text-xs transition-all"
                  >
                    <span>Liên hệ Zalo 0768 299 329</span>
                  </a>
                </div>
              ) : (
                <>
                  {/* VietQR Bank Info preview */}
                  <div className={`${GLASS_CARD} rounded-2xl p-4 space-y-1 text-[11px] text-slate-400`}>
                    <div className="font-bold text-white flex items-center gap-1.5">
                      <QrCode className="w-4 h-4 text-red-500" />
                      <span>Beneficiary Account Information:</span>
                    </div>
                    <div>Bank: <strong className="text-white">MB Bank</strong> · Account: <strong className="font-mono text-orange-400">0002090671521</strong></div>
                    <div>Beneficiary: <strong className="text-white">HOANG QUOC DUY</strong></div>
                  </div>

                  <TermsConsentCheckbox
                    checked={termsAgreed}
                    onChange={(v) => { setTermsAgreed(v); if (v) setTermsError(false); }}
                    error={termsError}
                  />

                  <button
                    type="submit"
                    disabled={isSubmitting || selectedCourtIsMaintenance || !selectedCourt || isLoadingCourts || !termsAgreed}
                    className={`w-full py-4 px-6 rounded-2xl font-bold text-sm text-white transition-all flex items-center justify-center gap-2 ${
                      selectedCourtIsMaintenance || !selectedCourt || isLoadingCourts || !termsAgreed
                        ? 'bg-slate-800 border border-slate-700 text-slate-400 cursor-not-allowed opacity-75'
                        : 'bg-gradient-to-r from-red-600 to-orange-500 hover:brightness-110 shadow-lg shadow-red-900/40 cursor-pointer'
                    }`}
                  >
                    {isLoadingCourts ? (
                      <span>Loading Court Information...</span>
                    ) : selectedCourtIsMaintenance ? (
                      <span>🛠️ Under Maintenance - Unavailable</span>
                    ) : !selectedCourt ? (
                      <span>Select Court</span>
                    ) : isSubmitting ? (
                      <span>Generating VietQR code...</span>
                    ) : (
                      <>
                        <CreditCard className="w-4 h-4" />
                        <span>Confirm Reservation</span>
                      </>
                    )}
                  </button>

                  <p className="text-[11px] text-slate-500 text-center">
                    Your session time slot is immediately reserved and duplicate-protected upon checkout.
                  </p>
                  <CheckoutReconcileNote />
                </>
              )}

            </div>

          </div>

        </form>

      </div>

      {/* VIETQR PAYMENT MODAL */}
      {showQRModal && (
        <VietQRModal
          booking={activeBooking}
          onClose={handleCloseQRModal}
          onPaymentSuccess={handlePaymentSuccess}
        />
      )}

    </div>
  );
};

export const CourtBookingPage: React.FC = () => {
  return (
    <CourtBookingErrorBoundary>
      <CourtBookingContent />
    </CourtBookingErrorBoundary>
  );
};
