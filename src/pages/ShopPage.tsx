import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ConnectionRetryCard, SlowServerPill } from '../components/common/GlassLoading';
import { CommercePauseBanner } from '../components/common/CommercePauseBanner';
import { TermsConsentCheckbox } from '../components/TermsConsentCheckbox';
import { CheckoutStepper, CheckoutReconcileNote } from '../components/CheckoutStepper';
import { useSystemStatus } from '../context/SystemStatusContext';
import { onSpotlightMove, Reveal } from '../components/ui/Reveal';
import { useSafariResumeRefresh } from '../utils/safariLifecycle';
import {
  ShoppingBag,
  Sparkles,
  Ruler,
  Truck,
  MapPin,
  QrCode,
  Copy,
  Check,
  CheckCircle2,
  X,
  Search,
  ShieldCheck,
  Shirt,
  ArrowRight,
  ArrowLeft,
  Loader2,
  AlertCircle,
  Info,
  Phone,
  Mail,
  User as UserIcon,
  Instagram,
  Eye,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2,
  Minus,
  Plus,
  ChevronLeft,
  ChevronRight,
  BadgePercent,
  Clock,
  Receipt,
} from 'lucide-react';
import { ReceiptModal, mapOrderToReceipt } from '../components/common/ReceiptModal';
import {
  StoreProduct,
  StoreCategoryId,
  DeliveryMethod,
  SHOP_CATEGORIES,
  isJerseyCategory,
  isBallProduct,
  productRequiresSizeSelection,
  getShopCategoryCode,
  getShopCategoryLabel,
  getProductUrlPath,
  getProductGalleryItems,
  slugifyProductName,
  StoreOrder,
  type ProductGalleryItem,
} from '../types';
import { storeService, STORE_PRODUCTS_SYNC_KEY } from '../services/api';
import type { AdministrativeProvince } from '../data/vietnamAddressData';
import {
  optimizeCloudinaryUrl,
  buildCloudinarySrcSet,
  type CloudinaryImagePreset,
} from '../utils/cloudinary';
import {
  DEFAULT_SHOP_SIZE_GUIDE,
  resolveProductGender,
  type ProductGenderCategory,
  type ShopSizeGuideConfig,
} from '../shared/sizeGuide';

const DEFAULT_COURT_PICKUP_ADDRESS = '155 Truong Chinh - Thanh Xuan - Hanoi (DVA Court - BTL Thong Tin)';
const FALLBACK_PRODUCT_IMAGE = '/courts/btl.webp';
const CARD_IMAGE_SIZES = '(max-width: 640px) 48vw, (max-width: 1024px) 32vw, 24vw';

const GENDER_BADGE_CLASS: Record<ProductGenderCategory, string> = {
  MALE: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
  FEMALE: 'bg-pink-500/15 text-pink-300 border-pink-500/35',
};
const GENDER_LABEL: Record<ProductGenderCategory, string> = { MALE: "Men's Fit", FEMALE: "Women's Fit" };

interface ShopFadeImageProps {
  src: string;
  alt: string;
  preset: CloudinaryImagePreset;
  className?: string;
  width?: number;
  height?: number;
  fetchPriority?: 'high' | 'low' | 'auto';
  loading?: 'eager' | 'lazy';
  shimmerClassName?: string;
}

const ShopFadeImage: React.FC<ShopFadeImageProps> = ({
  src,
  alt,
  preset,
  className = '',
  width,
  height,
  fetchPriority,
  loading = 'eager',
  shimmerClassName = 'rounded-2xl',
}) => {
  const [hasError, setHasError] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const effectiveRaw = hasError ? FALLBACK_PRODUCT_IMAGE : src || FALLBACK_PRODUCT_IMAGE;
  const optimizedSrc = optimizeCloudinaryUrl(effectiveRaw, preset);

  useEffect(() => {
    setHasError(false);
    setIsLoaded(false);
  }, [src]);

  useEffect(() => {
    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      setIsLoaded(true);
    }
  }, [optimizedSrc]);

  return (
    <>
      {!isLoaded && (
        <div
          aria-hidden="true"
          className={`absolute inset-0 animate-pulse bg-gradient-to-br from-slate-800/80 via-slate-900 to-slate-800/60 ${shimmerClassName}`}
        />
      )}
      <img
        ref={imgRef}
        src={optimizedSrc}
        alt={alt}
        width={width}
        height={height}
        loading={loading}
        decoding="async"
        fetchPriority={fetchPriority}
        onLoad={() => setIsLoaded(true)}
        onError={() => {
          if (!hasError && effectiveRaw !== FALLBACK_PRODUCT_IMAGE) {
            setHasError(true);
          } else {
            setIsLoaded(true);
          }
        }}
        className={`${className} transition-opacity duration-300 ${isLoaded ? 'opacity-100' : 'opacity-0'}`}
      />
    </>
  );
};

const ShopProductGridSkeleton: React.FC = () => (
  <div className="space-y-4">
    <div
      aria-label="Loading store catalog"
      className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4.5"
    >
      {Array.from({ length: 8 }).map((_, idx) => (
        <div
          key={`shop-skeleton-${idx}`}
          className="dva-skeleton rounded-2xl overflow-hidden flex flex-col justify-between"
        >
          <div>
            <div className="relative aspect-[4/5] w-full dva-skeleton-bar rounded-none">
              <div className="absolute top-2.5 left-2.5 h-4 w-12 rounded-full bg-white/[0.08]" />
              <div className="absolute top-2.5 right-2.5 h-4 w-14 rounded-full bg-white/[0.08]" />
            </div>
            <div className="p-2.5 sm:p-3.5 space-y-2">
              <div className="dva-skeleton-bar h-3.5 w-11/12" />
              <div className="dva-skeleton-bar h-3.5 w-2/3" />
              <div className="dva-skeleton-bar h-5 w-28 mt-1 rounded-full" />
            </div>
          </div>
          <div className="px-2.5 pb-2.5 sm:px-3.5 sm:pb-3.5 pt-2 border-t border-white/[0.07] flex items-center justify-between gap-2">
            <div className="dva-skeleton-bar h-4 w-20" />
            <div className="dva-skeleton-bar h-7 w-14 rounded-full" />
          </div>
        </div>
      ))}
    </div>
    <SlowServerPill active />
  </div>
);

interface ShopProductCardProps {
  product: StoreProduct;
  index: number;
  discountPct: number | null;
  commercePaused?: boolean;
  onNavigate: (path: string) => void;
  onQuickView: (product: StoreProduct) => void;
  onBuyNow: (product: StoreProduct) => void;
}

const ShopProductCard: React.FC<ShopProductCardProps> = ({
  product,
  index,
  discountPct,
  commercePaused = false,
  onNavigate,
  onQuickView,
  onBuyNow,
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const [pinnedSide, setPinnedSide] = useState<'FRONT' | 'BACK' | null>(null);
  const [frontLoaded, setFrontLoaded] = useState(false);
  const [frontError, setFrontError] = useState(false);
  const [backActivated, setBackActivated] = useState(false);
  const [backLoaded, setBackLoaded] = useState(false);
  const [backError, setBackError] = useState(false);
  const frontImgRef = useRef<HTMLImageElement | null>(null);

  const rawFrontSrc = (product.frontImage || product.imageUrl || FALLBACK_PRODUCT_IMAGE).trim();
  const rawBackSrc = product.backImage?.trim() || '';
  const hasDistinctBack = Boolean(
    product.backImage &&
    rawBackSrc &&
    rawBackSrc !== (product.frontImage || '').trim() &&
    rawBackSrc !== rawFrontSrc
  );

  const effectiveFrontRaw = frontError ? FALLBACK_PRODUCT_IMAGE : rawFrontSrc;
  const frontSrc = optimizeCloudinaryUrl(effectiveFrontRaw, 'card');
  const frontSrcSet = frontError ? undefined : buildCloudinarySrcSet(rawFrontSrc, [400, 600, 800]);

  const backSrc = hasDistinctBack ? optimizeCloudinaryUrl(rawBackSrc, 'card') : '';
  const backSrcSet = hasDistinctBack ? buildCloudinarySrcSet(rawBackSrc, [400, 600, 800]) : undefined;

  useEffect(() => {
    setPinnedSide(null);
    setFrontLoaded(false);
    setFrontError(false);
    setBackActivated(false);
    setBackLoaded(false);
    setBackError(false);
  }, [rawFrontSrc, rawBackSrc]);

  useEffect(() => {
    if (frontImgRef.current?.complete && frontImgRef.current.naturalWidth > 0) {
      setFrontLoaded(true);
    }
  }, [frontSrc]);

  const supportsDesktopHover = () =>
    typeof window !== 'undefined' && Boolean(window.matchMedia?.('(hover: hover)').matches);

  const handleActivateBackView = () => {
    if (!supportsDesktopHover()) return;
    setIsHovered(true);
    if (hasDistinctBack && !backActivated) setBackActivated(true);
  };

  const handleDeactivateBackView = () => setIsHovered(false);

  const handleToggleCardSide = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!hasDistinctBack) return;
    const nextSide = (pinnedSide ? pinnedSide === 'BACK' : isHovered) ? 'FRONT' : 'BACK';
    if (nextSide === 'BACK' && !backActivated) setBackActivated(true);
    setPinnedSide(nextSide);
  };

  const isAboveTheFold = index < 4;
  const wantBack = Boolean(hasDistinctBack && (pinnedSide ? pinnedSide === 'BACK' : isHovered));
  const showBackImage = Boolean(wantBack && backLoaded && !backError);
  const isProdJersey = isJerseyCategory(product.category);
  const isProdBall = isBallProduct(product);
  const genderFit = resolveProductGender(product);
  const canCustomPrint = isProdJersey && product.allowCustomPrint !== false;
  const sizeRange = Array.isArray(product.sizes) && product.sizes.length > 0 ? `${product.sizes[0]}–${product.sizes[product.sizes.length - 1]}` : 'S–4-5XL';
  const specLabel = isProdJersey
    ? (canCustomPrint ? `${sizeRange} · Custom Print` : sizeRange)
    : isProdBall
      ? 'Size 5 · FIVB Match Ball'
      : (Array.isArray(product.sizes) && product.sizes.length > 0 ? product.sizes : ['Standard']).join(' · ');
  const isComingSoon = Boolean(product.isComingSoon);
  const productPath = getProductUrlPath(product);

  return (
    <div
      onMouseMove={onSpotlightMove}
      onMouseEnter={handleActivateBackView}
      onMouseLeave={handleDeactivateBackView}
      onFocus={handleActivateBackView}
      onBlur={handleDeactivateBackView}
      className="dva-spotlight group rounded-3xl bg-white/[0.03] hover:bg-white/[0.05] border border-white/10 hover:border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] hover:-translate-y-1 transition-[transform,background-color,border-color] duration-300 overflow-hidden flex flex-col justify-between h-full"
    >
      <div className="flex flex-col flex-1">
        {/* COMPACT IMAGE CONTAINER (aspect-[4/5]) */}
        <div
          onClick={() => onNavigate(productPath)}
          className="relative aspect-[4/5] w-full overflow-hidden bg-slate-900/60 cursor-pointer"
        >
          {!frontLoaded && (
            <div
              aria-hidden="true"
              className="absolute inset-0 animate-pulse bg-gradient-to-br from-slate-800/80 via-slate-900 to-slate-800/60"
            />
          )}

          {/* Front Image */}
          <img
            ref={frontImgRef}
            src={frontSrc}
            srcSet={frontSrcSet}
            sizes={frontSrcSet ? CARD_IMAGE_SIZES : undefined}
            alt={`${product.name} - Front View`}
            width={600}
            height={750}
            loading={isAboveTheFold ? 'eager' : 'lazy'}
            fetchPriority={isAboveTheFold ? 'high' : 'auto'}
            decoding="async"
            onLoad={() => setFrontLoaded(true)}
            onError={() => {
              if (!frontError && effectiveFrontRaw !== FALLBACK_PRODUCT_IMAGE) {
                setFrontError(true);
              } else {
                setFrontLoaded(true);
              }
            }}
            className={`w-full h-full object-cover object-center transition-all duration-500 ease-out ${
              !frontLoaded ? 'opacity-0 scale-100' : showBackImage ? 'opacity-0 scale-105' : 'opacity-100 scale-100 group-hover:scale-[1.03]'
            }`}
          />

          {/* Back Image: Lazy-mounted strictly on desktop hover/focus and cross-faded only after onLoad */}
          {hasDistinctBack && backActivated && !backError && (
            <img
              src={backSrc}
              srcSet={backSrcSet}
              sizes={backSrcSet ? CARD_IMAGE_SIZES : undefined}
              alt={`${product.name} - Back View`}
              width={600}
              height={750}
              loading="eager"
              decoding="async"
              onLoad={() => setBackLoaded(true)}
              onError={() => setBackError(true)}
              className={`absolute inset-0 w-full h-full object-cover object-center transition-all duration-500 ease-out ${
                showBackImage ? 'opacity-100 scale-105' : 'opacity-0 scale-100'
              }`}
            />
          )}

          <div className="absolute inset-0 bg-gradient-to-t from-[#0E1524]/70 via-transparent to-black/25 pointer-events-none" />

          {/* Top-left: Coming Soon & Discount Stack */}
          {(isComingSoon || discountPct) && (
            <div className="absolute top-2.5 left-2.5 pointer-events-none flex flex-col items-start gap-1">
              {isComingSoon && (
                <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 bg-[#130D26]/90 border border-violet-400/55 text-violet-200 text-[10px] font-extrabold tracking-wider shadow-[0_4px_14px_rgba(139,92,246,0.3)]">
                  <Clock className="w-2.5 h-2.5 text-violet-300" />
                  <span>COMING SOON</span>
                </span>
              )}
              {discountPct && (
                <span className="rounded-full px-2.5 py-0.5 bg-rose-600/95 text-white text-[10px] font-bold shadow-sm">
                  -{discountPct}%
                </span>
              )}
            </div>
          )}

          {/* Top-right: Gender Fit Badge */}
          {genderFit && (
            <span
              className={`absolute top-2.5 right-2.5 pointer-events-none rounded-full px-2.5 py-0.5 bg-[#0B0D12]/85 border text-[10px] font-bold tracking-wider ${
                genderFit === 'MALE'
                  ? 'border-sky-400/50 text-sky-300'
                  : 'border-pink-400/50 text-pink-300'
              }`}
            >
              {genderFit === 'MALE' ? 'MEN' : 'WOMEN'}
            </span>
          )}

          {/* Bottom-left: Front / Back Toggle (distinct back image only) */}
          {hasDistinctBack && (
            <button
              type="button"
              onClick={handleToggleCardSide}
              aria-label={`Switch to ${wantBack ? 'Front' : 'Back'} view`}
              className="absolute bottom-2.5 left-2.5 min-h-[36px] rounded-full px-3 bg-[#0B0D12]/85 hover:bg-[#0B0D12] border border-white/15 text-[11px] font-medium text-slate-100 flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span className={`w-1.5 h-1.5 rounded-full ${wantBack ? 'bg-orange-400' : 'bg-emerald-400'}`} />
              <span>{wantBack ? 'Back' : 'Front'}</span>
            </button>
          )}

          {/* Bottom-right: Quick View Action Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onQuickView(product);
            }}
            aria-label={`Quick view ${product.name}`}
            className="absolute bottom-2.5 right-2.5 w-9 h-9 rounded-full bg-[#0B0D12]/85 hover:bg-[#0B0D12] border border-white/15 text-orange-400 flex items-center justify-center transition-colors cursor-pointer"
            title="Quick View"
          >
            <Eye className="w-4 h-4" />
          </button>
        </div>

        {/* CARD BODY: Clean & Minimalist (No description snippet!) */}
        <div className="p-2.5 sm:p-3.5 space-y-2 flex-1 flex flex-col justify-between">
          <Link to={productPath} className="block group/title">
            <h3 className="font-heading font-black text-xs sm:text-sm text-white group-hover/title:text-orange-400 transition-colors leading-snug line-clamp-2 min-h-[2rem] sm:min-h-[2.5rem]">
              {product.name}
            </h3>
          </Link>

          {/* Compact Attribute Pill */}
          <div className="min-w-0">
            <span className="inline-flex items-center rounded-full px-2.5 py-1 bg-white/[0.05] border border-white/10 text-[11px] text-slate-300 truncate max-w-full">
              <span className="truncate">{specLabel}</span>
            </span>
          </div>
        </div>
      </div>

      {/* CARD FOOTER: Stacked on mobile (< sm) so COMING SOON / BUY never overlaps price; single row on >= sm */}
      <div className="px-2.5 pb-2.5 sm:px-3.5 sm:pb-3.5 pt-2.5 border-t border-white/10 flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:justify-between shrink-0">
        <div className="min-w-0">
          <div className="flex items-baseline gap-1.5 flex-wrap">
            <span className="font-heading font-bold text-xs sm:text-sm md:text-base text-emerald-400 whitespace-nowrap">
              {Number(product.price || 0).toLocaleString('vi-VN')} đ
            </span>
            {product.originalPrice && product.originalPrice > product.price && (
              <span className="text-[10px] sm:text-xs text-slate-500 line-through font-mono whitespace-nowrap">
                {Number(product.originalPrice).toLocaleString('vi-VN')} đ
              </span>
            )}
          </div>
        </div>

        {commercePaused ? (
          <span className="w-full sm:w-auto justify-center h-8 px-3 rounded-full text-[10.5px] sm:text-xs font-bold inline-flex items-center bg-amber-500/15 text-amber-300 border border-amber-500/35 whitespace-nowrap shrink-0">
            Đang bảo trì
          </span>
        ) : (
          <button
            type="button"
            disabled={isComingSoon || Boolean(product.isPaused)}
            onClick={() => onBuyNow(product)}
            className={`w-full sm:w-auto justify-center rounded-full font-semibold inline-flex items-center transition-all whitespace-nowrap shrink-0 ${
              isComingSoon
                ? 'h-8 px-3 text-[10.5px] sm:text-xs gap-1.5 bg-violet-500/12 text-violet-200 border border-violet-400/35 cursor-not-allowed'
                : product.isPaused
                  ? 'h-8 px-3.5 text-xs gap-1.5 bg-white/[0.05] text-slate-500 cursor-not-allowed border border-white/10'
                  : 'h-8 px-3.5 text-xs gap-1.5 cursor-pointer bg-gradient-to-r from-rose-600 to-orange-500 hover:brightness-110 text-white shadow-[0_0_16px_rgba(249,115,22,0.3)]'
            }`}
          >
            {isComingSoon ? <Clock className="w-3 h-3 text-violet-300 shrink-0" /> : <ShoppingBag className="w-3.5 h-3.5 shrink-0" />}
            <span>{isComingSoon ? 'COMING SOON' : product.isPaused ? 'Paused' : 'BUY'}</span>
          </button>
        )}
      </div>
    </div>
  );
};

export const ShopPage: React.FC = () => {
  const { commercePaused, message: commercePauseMessage } = useSystemStatus();
  const navigate = useNavigate();
  const { categorySlug, productSlug } = useParams<{ categorySlug?: string; productSlug?: string }>();

  const [initialCache] = useState(() => storeService.getCachedProducts({ activeOnly: true }));
  const [products, setProducts] = useState<StoreProduct[]>(() =>
    initialCache
      ? initialCache.data.filter((p) => p.isActive !== false && p.isPaused !== true)
      : []
  );
  const [loading, setLoading] = useState<boolean>(() => !initialCache);
  const [activeCategory, setActiveCategory] = useState<'ALL' | StoreCategoryId>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Size Guide Modal (Per-Product Custom Guide with Global Male/Female Fallback)
  const [isSizeGuideOpen, setIsSizeGuideOpen] = useState<boolean>(false);
  const [sizeGuideGender, setSizeGuideGender] = useState<ProductGenderCategory>('MALE');
  const [sizeGuideProduct, setSizeGuideProduct] = useState<StoreProduct | null>(null);
  const [sizeGuide, setSizeGuide] = useState<ShopSizeGuideConfig>(DEFAULT_SHOP_SIZE_GUIDE);

  const productHasSizeGuide = (product?: StoreProduct | null) =>
    Boolean(product && (product.customSizeGuide?.rows?.length || isJerseyCategory(product.category)));

  const openSizeGuide = (product?: StoreProduct | null) => {
    setSizeGuideProduct(product ?? null);
    setSizeGuideGender(resolveProductGender(product) ?? 'MALE');
    setIsSizeGuideOpen(true);
  };

  useEffect(() => {
    let mounted = true;
    storeService.getSizeGuide().then((cfg) => {
      if (mounted && cfg) setSizeGuide(cfg);
    }).catch(() => {});
    return () => { mounted = false; };
  }, []);

  // Quick View Modal
  const [quickViewProduct, setQuickViewProduct] = useState<StoreProduct | null>(null);
  const [quickViewImageIndex, setQuickViewImageIndex] = useState<number>(0);

  // High-Res Image Zoom / Lightbox Modal
  const [zoomLightbox, setZoomLightbox] = useState<{
    isOpen: boolean;
    title: string;
    images: ProductGalleryItem[];
    activeIndex: number;
    zoomLevel: number;
  }>({
    isOpen: false,
    title: '',
    images: [],
    activeIndex: 0,
    zoomLevel: 1,
  });

  useEffect(() => {
    if (!zoomLightbox.isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setZoomLightbox((prev) => ({ ...prev, isOpen: false }));
      } else if (e.key === 'ArrowLeft') {
        setZoomLightbox((prev) =>
          prev.images.length > 1
            ? { ...prev, activeIndex: (prev.activeIndex - 1 + prev.images.length) % prev.images.length }
            : prev
        );
      } else if (e.key === 'ArrowRight') {
        setZoomLightbox((prev) =>
          prev.images.length > 1
            ? { ...prev, activeIndex: (prev.activeIndex + 1) % prev.images.length }
            : prev
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomLightbox.isOpen]);

  // Buy Now Checkout Modal State
  const [selectedProduct, setSelectedProduct] = useState<StoreProduct | null>(null);
  const [checkoutStep, setCheckoutStep] = useState<'FORM' | 'PAYMENT' | 'CONFIRMED'>('FORM');
  const [termsAgreed, setTermsAgreed] = useState(false);
  const [termsError, setTermsError] = useState(false);

  // Checkout Form Fields
  const [selectedSize, setSelectedSize] = useState<string>('L');
  const [quantity, setQuantity] = useState<number>(1);
  const [heightCm, setHeightCm] = useState<string>('');
  const [weightKg, setWeightKg] = useState<string>('');
  const [enableCustomPrint, setEnableCustomPrint] = useState<boolean>(true);
  const [customName, setCustomName] = useState<string>('');
  const [customNumber, setCustomNumber] = useState<string>('');

  // Customer & Delivery Fields
  const [customerName, setCustomerName] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [socialLink, setSocialLink] = useState<string>('');
  const [usePhoneAsZalo, setUsePhoneAsZalo] = useState<boolean>(false);
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('COURT_PICKUP');
  const [shippingAddress, setShippingAddress] = useState<string>('');
  const [orderNotes, setOrderNotes] = useState<string>('');

  // 4-Level Cascading Address State (lazy-loaded on HOME_DELIVERY)
  const [provinces, setProvinces] = useState<AdministrativeProvince[]>([]);
  const [formatAddressFn, setFormatAddressFn] = useState<
    ((street: string, ward: string, district: string, province: string) => string) | null
  >(null);
  const [selectedProvince, setSelectedProvince] = useState<string>('Hà Nội');
  const [selectedDistrict, setSelectedDistrict] = useState<string>('Quận Thanh Xuân');
  const [selectedWard, setSelectedWard] = useState<string>('Phường Phương Liệt');
  const [specificAddress, setSpecificAddress] = useState<string>('');

  const availableDistricts = useMemo(() => {
    const prov = provinces.find((p) => p.name === selectedProvince);
    return prov ? prov.districts : [];
  }, [provinces, selectedProvince]);

  const availableWards = useMemo(() => {
    const dist = availableDistricts.find((d) => d.name === selectedDistrict);
    return dist ? dist.wards : [];
  }, [availableDistricts, selectedDistrict]);

  const handleProvinceChange = (newProvince: string) => {
    setSelectedProvince(newProvince);
    const prov = provinces.find((p) => p.name === newProvince);
    const firstDist = prov?.districts[0]?.name || '';
    setSelectedDistrict(firstDist);
    const firstWard = prov?.districts[0]?.wards[0] || '';
    setSelectedWard(firstWard);
  };

  const handleDistrictChange = (newDistrict: string) => {
    setSelectedDistrict(newDistrict);
    const dist = availableDistricts.find((d) => d.name === newDistrict);
    const firstWard = dist?.wards[0] || '';
    setSelectedWard(firstWard);
  };

  // Submission & Payment State
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<StoreOrder | null>(null);
  const [showOrderReceipt, setShowOrderReceipt] = useState(false);
  const [paymentInfo, setPaymentInfo] = useState<{
    bankId: string;
    bankName: string;
    accountNo: string;
    accountName: string;
    amount: number;
    transferContent: string;
    qrUrl: string;
  } | null>(null);
  const [confirmingTransfer, setConfirmingTransfer] = useState<boolean>(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Dedicated Product Detail View State (when URL matches /shop/:categorySlug/:productSlug)
  const [detailImageIndex, setDetailImageIndex] = useState<number>(0);
  const [detailSelectedSize, setDetailSelectedSize] = useState<string>('L');
  const [detailQuantity, setDetailQuantity] = useState<number>(1);
  const [detailPlayerName, setDetailPlayerName] = useState<string>('');
  const [detailPlayerNumber, setDetailPlayerNumber] = useState<string>('');
  const [detailHeight, setDetailHeight] = useState<string>('');
  const [detailWeight, setDetailWeight] = useState<string>('');
  const [detailDelivery, setDetailDelivery] = useState<DeliveryMethod>('COURT_PICKUP');
  const [detailShippingAddress, setDetailShippingAddress] = useState<string>('');

  // Dynamic-import Vietnam administrative address dataset (44 KB) only when HOME_DELIVERY is selected
  useEffect(() => {
    const needsAddressData = Boolean(selectedProduct && deliveryMethod === 'HOME_DELIVERY');
    if (!needsAddressData || provinces.length > 0) return;

    let active = true;
    import('../data/vietnamAddressData').then((mod) => {
      if (!active) return;
      setProvinces(mod.VIETNAM_PROVINCES);
      setFormatAddressFn(() => mod.formatVietnameseAddress);
    });
    return () => {
      active = false;
    };
  }, [selectedProduct, deliveryMethod, provinces.length]);

  useEffect(() => {
    if (deliveryMethod === 'HOME_DELIVERY') {
      const fullAddr = formatAddressFn
        ? formatAddressFn(specificAddress, selectedWard, selectedDistrict, selectedProvince)
        : [specificAddress.trim(), selectedWard, selectedDistrict, selectedProvince].filter(Boolean).join(', ');
      setShippingAddress(fullAddr);
    }
  }, [deliveryMethod, specificAddress, selectedWard, selectedDistrict, selectedProvince, formatAddressFn]);

  const [loadError, setLoadError] = useState<string | null>(null);
  const fetchCatalog = useCallback(async (showSpinner: boolean, forceRefresh = false) => {
    if (showSpinner) setLoading(true);
    setLoadError(null);
    try {
      const res = await storeService.getProducts({ activeOnly: true, forceRefresh });
      const activeList = Array.isArray(res)
        ? res.filter((p) => p.isActive !== false && p.isPaused !== true)
        : [];
      setProducts(activeList);
    } catch (err: any) {
      setLoadError(err?.message || 'Không thể tải danh mục sản phẩm.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!initialCache || initialCache.isStale) {
      void fetchCatalog(!initialCache, Boolean(initialCache?.isStale));
    }

    const handleCrossTabSync = (e: StorageEvent) => {
      if (e.key === STORE_PRODUCTS_SYNC_KEY) {
        storeService.invalidateProductsCache(false);
        void fetchCatalog(false, true);
      }
    };
    window.addEventListener('storage', handleCrossTabSync);
    return () => {
      window.removeEventListener('storage', handleCrossTabSync);
    };
  }, [initialCache, fetchCatalog]);

  useSafariResumeRefresh(
    () => void fetchCatalog(products.length === 0, true),
    { isEmpty: (!loading && products.length === 0) || Boolean(loadError) }
  );

  // Resolve target product if viewing dedicated detail route /shop/:categorySlug/:productSlug
  const currentDetailProduct = useMemo(() => {
    if (!productSlug) return null;
    const normSlug = productSlug.toLowerCase().trim();
    return (
      products.find(
        (p) =>
          p.isActive !== false &&
          p.isPaused !== true &&
          ((p.slug && p.slug.toLowerCase().trim() === normSlug) ||
            slugifyProductName(p.name) === normSlug ||
            p.id === normSlug ||
            p.sku?.toLowerCase() === normSlug)
      ) || null
    );
  }, [products, productSlug]);

  const detailGallery = useMemo(
    () => getProductGalleryItems(currentDetailProduct, FALLBACK_PRODUCT_IMAGE),
    [currentDetailProduct]
  );

  const quickViewGallery = useMemo(
    () => getProductGalleryItems(quickViewProduct, FALLBACK_PRODUCT_IMAGE),
    [quickViewProduct]
  );

  // Synchronize default detail states when product changes
  useEffect(() => {
    if (currentDetailProduct) {
      setDetailImageIndex(0);
      const sizes = Array.isArray(currentDetailProduct.sizes) && currentDetailProduct.sizes.length > 0
        ? currentDetailProduct.sizes
        : isJerseyCategory(currentDetailProduct.category)
        ? ['S', 'M', 'L', 'XL', '2XL']
        : ['M', 'L'];
      setDetailSelectedSize(sizes.includes('L') ? 'L' : sizes[0]);
      setDetailQuantity(1);
      setDetailPlayerName('');
      setDetailPlayerNumber('');
      setDetailHeight('');
      setDetailWeight('');
      setDetailDelivery('COURT_PICKUP');
      setDetailShippingAddress('');
    }
  }, [currentDetailProduct]);

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      if (product.isActive === false || product.isPaused === true) return false;
      if (activeCategory !== 'ALL' && product.category !== activeCategory) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchName = product.name.toLowerCase().includes(q);
        const matchDesc = (product.description || '').toLowerCase().includes(q);
        const matchCat = getShopCategoryLabel(product.category).toLowerCase().includes(q);
        const matchSku = (product.sku || '').toLowerCase().includes(q);
        if (!matchName && !matchDesc && !matchCat && !matchSku) return false;
      }
      return true;
    });
  }, [products, activeCategory, searchQuery]);

  const handleOpenBuyNow = (
    product: StoreProduct,
    preset?: { size?: string; quantity?: number; playerName?: string; playerNumber?: string; height?: string; weight?: string; delivery?: DeliveryMethod; address?: string }
  ) => {
    if (commercePaused || product.isComingSoon || product.isPaused) return; // Prevent order when commerce paused, coming soon or paused
    setSelectedProduct(product);
    setCheckoutStep('FORM');
    setFormError(null);
    setCreatedOrder(null);
    setPaymentInfo(null);
    setTermsAgreed(false);
    setTermsError(false);

    const defaultSizes =
      Array.isArray(product.sizes) && product.sizes.length > 0
        ? product.sizes
        : isJerseyCategory(product.category)
        ? ['S', 'M', 'L', 'XL', '2XL']
        : ['M', 'L'];

    setSelectedSize(preset?.size || (defaultSizes.includes('L') ? 'L' : defaultSizes[0]));
    setQuantity(preset?.quantity && preset.quantity > 0 ? preset.quantity : 1);
    const canPrint = product.allowCustomPrint !== false && isJerseyCategory(product.category);
    setEnableCustomPrint(canPrint);
    setCustomName(canPrint && preset?.playerName ? preset.playerName.toUpperCase() : '');
    setCustomNumber(canPrint && preset?.playerNumber ? preset.playerNumber.replace(/\D/g, '').slice(0, 2) : '');
    setHeightCm(preset?.height || '');
    setWeightKg(preset?.weight || '');
    setDeliveryMethod(preset?.delivery || 'COURT_PICKUP');
    setShippingAddress(preset?.address || '');
  };

  const handleCloseBuyNow = () => {
    setSelectedProduct(null);
    setFormError(null);
    setCheckoutStep('FORM');
    setTermsAgreed(false);
    setTermsError(false);
  };

  const handleOpenQuickView = (product: StoreProduct) => {
    setQuickViewProduct(product);
    setQuickViewImageIndex(0);
  };

  const handleOpenZoom = (product: StoreProduct, initialIndex = 0) => {
    const gallery = getProductGalleryItems(product, FALLBACK_PRODUCT_IMAGE);
    const safeIdx = Math.max(0, Math.min(initialIndex, Math.max(0, gallery.length - 1)));
    setZoomLightbox({
      isOpen: true,
      title: product.name,
      images: gallery,
      activeIndex: safeIdx,
      zoomLevel: 1.5,
    });
  };

  const handleCopyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(label);
    setTimeout(() => setCopiedField(null), 2200);
  };

  const isJersey = selectedProduct
    ? (selectedProduct.allowCustomPrint !== false && isJerseyCategory(selectedProduct.category))
    : false;
  const totalAmount = selectedProduct ? selectedProduct.price * Math.max(1, quantity) : 0;

  const handleCreateOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;
    if (selectedProduct.isComingSoon) {
      setFormError('This product is Coming Soon and not yet available for order.');
      return;
    }
    if (selectedProduct.isPaused) {
      setFormError('This product is temporarily out of stock.');
      return;
    }
    setFormError(null);

    if (customerName.trim().length < 2) {
      setFormError('Please enter your full name (at least 2 characters).');
      return;
    }
    const cleanPhone = phone.trim().replace(/\D/g, '');
    if (cleanPhone.length < 8) {
      setFormError('Please enter a valid phone / Zalo number (at least 8 digits).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormError('Please enter a valid email address to receive your order invoice.');
      return;
    }
    if (deliveryMethod === 'HOME_DELIVERY') {
      if (!specificAddress.trim() || specificAddress.trim().length < 2) {
        setFormError('Please enter your specific street address, house or apartment number.');
        return;
      }
    }

    if (commercePaused) {
      setFormError(commercePauseMessage);
      return;
    }

    if (!termsAgreed) {
      setTermsError(true);
      return;
    }

    setSubmitting(true);
    try {
      const resolvedSocial = usePhoneAsZalo && phone.trim() ? `Zalo: ${phone.trim()}` : socialLink.trim() || undefined;
      const response = await storeService.createOrder({
        customerName: customerName.trim(),
        phone: phone.trim(),
        email: email.trim().toLowerCase(),
        socialLink: resolvedSocial,
        deliveryMethod,
        shippingAddress: deliveryMethod === 'HOME_DELIVERY' ? shippingAddress.trim() : undefined,
        notes: orderNotes.trim() || undefined,
        items: [
          {
            productId: selectedProduct.id,
            productName: selectedProduct.name,
            category: selectedProduct.category,
            price: selectedProduct.price,
            quantity: Math.max(1, quantity),
            size: selectedSize,
            ...(isJersey && heightCm ? { height: Number(heightCm) } : {}),
            ...(isJersey && weightKg ? { weight: Number(weightKg) } : {}),
            ...(isJersey && enableCustomPrint && customName.trim()
              ? { customName: customName.trim().toUpperCase() }
              : {}),
            ...(isJersey && enableCustomPrint && /^\d{1,2}$/.test(customNumber.trim())
              ? { customNumber: customNumber.trim() }
              : {}),
          },
        ],
      });

      setCreatedOrder(response.order);
      setPaymentInfo(response.payment);
      setCheckoutStep('PAYMENT');
    } catch (err: any) {
      setFormError(err?.message || 'Could not place order. Please check your information and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmTransferred = async () => {
    if (!createdOrder) return;
    setConfirmingTransfer(true);
    try {
      const res = await storeService.confirmOrderPayment(createdOrder.id);
      if (res?.order) {
        setCreatedOrder(res.order);
      }
      setCheckoutStep('CONFIRMED');
    } catch {
      setCheckoutStep('CONFIRMED');
    } finally {
      setConfirmingTransfer(false);
    }
  };

  // Helper to compute discount percent
  const getDiscountPercent = (orig?: number | null, curr?: number | null) => {
    if (!orig || !curr || orig <= curr) return null;
    return Math.round(((orig - curr) / orig) * 100);
  };

  return (
    <div className="min-h-screen bg-[#080C14] text-white pb-24 selection:bg-red-600 selection:text-white">
      {/* ===================================================================== */}
      {/* 1. DEDICATED PRODUCT DETAIL VIEW (/shop/:categorySlug/:productSlug)   */}
      {/* ===================================================================== */}
      {productSlug ? (
        currentDetailProduct ? (
          <div className="pt-28 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            {/* Breadcrumb Navigation */}
            <nav className="flex items-center gap-2 text-xs font-semibold text-slate-400 mb-6 overflow-x-auto no-scrollbar">
              <Link to="/" className="hover:text-white transition-colors">
                Home
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
              <Link to="/shop" className="hover:text-white transition-colors">
                Shop
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
              <span className="text-slate-300">
                {getShopCategoryLabel(currentDetailProduct.category)}
              </span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
              <span className="text-red-400 font-bold truncate max-w-xs">{currentDetailProduct.name}</span>
            </nav>

            <div className="mb-6">
              <button
                type="button"
                onClick={() => navigate('/shop')}
                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/[0.05] hover:bg-white/[0.1] text-slate-200 hover:text-white text-xs font-bold border border-white/12 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to All Gear</span>
              </button>
            </div>

            <CommercePauseBanner className="mb-6" />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 dva-glass-panel rounded-3xl bg-white/[0.03] border border-white/10 p-5 sm:p-8 lg:p-10 shadow-[0_24px_64px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.06)]">
            {/* LEFT: MULTI-ANGLE GALLERY & HIGH-RES ZOOM VIEWER (5 cols) */}
            {(() => {
              const safeIdx = Math.min(detailImageIndex, Math.max(0, detailGallery.length - 1));
              const activeItem = detailGallery[safeIdx] || {
                url: FALLBACK_PRODUCT_IMAGE,
                role: 'FRONT' as const,
                label: 'Front',
                subtitle: 'Match Layout',
              };
              const totalImages = detailGallery.length;
              const goPrev = () =>
                setDetailImageIndex((prev) => (prev - 1 + totalImages) % totalImages);
              const goNext = () =>
                setDetailImageIndex((prev) => (prev + 1) % totalImages);

              return (
                <div className="lg:col-span-5 space-y-4">
                  <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-3">
                    <div className="w-full aspect-[4/5] relative overflow-hidden rounded-xl bg-white/[0.04] group">
                      <ShopFadeImage
                        src={activeItem.url}
                        alt={`${currentDetailProduct.name} — ${activeItem.label}`}
                        preset="detail"
                        width={1000}
                        height={1250}
                        fetchPriority="high"
                        loading="eager"
                        shimmerClassName="rounded-xl"
                        className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                      />

                      {/* Discount Badge */}
                      {getDiscountPercent(currentDetailProduct.originalPrice, currentDetailProduct.price) && (
                        <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-red-600/95 text-white text-[11px] font-black uppercase tracking-wider shadow-lg flex items-center gap-1">
                          <BadgePercent className="w-3.5 h-3.5" />
                          <span>-{getDiscountPercent(currentDetailProduct.originalPrice, currentDetailProduct.price)}% OFF</span>
                        </div>
                      )}

                      {/* Coming Soon / Paused Badge */}
                      {currentDetailProduct.isComingSoon ? (
                        <div className="absolute top-3 right-3 px-3 py-1 rounded-full bg-[#130D26]/90 border border-violet-400/55 text-violet-200 text-[11px] font-black uppercase tracking-wider shadow-[0_4px_16px_rgba(139,92,246,0.35)] flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-violet-300" />
                          <span>COMING SOON</span>
                        </div>
                      ) : currentDetailProduct.isPaused ? (
                        <div className="absolute top-3 right-3 px-3 py-1 rounded-full bg-amber-500/95 text-black text-[11px] font-black uppercase tracking-wider shadow-lg flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          <span>Temporarily Out of Stock</span>
                        </div>
                      ) : null}

                      {/* Left / Right Angle Navigation Arrows */}
                      {totalImages > 1 && (
                        <>
                          <button
                            type="button"
                            onClick={goPrev}
                            aria-label="Previous angle"
                            className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#0B0D12]/80 hover:bg-[#0B0D12] border border-white/15 text-white flex items-center justify-center shadow-xl transition-colors cursor-pointer"
                          >
                            <ChevronLeft className="w-5 h-5" />
                          </button>
                          <button
                            type="button"
                            onClick={goNext}
                            aria-label="Next angle"
                            className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#0B0D12]/80 hover:bg-[#0B0D12] border border-white/15 text-white flex items-center justify-center shadow-xl transition-colors cursor-pointer"
                          >
                            <ChevronRight className="w-5 h-5" />
                          </button>
                        </>
                      )}

                      {/* Active Angle Counter Pill */}
                      {totalImages > 1 && (
                        <div className="absolute bottom-3 left-3 px-3 py-1.5 rounded-full bg-[#0B0D12]/85 border border-white/15 text-[11px] font-extrabold text-slate-100 shadow-xl flex items-center gap-1.5">
                          <span className={`w-1.5 h-1.5 rounded-full ${activeItem.role === 'FRONT' ? 'bg-emerald-400' : activeItem.role === 'BACK' ? 'bg-orange-400' : 'bg-sky-400'}`} />
                          <span>{activeItem.label}</span>
                          <span className="text-slate-400 font-mono">
                            {safeIdx + 1}/{totalImages}
                          </span>
                        </div>
                      )}

                      {/* Zoom Trigger Button */}
                      <button
                        type="button"
                        onClick={() => handleOpenZoom(currentDetailProduct, safeIdx)}
                        className="absolute bottom-3 right-3 px-3.5 py-1.5 rounded-full bg-[#0B0D12]/80 hover:bg-[#0B0D12] text-slate-100 text-xs font-bold border border-white/15 flex items-center gap-1.5 transition-colors shadow-xl cursor-pointer"
                        title="Click to Zoom & Inspect High-Resolution Details"
                      >
                        <Maximize2 className="w-3.5 h-3.5 text-orange-400" />
                        <span>Zoom / Inspect</span>
                      </button>
                    </div>
                  </div>

                  {/* Multi-Angle Thumbnail Strip (Zero backdrop-blur for GPU Single-Layer compliance) */}
                  {totalImages <= 2 ? (
                    <div className="grid grid-cols-2 gap-3">
                      {detailGallery.map((item, idx) => (
                        <button
                          key={`${item.url}-${idx}`}
                          type="button"
                          onClick={() => setDetailImageIndex(idx)}
                          className={`p-2 rounded-2xl border flex items-center gap-3 transition-colors cursor-pointer ${
                            safeIdx === idx
                              ? 'bg-orange-500/15 border-orange-500/50 shadow-[0_0_18px_rgba(249,115,22,0.18)]'
                              : 'bg-white/[0.04] border-white/10 hover:bg-white/[0.08] text-slate-400'
                          }`}
                        >
                          <img
                            src={optimizeCloudinaryUrl(item.url, 'thumb')}
                            alt={item.label}
                            width={64}
                            height={80}
                            loading="lazy"
                            decoding="async"
                            className="w-12 h-16 rounded-xl object-cover object-center border border-white/15 shrink-0"
                          />
                          <div className="text-left min-w-0">
                            <span className="block text-xs font-extrabold text-white truncate">{item.label} View</span>
                            <span className="text-[10px] text-slate-400 truncate block">{item.subtitle}</span>
                          </div>
                        </button>
                      ))}
                      {totalImages === 1 && (
                        <div className="p-2 rounded-2xl border border-dashed border-white/10 bg-white/[0.02] flex items-center justify-center text-[11px] text-slate-500">
                          Single View Angle
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
                        <span className="font-bold uppercase tracking-wider">All Angles ({totalImages})</span>
                        <span>Click thumbnail to inspect</span>
                      </div>
                      <div className="flex items-stretch gap-2.5 overflow-x-auto pb-1 no-scrollbar">
                        {detailGallery.map((item, idx) => {
                          const isActive = safeIdx === idx;
                          return (
                            <button
                              key={`${item.url}-${idx}`}
                              type="button"
                              onClick={() => setDetailImageIndex(idx)}
                              aria-label={`View ${item.label}`}
                              aria-pressed={isActive}
                              className={`w-[78px] sm:w-[86px] shrink-0 p-1.5 rounded-2xl border transition-colors cursor-pointer flex flex-col items-center gap-1.5 ${
                                isActive
                                  ? 'bg-orange-500/15 border-orange-500/70 shadow-[0_0_16px_rgba(249,115,22,0.22)]'
                                  : 'bg-white/[0.04] border-white/10 hover:bg-white/[0.08] hover:border-white/25'
                              }`}
                            >
                              <div className="w-full aspect-[4/5] rounded-xl overflow-hidden bg-slate-900 border border-white/10">
                                <img
                                  src={optimizeCloudinaryUrl(item.url, 'thumb')}
                                  alt={`${currentDetailProduct.name} — ${item.label}`}
                                  width={86}
                                  height={108}
                                  loading="lazy"
                                  decoding="async"
                                  className="w-full h-full object-cover object-center"
                                />
                              </div>
                              <span
                                className={`text-[10px] font-extrabold truncate w-full text-center ${
                                  isActive ? 'text-orange-300' : 'text-slate-300'
                                }`}
                              >
                                {item.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* RIGHT: SPECS & BUY NOW CONFIGURATION (7 cols) */}
            <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-red-500/15 text-red-300 border border-red-500/35">
                    {getShopCategoryLabel(currentDetailProduct.category)}
                  </span>
                  {resolveProductGender(currentDetailProduct) && (
                    <span className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider border ${GENDER_BADGE_CLASS[resolveProductGender(currentDetailProduct)!]}`}>
                      {GENDER_LABEL[resolveProductGender(currentDetailProduct)!]}
                    </span>
                  )}
                  <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-white/[0.05] text-slate-300 border border-white/12">
                    SKU: {currentDetailProduct.sku || 'DVA-STORE'}
                  </span>
                  {currentDetailProduct.isComingSoon && (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-violet-500/15 text-violet-200 border border-violet-400/45">
                      <Clock className="w-3 h-3 text-violet-300" />
                      <span>COMING SOON</span>
                    </span>
                  )}
                  {currentDetailProduct.badge && (
                    <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-orange-500/20 text-orange-200 border border-orange-400/40">
                      {currentDetailProduct.badge}
                    </span>
                  )}
                </div>

                <h1 className="font-heading font-black text-2xl sm:text-3xl text-white tracking-tight leading-tight">
                  {currentDetailProduct.name}
                </h1>

                {/* Price Display with Discount Support */}
                <div className="flex items-baseline gap-3 pt-1 flex-wrap">
                  <span className="font-heading font-black text-3xl sm:text-4xl text-emerald-400 whitespace-nowrap">
                    {Number(currentDetailProduct.price || 0).toLocaleString('vi-VN')} đ
                  </span>
                  {currentDetailProduct.originalPrice && currentDetailProduct.originalPrice > currentDetailProduct.price && (
                    <span className="text-lg sm:text-xl text-slate-500 line-through font-mono whitespace-nowrap">
                      {Number(currentDetailProduct.originalPrice).toLocaleString('vi-VN')} đ
                    </span>
                  )}
                  {getDiscountPercent(currentDetailProduct.originalPrice, currentDetailProduct.price) && (
                    <span className="bg-rose-500/20 text-rose-400 border border-rose-500/30 text-xs px-2.5 py-1 rounded-lg font-semibold whitespace-nowrap">
                      -{getDiscountPercent(currentDetailProduct.originalPrice, currentDetailProduct.price)}% OFF
                    </span>
                  )}
                </div>

                <p className="text-sm text-slate-300 leading-relaxed pt-1">
                  {currentDetailProduct.description ||
                    'Official DVA Volleyball Club competitive kit engineered for intense training approaches and tournament performance.'}
                </p>

                {/* Status Notice if Coming Soon or Paused */}
                {currentDetailProduct.isComingSoon ? (
                  <div className="p-4 rounded-2xl bg-violet-500/10 border border-violet-400/35 text-violet-200 text-xs flex items-start gap-3">
                    <Clock className="w-5 h-5 text-violet-300 shrink-0 mt-0.5" />
                    <div>
                      <strong className="block text-sm font-bold text-white mb-0.5">Coming Soon — Preview Only</strong>
                      <span>This product is currently available for preview (Front/Back photos, specs &amp; Size Guide). Ordering will open soon.</span>
                    </div>
                  </div>
                ) : currentDetailProduct.isPaused && (
                  <div className="p-4 rounded-2xl bg-amber-950/40 border border-amber-800/80 text-amber-200 text-xs flex items-start gap-3">
                    <Clock className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <strong className="block text-sm font-bold text-white mb-0.5">
                        Temporarily Out of Stock
                      </strong>
                      <span>
                        This item is currently being restocked or prepared for the next tournament drop. Orders are temporarily paused.
                      </span>
                    </div>
                  </div>
                )}

                {/* Sizing & Quantity Matrix */}
                <div className="space-y-4 pt-4 border-t border-white/10">
                  {productRequiresSizeSelection(currentDetailProduct) && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-black uppercase tracking-wider text-slate-200">
                          Select Size
                        </label>
                        {productHasSizeGuide(currentDetailProduct) && (
                          <button
                            type="button"
                            onClick={() => openSizeGuide(currentDetailProduct)}
                            className="px-3 py-1 rounded-full bg-orange-500/10 hover:bg-orange-500/20 border border-orange-500/30 text-xs font-bold text-orange-300 hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Ruler className="w-3.5 h-3.5" />
                            <span>{currentDetailProduct.customSizeGuide ? 'Size Guide' : resolveProductGender(currentDetailProduct) === 'FEMALE' ? "Women's Size Guide" : "Men's Size Guide"}</span>
                          </button>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {(Array.isArray(currentDetailProduct.sizes) && currentDetailProduct.sizes.length > 0
                          ? currentDetailProduct.sizes
                          : isJerseyCategory(currentDetailProduct.category)
                          ? ['S', 'M', 'L', 'XL', '2XL', '3XL', '4-5XL']
                          : ['M', 'L']
                        ).map((sz) => (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => setDetailSelectedSize(sz)}
                            className={`px-4 py-2.5 rounded-xl text-xs font-black border transition-colors cursor-pointer ${
                              detailSelectedSize === sz
                                ? 'bg-gradient-to-r from-[#B91C1C] via-red-600 to-orange-500 border-orange-400/60 text-white shadow-[0_0_20px_rgba(249,115,22,0.35)]'
                                : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/12 text-slate-200 hover:text-white'
                            }`}
                          >
                            {sz}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {!currentDetailProduct.isComingSoon && (<>
                  {/* Quantity Selector with Clear Multi-item Note */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-white/[0.04] border border-white/12">
                    <div>
                      <span className="block text-xs font-bold text-white">Select Quantity</span>
                      <span className="text-[11px] text-slate-400">Total updates automatically</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex items-center bg-white/[0.05] border border-white/12 rounded-xl p-1">
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          onClick={() => setDetailQuantity((q) => Math.max(1, q - 1))}
                          className="w-9 h-9 rounded-lg bg-white/[0.08] hover:bg-white/15 text-white font-bold flex items-center justify-center cursor-pointer transition-colors"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-10 text-center font-black text-sm text-white">
                          {detailQuantity}
                        </span>
                        <button
                          type="button"
                          aria-label="Increase quantity"
                          onClick={() => setDetailQuantity((q) => Math.min(50, q + 1))}
                          className="w-9 h-9 rounded-lg bg-white/[0.08] hover:bg-white/15 text-white font-bold flex items-center justify-center cursor-pointer transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] uppercase font-bold text-slate-400 block">Subtotal</span>
                        <span className="text-base font-black text-emerald-400 font-mono whitespace-nowrap">
                          {(currentDetailProduct.price * Math.max(1, detailQuantity)).toLocaleString('vi-VN')} đ
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Notice for orders with quantity > 1 */}
                  {detailQuantity > 1 && productRequiresSizeSelection(currentDetailProduct) && (
                    <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/30 text-[11px] text-sky-200 flex items-start gap-2">
                      <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                      <span>
                        Ordering {detailQuantity} units will apply size <strong>{detailSelectedSize}</strong> and the same player print name to all items in this batch. If you need different sizes or names, please place separate orders.
                      </span>
                    </div>
                  )}

                  {/* Jersey Customization: Player Name & Jersey Number (0-99) */}
                  {currentDetailProduct.allowCustomPrint !== false && isJerseyCategory(currentDetailProduct.category) && (
                    <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/12 space-y-3">
                      <div className="flex items-center gap-2 text-xs font-black uppercase text-orange-400">
                        <Shirt className="w-4 h-4" />
                        <span>Custom Jersey Back Printing</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                        <div className="sm:col-span-8">
                          <label className="block text-[11px] font-bold text-slate-300 mb-1">PLAYER NAME — Optional</label>
                          <input
                            type="text"
                            maxLength={24}
                            value={detailPlayerName}
                            onChange={(e) => setDetailPlayerName(e.target.value.toUpperCase())}
                            placeholder="e.g. HOANG DUY, NATHAN..."
                            className="dva-glass-input w-full px-4 py-2.5 text-xs font-mono uppercase tracking-wider"
                          />
                        </div>
                        <div className="sm:col-span-4">
                          <label className="block text-[11px] font-bold text-slate-300 mb-1">JERSEY NUMBER (0–99)</label>
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={2}
                            value={detailPlayerNumber}
                            onChange={(e) => /^\d{0,2}$/.test(e.target.value) && setDetailPlayerNumber(e.target.value)}
                            placeholder="e.g. 11"
                            className="dva-glass-input w-full px-4 py-2.5 text-xs font-mono tabular-nums tracking-wider"
                          />
                        </div>
                      </div>
                      <span className="text-[10px] text-slate-500 block">Leave blank if ordering a plain jersey without name or number printing.</span>
                    </div>
                  )}

                  {/* Fulfillment Selection */}
                  <div className="space-y-2 pt-2">
                    <span className="block text-xs font-black uppercase text-slate-300">
                      Receiving / Fulfillment Option
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setDetailDelivery('COURT_PICKUP')}
                        className={`p-3 rounded-2xl border text-left transition-colors cursor-pointer flex items-start gap-2.5 ${
                          detailDelivery === 'COURT_PICKUP'
                            ? 'bg-emerald-500/15 border-emerald-400/50 text-white'
                            : 'bg-white/[0.04] border-white/12 text-slate-400 hover:bg-white/[0.08]'
                        }`}
                      >
                        <MapPin className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <div>
                          <span className="block text-xs font-bold text-white">Court Pick-up (Free)</span>
                          <span className="block text-[10px] text-slate-400">
                            155 Truong Chinh - Thanh Xuan - Hanoi
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDetailDelivery('HOME_DELIVERY')}
                        className={`p-3 rounded-2xl border text-left transition-colors cursor-pointer flex items-start gap-2.5 ${
                          detailDelivery === 'HOME_DELIVERY'
                            ? 'bg-orange-500/15 border-orange-400/50 text-white'
                            : 'bg-white/[0.04] border-white/12 text-slate-400 hover:bg-white/[0.08]'
                        }`}
                      >
                        <Truck className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
                        <div>
                          <span className="block text-xs font-bold text-white">Home Delivery</span>
                          <span className="block text-[10px] text-slate-400">COD shipping fee paid to courier</span>
                        </div>
                      </button>
                    </div>

                    {detailDelivery === 'HOME_DELIVERY' && (
                      <div className="p-3 rounded-2xl bg-orange-500/10 border border-orange-500/30 text-[11px] text-orange-200 space-y-1">
                        <span>Notice: Shipping fee is paid directly by the recipient upon receiving the parcel (Ship COD).</span>
                      </div>
                    )}
                  </div>
                  </>)}
                </div>
              </div>

              {/* ACTION: BUY NOW BUTTON (Hidden when Commerce Pause is active) */}
              <div className="pt-6 border-t border-white/10 flex items-center gap-4">
                {commercePaused ? (
                  <CommercePauseBanner compact className="w-full" />
                ) : (
                  <button
                    type="button"
                    disabled={Boolean(currentDetailProduct.isComingSoon || currentDetailProduct.isPaused)}
                    onClick={() => {
                      const canPrint = currentDetailProduct.allowCustomPrint !== false && isJerseyCategory(currentDetailProduct.category);
                      handleOpenBuyNow(currentDetailProduct, {
                        size: detailSelectedSize,
                        quantity: detailQuantity,
                        playerName: canPrint ? detailPlayerName : '',
                        playerNumber: canPrint ? detailPlayerNumber : '',
                        delivery: detailDelivery,
                        address: detailShippingAddress,
                      });
                    }}
                    className={`flex-1 py-4 px-5 sm:px-6 rounded-full font-heading font-black text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${
                      currentDetailProduct.isComingSoon
                        ? 'bg-violet-500/12 text-violet-200 border border-violet-400/35 cursor-not-allowed'
                        : currentDetailProduct.isPaused
                          ? 'bg-white/[0.05] text-slate-500 cursor-not-allowed border border-white/10'
                          : 'cursor-pointer bg-gradient-to-r from-[#B91C1C] via-red-600 to-orange-500 hover:brightness-110 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_12px_28px_rgba(249,115,22,0.35)] active:scale-[0.99]'
                    }`}
                  >
                    {currentDetailProduct.isComingSoon ? <Clock className="w-4 h-4 text-violet-300 shrink-0" /> : <ShoppingBag className="w-4 h-4 shrink-0" />}
                    <span className={currentDetailProduct.isComingSoon ? 'text-center leading-snug' : 'whitespace-nowrap'}>
                      {currentDetailProduct.isComingSoon
                        ? 'COMING SOON — NOT YET AVAILABLE FOR ORDER'
                        : currentDetailProduct.isPaused
                          ? 'Temporarily Out of Stock'
                          : `Buy Now · ${(currentDetailProduct.price * Math.max(1, detailQuantity)).toLocaleString('vi-VN')} đ`}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="pt-32 pb-24 max-w-xl mx-auto px-4 text-center space-y-4 animate-in fade-in">
          <div className="w-16 h-16 rounded-2xl bg-white/[0.05] border border-white/12 text-slate-400 flex items-center justify-center mx-auto shadow-xl">
            <ShoppingBag className="w-8 h-8 text-orange-400" />
          </div>
          <h2 className="text-2xl font-black text-white font-heading tracking-tight">Product Unavailable</h2>
          <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto leading-relaxed">
            This gear item is currently hidden, paused, or no longer available in the official DVA Store catalog.
          </p>
          <div className="pt-3">
            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-500 hover:to-orange-500 text-white font-heading font-black text-xs uppercase tracking-wider shadow-lg transition-all cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Return to Shop</span>
            </button>
          </div>
        </div>
      )) : (
        /* ===================================================================== */
        /* 2. CATALOG DISCOVERY & GRID VIEW (/shop)                              */
        /* ===================================================================== */
        <>
          {/* HERO BANNER */}
          <section className="relative overflow-hidden border-b border-white/[0.06] bg-transparent pt-10 pb-14">
            <div className="hidden md:block absolute inset-0 pointer-events-none opacity-25">
              <div className="absolute -top-24 left-1/4 w-96 h-96 bg-red-600/20 rounded-full blur-3xl" />
              <div className="absolute top-12 right-1/4 w-80 h-80 bg-orange-500/15 rounded-full blur-3xl" />
            </div>

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
                <div className="max-w-3xl space-y-4">
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-red-950/70 border border-red-800/70 text-red-400 text-xs font-extrabold tracking-widest uppercase">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Official DVA Club Gear & Pro Apparel</span>
                  </div>
                  <h1 className="font-heading font-black text-4xl sm:text-5xl lg:text-6xl tracking-tight text-white leading-[1.08]">
                    DVA PRO <span className="text-transparent bg-clip-text bg-gradient-to-r from-red-500 to-orange-400">ATHLETIC STORE</span>
                  </h1>
                  <p className="text-slate-300 text-sm sm:text-base max-w-2xl leading-relaxed">
                    Official competition jerseys and protective gear. Click on any item for dedicated details & high-res zoom, or use Quick View to inspect front/back designs and check out instantly.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => openSizeGuide()}
                    className="px-4 py-2.5 rounded-xl bg-[#161F30] hover:bg-slate-800 border border-slate-700 text-slate-200 hover:text-white text-xs font-bold flex items-center gap-2 transition-all cursor-pointer shadow-lg"
                  >
                    <Ruler className="w-4 h-4 text-orange-400" />
                    <span>Size Guide</span>
                  </button>
                  <div className="px-4 py-2.5 rounded-xl bg-emerald-950/50 border border-emerald-800/60 text-emerald-300 text-xs font-bold flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-emerald-400" />
                    <span>Court Pick-up @ 155 Truong Chinh</span>
                  </div>
                </div>
              </div>

              {/* COMMERCE PAUSE / MAINTENANCE BANNER */}
              <CommercePauseBanner className="mt-6" />

              {/* CATEGORY PILLS & SEARCH BAR */}
              <div className="mt-10 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 dva-glass-panel p-3 rounded-3xl">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 no-scrollbar">
                  <button
                    type="button"
                    onClick={() => setActiveCategory('ALL')}
                    className={`px-4 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer ${
                      activeCategory === 'ALL'
                        ? 'bg-gradient-to-r from-red-600 to-orange-600 text-white shadow-lg shadow-red-900/30'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                    }`}
                  >
                    All Gear ({products.filter((p) => p.isActive !== false).length})
                  </button>
                  {SHOP_CATEGORIES.map((cat) => {
                    const count = products.filter((p) => p.isActive !== false && p.category === cat.id).length;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setActiveCategory(cat.id)}
                        className={`px-4 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                          activeCategory === cat.id
                            ? 'bg-gradient-to-r from-red-600 to-orange-600 text-white shadow-lg shadow-red-900/30'
                            : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                        }`}
                      >
                        <span>{cat.label}</span>
                        <span className="text-[10px] opacity-75">({count})</span>
                      </button>
                    );
                  })}
                </div>

                <div className="relative min-w-[240px]">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search jersey, knee pads, socks..."
                    className="w-full pl-9 pr-4 py-2 bg-[#080C14] border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-red-500"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* PRODUCT CATALOG GRID */}
          <section className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-8 sm:pt-10">
            {loading ? (
              <ShopProductGridSkeleton />
            ) : loadError && products.length === 0 ? (
              <ConnectionRetryCard
                message={loadError}
                retrying={loading}
                onRetry={() => void fetchCatalog(true, true)}
              />
            ) : products.length === 0 ? (
              <div className="dva-glass-panel rounded-3xl p-10 sm:p-12 text-center space-y-4 max-w-xl mx-auto my-12 shadow-2xl animate-in fade-in">
                <div className="w-16 h-16 rounded-2xl bg-red-500/15 border border-red-500/35 text-orange-400 flex items-center justify-center mx-auto shadow-inner">
                  <ShoppingBag className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-black text-white font-heading tracking-tight">DVA Official Gear Restocking Soon</h3>
                <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto leading-relaxed">
                  Our official apparel and equipment collection is currently updating. Stay tuned for new releases or check back shortly!
                </p>
                <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                  <Link
                    to="/services/court-booking"
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#B91C1C] via-red-600 to-orange-500 hover:brightness-110 text-white font-heading font-black text-xs uppercase tracking-wider shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_8px_22px_rgba(249,115,22,0.3)] transition-all"
                  >
                    Reserve Practice Court
                  </Link>
                  <Link
                    to="/services/training-scrimmage"
                    className="dva-glass-pill inline-flex items-center justify-center gap-2 px-5 py-2.5 hover:bg-white/10 text-slate-200 hover:text-white text-xs font-bold transition-all"
                  >
                    Explore Training Courses
                  </Link>
                </div>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="dva-glass-panel rounded-3xl p-12 text-center space-y-3">
                <ShoppingBag className="w-10 h-10 text-slate-500 mx-auto" />
                <h3 className="text-lg font-bold text-white">No matching products found</h3>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Try selecting another category or clearing your search query.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setActiveCategory('ALL');
                    setSearchQuery('');
                  }}
                  className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-xs font-bold rounded-xl cursor-pointer"
                >
                  Show All Products
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4.5">
                {filteredProducts.map((product, index) => (
                  <Reveal key={product.id} delay={(index % 4) * 70} className="h-full">
                    <ShopProductCard
                      product={product}
                      index={index}
                      discountPct={getDiscountPercent(product.originalPrice, product.price)}
                      commercePaused={commercePaused}
                      onNavigate={navigate}
                      onQuickView={handleOpenQuickView}
                      onBuyNow={handleOpenBuyNow}
                    />
                  </Reveal>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {/* ===================================================================== */}
      {/* 3. QUICK VIEW MODAL                                                   */}
      {/* ===================================================================== */}
      {quickViewProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 animate-in fade-in"
          onClick={() => setQuickViewProduct(null)}
        >
          <div
            className="w-full max-w-3xl dva-glass-modal !bg-[#0B0D12]/90 overflow-hidden text-white flex flex-col max-h-[90dvh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 sm:px-6 py-4 bg-white/[0.03] border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-red-500/15 text-red-300 border border-red-500/35">
                  Quick View · {getShopCategoryLabel(quickViewProduct.category)}
                </span>
                {resolveProductGender(quickViewProduct) && (
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${GENDER_BADGE_CLASS[resolveProductGender(quickViewProduct)!]}`}>
                    {GENDER_LABEL[resolveProductGender(quickViewProduct)!]}
                  </span>
                )}
                {quickViewProduct.isComingSoon && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-violet-500/15 text-violet-200 border border-violet-400/45">
                    <Clock className="w-3 h-3 text-violet-300" />
                    <span>COMING SOON</span>
                  </span>
                )}
                <span className="text-xs text-slate-400 font-sans tabular-nums">SKU: {quickViewProduct.sku || 'DVA'}</span>
              </div>
              <button
                type="button"
                onClick={() => setQuickViewProduct(null)}
                aria-label="Close quick view"
                className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/15 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto no-scrollbar space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Multi-Angle Gallery */}
                {(() => {
                  const safeQvIdx = Math.min(quickViewImageIndex, Math.max(0, quickViewGallery.length - 1));
                  const activeQvItem = quickViewGallery[safeQvIdx] || {
                    url: FALLBACK_PRODUCT_IMAGE,
                    role: 'FRONT' as const,
                    label: 'Front',
                    subtitle: 'Main Angle',
                  };
                  const totalQv = quickViewGallery.length;
                  return (
                    <div className="space-y-3">
                      <div className="w-full aspect-[4/5] relative overflow-hidden rounded-2xl bg-white/[0.03] border border-white/10 shadow-inner">
                        <ShopFadeImage
                          src={activeQvItem.url}
                          alt={`${quickViewProduct.name} — ${activeQvItem.label}`}
                          preset="detail"
                          width={1000}
                          height={1250}
                          fetchPriority="high"
                          loading="eager"
                          className="w-full h-full object-cover object-center"
                        />

                        {quickViewProduct.isComingSoon && (
                          <div className="absolute top-3 left-3 px-3 py-1 rounded-full bg-[#130D26]/90 border border-violet-400/55 text-violet-200 text-[11px] font-black uppercase tracking-wider shadow-[0_4px_16px_rgba(139,92,246,0.35)] flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-violet-300" />
                            <span>COMING SOON</span>
                          </div>
                        )}

                        {totalQv > 1 && (
                          <>
                            <button
                              type="button"
                              onClick={() => setQuickViewImageIndex((prev) => (prev - 1 + totalQv) % totalQv)}
                              aria-label="Previous angle"
                              className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#0B0D12]/80 hover:bg-[#0B0D12] border border-white/15 text-white flex items-center justify-center shadow-lg transition-colors cursor-pointer"
                            >
                              <ChevronLeft className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setQuickViewImageIndex((prev) => (prev + 1) % totalQv)}
                              aria-label="Next angle"
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#0B0D12]/80 hover:bg-[#0B0D12] border border-white/15 text-white flex items-center justify-center shadow-lg transition-colors cursor-pointer"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </button>
                            <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-full bg-[#0B0D12]/85 border border-white/15 text-[11px] font-extrabold text-slate-100 flex items-center gap-1.5 shadow-lg">
                              <span>{activeQvItem.label}</span>
                              <span className="text-slate-400 font-mono">{safeQvIdx + 1}/{totalQv}</span>
                            </div>
                          </>
                        )}

                        {/* Zoom Button */}
                        <button
                          type="button"
                          onClick={() => handleOpenZoom(quickViewProduct, safeQvIdx)}
                          className="absolute bottom-3 right-3 px-3.5 py-1.5 rounded-full bg-[#0B0D12]/80 hover:bg-[#0B0D12] text-white text-xs font-bold border border-white/15 flex items-center gap-1.5 shadow-xl cursor-pointer transition-colors"
                        >
                          <ZoomIn className="w-3.5 h-3.5 text-orange-400" />
                          <span>Zoom</span>
                        </button>
                      </div>

                      {totalQv > 1 && (
                        <div className="flex items-stretch gap-2 overflow-x-auto pb-1 no-scrollbar">
                          {quickViewGallery.map((item, idx) => {
                            const isActive = safeQvIdx === idx;
                            return (
                              <button
                                key={`${item.url}-${idx}`}
                                type="button"
                                onClick={() => setQuickViewImageIndex(idx)}
                                className={`w-16 shrink-0 p-1 rounded-xl border transition-colors cursor-pointer flex flex-col items-center gap-1 ${
                                  isActive
                                    ? 'border-orange-500/70 bg-orange-500/15'
                                    : 'bg-white/[0.04] border-white/10 hover:bg-white/[0.08]'
                                }`}
                              >
                                <div className="w-full aspect-[4/5] rounded-lg overflow-hidden bg-slate-900">
                                  <img
                                    src={optimizeCloudinaryUrl(item.url, 'thumb')}
                                    alt={item.label}
                                    width={64}
                                    height={80}
                                    loading="lazy"
                                    decoding="async"
                                    className="w-full h-full object-cover object-center"
                                  />
                                </div>
                                <span className={`text-[9px] font-extrabold truncate w-full text-center ${isActive ? 'text-orange-300' : 'text-slate-300'}`}>
                                  {item.label}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Details */}
                <div className="space-y-4">
                  <div>
                    <h3 className="font-heading font-black text-xl text-white">{quickViewProduct.name}</h3>
                    <div className="flex items-baseline gap-2.5 mt-2 flex-wrap">
                      <span className="font-heading font-black text-2xl text-emerald-400 font-sans tabular-nums whitespace-nowrap">
                        {Number(quickViewProduct.price || 0).toLocaleString('vi-VN')} đ
                      </span>
                      {quickViewProduct.originalPrice && quickViewProduct.originalPrice > quickViewProduct.price && (
                        <span className="text-sm text-slate-500 line-through font-sans tabular-nums whitespace-nowrap">
                          {Number(quickViewProduct.originalPrice).toLocaleString('vi-VN')} đ
                        </span>
                      )}
                      {getDiscountPercent(quickViewProduct.originalPrice, quickViewProduct.price) && (
                        <span className="bg-rose-500/20 text-rose-300 border border-rose-500/35 px-2.5 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap">
                          -{getDiscountPercent(quickViewProduct.originalPrice, quickViewProduct.price)}% OFF
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">
                    {quickViewProduct.description || 'Official DVA Volleyball Club athletic gear.'}
                  </p>

                  {isBallProduct(quickViewProduct) ? (
                    <div className="space-y-1">
                      <span className="text-xs font-bold uppercase text-slate-300 block">Specification</span>
                      <span className="inline-block px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-xs font-bold text-emerald-300">
                        Official Size 5 · 18-Panel Double-Dimple Microfiber Match Ball
                      </span>
                    </div>
                  ) : productRequiresSizeSelection(quickViewProduct) ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase text-slate-300">Available Sizes</span>
                        {productHasSizeGuide(quickViewProduct) && (
                          <button
                            type="button"
                            onClick={() => openSizeGuide(quickViewProduct)}
                            className="text-[11px] font-bold text-orange-400 hover:text-orange-300 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Ruler className="w-3.5 h-3.5" />
                            <span>{quickViewProduct.customSizeGuide ? 'Size Guide' : resolveProductGender(quickViewProduct) === 'FEMALE' ? "Women's Size Guide" : "Men's Size Guide"}</span>
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {(Array.isArray(quickViewProduct.sizes) && quickViewProduct.sizes.length > 0
                          ? quickViewProduct.sizes
                          : ['S', 'M', 'L', 'XL', '2XL']
                        ).map((sz) => (
                          <span key={sz} className="px-3 py-1 rounded-xl bg-white/[0.05] border border-white/10 text-xs font-bold text-slate-200">
                            {sz}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {quickViewProduct.isComingSoon ? (
                    <div className="p-3 rounded-2xl bg-violet-500/10 border border-violet-400/35 text-violet-200 text-xs flex items-center gap-2">
                      <Clock className="w-4 h-4 text-violet-300 shrink-0" />
                      <span>Coming Soon — Preview Only (Not yet available for order)</span>
                    </div>
                  ) : quickViewProduct.isPaused && (
                    <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/35 text-amber-200 text-xs flex items-center gap-2">
                      <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>Temporarily Out of Stock / Coming Back Soon</span>
                    </div>
                  )}

                  <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    {commercePaused ? (
                      <a
                        href="https://zalo.me/0768299329"
                        target="_blank"
                        rel="noreferrer"
                        className="flex-1 py-3 px-4 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300 font-bold text-xs flex items-center justify-center gap-2"
                      >
                        <span>Đang bảo trì · Liên hệ Zalo 0768 299 329</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        disabled={Boolean(quickViewProduct.isComingSoon || quickViewProduct.isPaused)}
                        onClick={() => {
                          const prod = quickViewProduct;
                          setQuickViewProduct(null);
                          handleOpenBuyNow(prod);
                        }}
                        className={`flex-1 py-3 px-4 sm:px-5 rounded-full font-heading font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${
                          quickViewProduct.isComingSoon
                            ? 'bg-violet-500/12 text-violet-200 border border-violet-400/35 cursor-not-allowed'
                            : quickViewProduct.isPaused
                              ? 'bg-white/[0.05] text-slate-500 cursor-not-allowed border border-white/10'
                              : 'cursor-pointer active:scale-[0.98] bg-gradient-to-r from-[#B91C1C] via-red-600 to-orange-500 hover:brightness-110 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_10px_24px_rgba(249,115,22,0.3)]'
                        }`}
                      >
                        {quickViewProduct.isComingSoon ? <Clock className="w-4 h-4 text-violet-300 shrink-0" /> : <ShoppingBag className="w-4 h-4 shrink-0" />}
                        <span className={quickViewProduct.isComingSoon ? 'text-center leading-tight' : ''}>
                          {quickViewProduct.isComingSoon
                            ? 'COMING SOON — NOT YET AVAILABLE FOR ORDER'
                            : quickViewProduct.isPaused
                              ? 'Out of Stock'
                              : 'Buy Now Directly'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        const path = getProductUrlPath(quickViewProduct);
                        setQuickViewProduct(null);
                        navigate(path);
                      }}
                      className="px-4 py-3 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-slate-200 hover:text-white text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <span>Full Specs</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 4. HIGH-RES IMAGE ZOOM / LIGHTBOX MODAL                               */}
      {/* ===================================================================== */}
      {zoomLightbox.isOpen && (() => {
        const totalZoom = zoomLightbox.images.length;
        const safeZoomIdx = Math.min(zoomLightbox.activeIndex, Math.max(0, totalZoom - 1));
        const activeZoomItem = zoomLightbox.images[safeZoomIdx] || {
          url: FALLBACK_PRODUCT_IMAGE,
          role: 'FRONT' as const,
          label: 'Front',
          subtitle: 'Main Angle',
        };
        return (
        <div
          onClick={() => setZoomLightbox((prev) => ({ ...prev, isOpen: false }))}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-[#07090E]/92 backdrop-blur-2xl animate-in fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[92vw] sm:max-w-3xl max-h-[88dvh] rounded-3xl bg-[#0B0D12]/95 border border-white/15 shadow-[0_24px_64px_rgba(0,0,0,0.85)] overflow-hidden flex flex-col"
          >
            {/* Zoom Header */}
            <div className="px-4 sm:px-6 py-3.5 bg-white/[0.03] border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0 flex-1 pr-3">
                <h4 className="font-heading font-black text-sm text-white truncate">
                  {zoomLightbox.title}
                </h4>
                <p className="text-[11px] text-slate-400 truncate">
                  Inspecting {activeZoomItem.label}{totalZoom > 1 ? ` · ${safeZoomIdx + 1} / ${totalZoom}` : ''}
                </p>
              </div>

              <button
                type="button"
                aria-label="Close zoom view"
                onClick={() => setZoomLightbox((prev) => ({ ...prev, isOpen: false }))}
                className="shrink-0 w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-slate-100 flex items-center justify-center cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Zoom Image Canvas */}
            <div className="h-[58dvh] sm:h-[65dvh] overflow-auto no-scrollbar p-4 flex items-center justify-center bg-black/40 relative">
              <div
                style={{
                  transform: `scale(${zoomLightbox.zoomLevel})`,
                  transition: 'transform 0.2s ease-out',
                }}
                className="origin-center max-w-full relative"
              >
                <ShopFadeImage
                  src={activeZoomItem.url}
                  alt={`${zoomLightbox.title} — ${activeZoomItem.label}`}
                  preset="zoom"
                  fetchPriority="high"
                  loading="eager"
                  shimmerClassName="rounded-xl"
                  className="max-h-[52dvh] sm:max-h-[60dvh] max-w-full w-auto rounded-xl shadow-2xl object-contain select-none"
                />
              </div>
            </div>

            {/* Zoom Controls Footer */}
            <div className="px-4 sm:px-6 py-2.5 bg-white/[0.03] border-t border-white/10 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5">
                {totalZoom > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label="Previous angle"
                      onClick={() =>
                        setZoomLightbox((prev) => ({
                          ...prev,
                          activeIndex: (prev.activeIndex - 1 + totalZoom) % totalZoom,
                        }))
                      }
                      className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/15 border border-white/12 text-slate-200 flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="px-2.5 py-1 rounded-full bg-white/[0.05] border border-white/10 text-xs font-bold text-slate-200">
                      {activeZoomItem.label} ({safeZoomIdx + 1}/{totalZoom})
                    </span>
                    <button
                      type="button"
                      aria-label="Next angle"
                      onClick={() =>
                        setZoomLightbox((prev) => ({
                          ...prev,
                          activeIndex: (prev.activeIndex + 1) % totalZoom,
                        }))
                      }
                      className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/15 border border-white/12 text-slate-200 flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Zoom out"
                  onClick={() => setZoomLightbox((prev) => ({ ...prev, zoomLevel: Math.max(1, prev.zoomLevel - 0.5) }))}
                  className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/15 border border-white/10 text-white flex items-center justify-center cursor-pointer transition-colors"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="text-xs font-mono font-bold text-slate-300 w-11 text-center">
                  {Math.round(zoomLightbox.zoomLevel * 100)}%
                </span>
                <button
                  type="button"
                  aria-label="Zoom in"
                  onClick={() => setZoomLightbox((prev) => ({ ...prev, zoomLevel: Math.min(3, prev.zoomLevel + 0.5) }))}
                  className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/15 border border-white/10 text-white flex items-center justify-center cursor-pointer transition-colors"
                  title="Zoom In"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Reset zoom"
                  onClick={() => setZoomLightbox((prev) => ({ ...prev, zoomLevel: 1 }))}
                  className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/15 border border-white/10 text-white flex items-center justify-center cursor-pointer transition-colors"
                  title="Reset Zoom"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
        );
      })()}

      {/* ===================================================================== */}
      {/* 5. SIZE GUIDE MODAL (STRICTLY STARTING FROM S - NO XS)               */}
      {/* ===================================================================== */}
      {isSizeGuideOpen && (() => {
        const customGuide = sizeGuideProduct?.customSizeGuide?.rows?.length ? sizeGuideProduct.customSizeGuide : null;
        const col1Title = customGuide?.col1Label || 'Weight';
        const col2Title = customGuide?.col2Label || 'Height';
        const rows = customGuide ? customGuide.rows : sizeGuideGender === 'FEMALE' ? sizeGuide.female : sizeGuide.male;
        return (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 animate-in fade-in"
          onClick={() => setIsSizeGuideOpen(false)}
        >
          <div
            className="w-full max-w-2xl dva-glass-modal !bg-[#0B0D12]/90 overflow-hidden text-white flex flex-col max-h-[90dvh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 sm:px-6 py-4 bg-white/[0.03] border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <Ruler className="w-5 h-5 text-orange-400 shrink-0" />
                <div className="min-w-0">
                  <h3 className="font-heading font-black text-base text-white truncate">
                    {customGuide && sizeGuideProduct
                      ? `${sizeGuideProduct.name} — Size Guide`
                      : sizeGuideGender === 'FEMALE'
                        ? "Women's Size Guide"
                        : "Men's Size Guide"}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {customGuide ? `${col1Title} & ${col2Title} fit reference` : 'Weight & height fit reference'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close size guide"
                onClick={() => setIsSizeGuideOpen(false)}
                className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/15 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto no-scrollbar space-y-5">
              {!customGuide && (
                <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white/[0.05] border border-white/12">
                  {(['MALE', 'FEMALE'] as ProductGenderCategory[]).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setSizeGuideGender(g)}
                      className={`px-4 py-1.5 rounded-full text-xs font-black transition-colors cursor-pointer ${
                        sizeGuideGender === g
                          ? g === 'MALE'
                            ? 'bg-sky-500/20 text-sky-200 border border-sky-400/50'
                            : 'bg-pink-500/20 text-pink-200 border border-pink-400/50'
                          : 'text-slate-400 hover:text-white border border-transparent'
                      }`}
                    >
                      {GENDER_LABEL[g]}
                    </button>
                  ))}
                </div>
              )}

              <div className="rounded-2xl border border-white/10 overflow-hidden bg-white/[0.02]">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead className="bg-white/[0.04] text-slate-200 uppercase font-black tracking-wider text-[11px] border-b border-white/10">
                    <tr>
                      <th className="py-3 px-4">Size</th>
                      <th className="py-3 px-4">{col1Title}</th>
                      <th className="py-3 px-4">{col2Title}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.07]">
                    {rows.map((row, idx) => (
                      <tr key={`${row.size}-${idx}`} className="hover:bg-white/[0.04] transition-colors">
                        <td className="py-2.5 px-4 font-black text-orange-400">{row.size}</td>
                        <td className="py-2.5 px-4 font-sans tabular-nums">{row.weight}</td>
                        <td className="py-2.5 px-4 font-sans tabular-nums">{row.height}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {!customGuide && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-2xl bg-white/[0.035] border border-white/10">
                    <span className="font-bold text-white block mb-1">Knee Pads Sizing</span>
                    <p className="text-slate-400 text-[11px]">
                      <strong>S/M:</strong> Athletes 45–68 kg (Knee circumference 32–37 cm)
                      <br />
                      <strong>L/XL:</strong> Athletes 68–95 kg (Knee circumference 37–44 cm)
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-white/[0.035] border border-white/10">
                    <span className="font-bold text-white block mb-1">Compression Crew Socks</span>
                    <p className="text-slate-400 text-[11px]">
                      <strong>Size M:</strong> EU 36–40 (Women & Youth)
                      <br />
                      <strong>Size L:</strong> EU 41–45 (Men & Senior)
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
        );
      })()}

      {/* ===================================================================== */}
      {/* 6. GUEST BUY-NOW & VIETQR CHECKOUT MODAL                              */}
      {/* ===================================================================== */}
      {selectedProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 animate-in fade-in"
          onClick={handleCloseBuyNow}
        >
          <div
            className="w-full max-w-2xl dva-glass-modal !bg-[#0B0D12]/90 overflow-hidden text-white flex flex-col max-h-[90dvh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-5 sm:px-6 py-4 bg-white/[0.03] border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-red-600/25 to-orange-500/20 border border-orange-500/35 flex items-center justify-center text-orange-400 shrink-0">
                  <ShoppingBag className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-heading font-black text-sm sm:text-base text-white">
                      {checkoutStep === 'FORM'
                        ? 'Express Guest Checkout'
                        : checkoutStep === 'PAYMENT'
                        ? 'Dynamic VietQR Payment'
                        : 'Order Confirmed'}
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">
                      No Login Required
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 truncate max-w-md">{selectedProduct.name}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCloseBuyNow}
                aria-label="Close checkout"
                className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/15 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-6 overflow-y-auto no-scrollbar space-y-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
              <CheckoutStepper
                step1Label="Chọn sản phẩm / cấu hình"
                step1SubtitleEn="Select item & specs"
                currentStep={checkoutStep === 'FORM' ? 2 : 3}
                completed={checkoutStep === 'CONFIRMED'}
              />
              {checkoutStep === 'FORM' && (
                <form onSubmit={handleCreateOrderSubmit} className="space-y-6">
                  {/* Product Summary Strip */}
                  <div className="flex items-center gap-3.5 sm:gap-4 p-4 rounded-2xl bg-white/[0.035] border border-white/10">
                    <img
                      src={optimizeCloudinaryUrl(
                        selectedProduct.frontImage || selectedProduct.imageUrl || FALLBACK_PRODUCT_IMAGE,
                        'thumb'
                      )}
                      alt={selectedProduct.name}
                      width={64}
                      height={64}
                      decoding="async"
                      className="w-16 h-16 rounded-xl object-cover border border-white/15 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <span className="text-[10px] font-black uppercase tracking-wider text-orange-400">
                        {getShopCategoryLabel(selectedProduct.category)} · Code{' '}
                        {getShopCategoryCode(selectedProduct.category)}
                      </span>
                      <h4 className="font-bold text-sm text-white truncate">{selectedProduct.name}</h4>
                      <p className="text-xs text-emerald-400 font-black font-sans tabular-nums mt-0.5 whitespace-nowrap">
                        {Number(selectedProduct.price).toLocaleString('vi-VN')} đ × {quantity}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="block text-[10px] text-slate-400 uppercase font-bold">Total</span>
                      <span className="font-heading font-black text-base sm:text-lg text-emerald-400 font-sans tabular-nums whitespace-nowrap">
                        {totalAmount.toLocaleString('vi-VN')} đ
                      </span>
                    </div>
                  </div>

                  {formError && (
                    <div className="p-3.5 rounded-2xl bg-red-500/15 border border-red-500/40 text-red-200 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                      <span>{formError}</span>
                    </div>
                  )}

                  {/* 1. SIZE & QUANTITY */}
                  <div className="space-y-3">
                    {productRequiresSizeSelection(selectedProduct) ? (
                      <>
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-extrabold uppercase tracking-wider text-slate-200">
                            1. Select {isJersey ? 'Jersey Size' : 'Size / Variant'} & Quantity
                          </label>
                          {productHasSizeGuide(selectedProduct) && (
                            <button
                              type="button"
                              onClick={() => openSizeGuide(selectedProduct)}
                              className="rounded-full bg-orange-500/10 border border-orange-500/30 hover:bg-orange-500/20 px-3 py-1 text-xs font-medium text-orange-200 hover:text-white flex items-center gap-1 cursor-pointer transition-all"
                            >
                              <Ruler className="w-3.5 h-3.5" />
                              <span>{selectedProduct.customSizeGuide ? 'Size Guide' : resolveProductGender(selectedProduct) === 'FEMALE' ? "Women's Size Guide" : "Men's Size Guide"}</span>
                            </button>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {(Array.isArray(selectedProduct.sizes) && selectedProduct.sizes.length > 0
                            ? selectedProduct.sizes
                            : isJersey
                            ? ['S', 'M', 'L', 'XL', '2XL']
                            : ['M', 'L']
                          ).map((sz) => (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => setSelectedSize(sz)}
                              className={`px-4 py-2 rounded-xl text-xs font-extrabold border transition-all cursor-pointer active:scale-[0.98] ${
                                selectedSize === sz
                                  ? 'border-orange-500/60 bg-orange-500/15 text-white shadow-[0_0_18px_rgba(249,115,22,0.2)]'
                                  : 'bg-white/[0.04] border-white/10 text-slate-300 hover:bg-white/[0.08] hover:border-white/20 hover:text-white'
                              }`}
                            >
                              {sz}
                            </button>
                          ))}

                          {/* Quantity Selector */}
                          <div className="ml-auto flex items-center gap-2 bg-white/[0.04] border border-white/10 rounded-xl px-2.5 py-1">
                            <span className="text-[11px] text-slate-400 font-bold">Qty:</span>
                            <button
                              type="button"
                              aria-label="Decrease quantity"
                              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                              className="w-9 h-9 rounded-lg bg-white/[0.08] hover:bg-white/15 text-white font-bold text-xs cursor-pointer flex items-center justify-center transition-colors"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-7 text-center text-xs font-black font-sans tabular-nums text-white">{quantity}</span>
                            <button
                              type="button"
                              aria-label="Increase quantity"
                              onClick={() => setQuantity((q) => Math.min(50, q + 1))}
                              className="w-9 h-9 rounded-lg bg-white/[0.08] hover:bg-white/15 text-white font-bold text-xs cursor-pointer flex items-center justify-center transition-colors"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Notice for orders with quantity > 1 */}
                        {quantity > 1 && (
                          <p className="text-[11px] text-sky-200 bg-sky-500/10 border border-sky-500/30 p-2.5 rounded-xl">
                            Note: Quantity is <strong>{quantity}</strong>. All items will share size <strong>{selectedSize}</strong> and player print name. To purchase different sizes or names, please place separate orders.
                          </p>
                        )}
                      </>
                    ) : (
                      <div className="flex items-center justify-between p-3.5 rounded-2xl bg-white/[0.035] border border-white/10">
                        <div>
                          <label className="text-xs font-extrabold uppercase tracking-wider text-slate-200 block">
                            1. Select Order Quantity
                          </label>
                          <span className="text-[11px] text-slate-400">
                            {isBallProduct(selectedProduct) ? 'Official Size 5 Tournament Game Ball' : 'Standard Equipment Size'}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 bg-white/[0.05] border border-white/10 rounded-xl px-3 py-1.5">
                          <span className="text-xs text-slate-400 font-bold">Qty:</span>
                          <button
                            type="button"
                            aria-label="Decrease quantity"
                            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                            className="w-9 h-9 rounded-lg bg-white/[0.08] hover:bg-white/15 text-white font-bold text-sm cursor-pointer flex items-center justify-center"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-8 text-center text-sm font-black font-sans tabular-nums text-white">{quantity}</span>
                          <button
                            type="button"
                            aria-label="Increase quantity"
                            onClick={() => setQuantity((q) => Math.min(50, q + 1))}
                            className="w-9 h-9 rounded-lg bg-white/[0.08] hover:bg-white/15 text-white font-bold text-sm cursor-pointer flex items-center justify-center"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 2. DYNAMIC JERSEY CUSTOMIZATION: ONLY "PLAYER NAME" */}
                  {isJersey && (
                    <div className="p-4 rounded-2xl bg-white/[0.035] border border-white/10 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Shirt className="w-4 h-4 text-orange-400" />
                          <span className="text-xs font-extrabold uppercase tracking-wider text-white">
                            2. Fit Check & Custom Jersey Printing
                          </span>
                        </div>
                        <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={enableCustomPrint}
                            onChange={(e) => setEnableCustomPrint(e.target.checked)}
                            className="rounded border-slate-600 text-orange-500 focus:ring-orange-500"
                          />
                          <span>Add Name / Number Print</span>
                        </label>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-400 mb-1">
                            Athlete Height (cm) — Optional Fit Check
                          </label>
                          <input
                            type="number"
                            min={120}
                            max={230}
                            placeholder="e.g. 178"
                            value={heightCm}
                            onChange={(e) => setHeightCm(e.target.value)}
                            className="dva-glass-input w-full px-3.5 py-2.5 text-[16px] sm:text-xs font-sans tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-400 mb-1">
                            Athlete Weight (kg) — Optional Fit Check
                          </label>
                          <input
                            type="number"
                            min={30}
                            max={160}
                            placeholder="e.g. 72"
                            value={weightKg}
                            onChange={(e) => setWeightKg(e.target.value)}
                            className="dva-glass-input w-full px-3.5 py-2.5 text-[16px] sm:text-xs font-sans tabular-nums"
                          />
                        </div>
                      </div>

                      {enableCustomPrint && (
                        <div className="space-y-1.5">
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                            <div className="sm:col-span-8">
                              <label className="block text-[11px] font-bold text-orange-300 mb-1">PLAYER NAME (Optional)</label>
                              <input
                                type="text"
                                maxLength={24}
                                placeholder="e.g. HOANG DUY, NATHAN..."
                                value={customName}
                                onChange={(e) => setCustomName(e.target.value.toUpperCase())}
                                className="dva-glass-input w-full px-3.5 py-2.5 !border-orange-500/40 text-[16px] sm:text-xs font-sans uppercase tracking-wider"
                              />
                            </div>
                            <div className="sm:col-span-4">
                              <label className="block text-[11px] font-bold text-sky-300 mb-1">JERSEY NUMBER (0–99)</label>
                              <input
                                type="text"
                                inputMode="numeric"
                                maxLength={2}
                                placeholder="e.g. 11"
                                value={customNumber}
                                onChange={(e) => /^\d{0,2}$/.test(e.target.value) && setCustomNumber(e.target.value)}
                                className="dva-glass-input w-full px-3.5 py-2.5 !border-sky-500/40 text-[16px] sm:text-xs font-mono tabular-nums tracking-wider"
                              />
                            </div>
                          </div>
                          <span className="text-[10px] text-slate-500 block">Leave blank if you want a plain jersey without name or number.</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* 3. CUSTOMER CONTACT DETAILS */}
                  <div className="space-y-3">
                    <label className="text-xs font-extrabold uppercase tracking-wider text-slate-200 block">
                      {isJersey ? '3.' : '2.'} Athlete / Customer Contact Details
                    </label>

                    {/* IMPORTANT CONTACT NOTICE */}
                    <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 leading-relaxed flex items-start gap-2.5">
                      <span className="text-amber-400 text-sm shrink-0 mt-0.5">⚠️</span>
                      <div>
                        <strong className="block text-amber-300 font-bold mb-0.5">
                          IMPORTANT CONTACT NOTICE:
                        </strong>
                        <span>
                          Please ensure your <strong>Phone Number (Zalo)</strong> and <strong>Email Address</strong> are 100% accurate. DVA Club will dispatch order receipts, verify bank transfers, and send courier tracking codes to these contacts.
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-400 mb-1">
                          Full Name *
                        </label>
                        <div className="relative">
                          <UserIcon className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            required
                            placeholder="Nguyen Van A"
                            value={customerName}
                            onChange={(e) => setCustomerName(e.target.value)}
                            className="dva-glass-input w-full pl-9 pr-3.5 py-2.5 text-[16px] sm:text-xs"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-400 mb-1">
                          Phone / Zalo Number *
                        </label>
                        <div className="relative">
                          <Phone className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="tel"
                            required
                            placeholder="0912345678"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            className="dva-glass-input w-full pl-9 pr-3.5 py-2.5 text-[16px] sm:text-xs font-sans tabular-nums"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-400 mb-1">
                          Email Address (for Invoice & Status Updates) *
                        </label>
                        <div className="relative">
                          <Mail className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="email"
                            required
                            placeholder="athlete@gmail.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="dva-glass-input w-full pl-9 pr-3.5 py-2.5 text-[16px] sm:text-xs"
                          />
                        </div>
                      </div>
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <label className="text-[11px] font-bold text-slate-400">Zalo / IG / FB (Optional)</label>
                          <label className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-sky-300 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={usePhoneAsZalo}
                              onChange={(e) => setUsePhoneAsZalo(e.target.checked)}
                              className="rounded border-slate-600 text-sky-500 focus:ring-sky-500"
                            />
                            <span>Use phone above as Zalo</span>
                          </label>
                        </div>
                        <div className="relative">
                          <Instagram className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            disabled={usePhoneAsZalo}
                            placeholder={usePhoneAsZalo ? 'Synced with phone number above' : '@your.ig or Facebook link'}
                            value={usePhoneAsZalo ? (phone.trim() ? `Zalo: ${phone.trim()}` : '') : socialLink}
                            onChange={(e) => setSocialLink(e.target.value)}
                            className="dva-glass-input w-full pl-9 pr-3.5 py-2.5 text-[16px] sm:text-xs disabled:opacity-70"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 4. RECEIVING / DELIVERY METHOD */}
                  <div className="space-y-3">
                    <label className="text-xs font-extrabold uppercase tracking-wider text-slate-200 block">
                      {isJersey ? '4.' : '3.'} Receiving / Delivery Method
                    </label>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setDeliveryMethod('COURT_PICKUP')}
                        className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                          deliveryMethod === 'COURT_PICKUP'
                            ? 'bg-emerald-500/15 border-emerald-500/60 text-white shadow-[0_0_20px_rgba(16,185,129,0.18)]'
                            : 'bg-white/[0.035] border-white/10 text-slate-400 hover:bg-white/[0.06] hover:border-white/20'
                        }`}
                      >
                        <MapPin
                          className={`w-5 h-5 shrink-0 mt-0.5 ${
                            deliveryMethod === 'COURT_PICKUP' ? 'text-emerald-400' : 'text-slate-500'
                          }`}
                        />
                        <div>
                          <span className="block text-xs font-extrabold text-white">
                            Free Pickup @ DVA Court (BTL Thong Tin Arena)
                          </span>
                          <span className="block text-[11px] text-slate-400 mt-0.5">
                            Collect directly during club hours (0 đ pickup fee).
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeliveryMethod('HOME_DELIVERY')}
                        className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                          deliveryMethod === 'HOME_DELIVERY'
                            ? 'bg-orange-500/15 border-orange-500/60 text-white shadow-[0_0_20px_rgba(249,115,22,0.18)]'
                            : 'bg-white/[0.035] border-white/10 text-slate-400 hover:bg-white/[0.06] hover:border-white/20'
                        }`}
                      >
                        <Truck
                          className={`w-5 h-5 shrink-0 mt-0.5 ${
                            deliveryMethod === 'HOME_DELIVERY' ? 'text-orange-400' : 'text-slate-500'
                          }`}
                        />
                        <div>
                          <span className="block text-xs font-extrabold text-white">
                            Home Delivery (Courier COD)
                          </span>
                          <span className="block text-[11px] text-slate-400 mt-0.5">
                            Delivered to your address. COD fee paid upon receipt.
                          </span>
                        </div>
                      </button>
                    </div>

                    {deliveryMethod === 'COURT_PICKUP' ? (
                      <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-[11px] text-emerald-200 flex items-start gap-2.5">
                        <MapPin className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <div>
                          <strong className="block text-white font-bold">Fixed Pickup Location:</strong>
                          <span>{DEFAULT_COURT_PICKUP_ADDRESS}</span>
                        </div>
                      </div>
                    ) : (
                      <div className="p-4 rounded-2xl bg-orange-500/[0.07] border border-orange-500/30 space-y-3.5 animate-in fade-in">
                        <div className="flex items-start gap-2 text-[11px] text-orange-200 font-semibold">
                          <Info className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
                          <span>
                            Courier shipping fee (COD) is paid directly by recipient to delivery driver upon arrival.
                          </span>
                        </div>

                        {/* Cascading Address Selectors: 1. Province/City -> 2. District -> 3. Ward */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-bold text-white mb-1">
                              1. Province / City *
                            </label>
                            <select
                              value={selectedProvince}
                              onChange={(e) => handleProvinceChange(e.target.value)}
                              className="dva-glass-input w-full px-3 py-2.5 text-[16px] sm:text-xs"
                            >
                              {provinces.length === 0 ? (
                                <option value={selectedProvince} className="bg-[#0B0D12] text-white">
                                  {selectedProvince}
                                </option>
                              ) : (
                                provinces.map((prov) => (
                                  <option key={prov.name} value={prov.name} className="bg-[#0B0D12] text-white">
                                    {prov.name}
                                  </option>
                                ))
                              )}
                            </select>
                          </div>

                          <div>
                            <label className="block text-[11px] font-bold text-white mb-1">
                              2. District / County *
                            </label>
                            <select
                              value={selectedDistrict}
                              onChange={(e) => handleDistrictChange(e.target.value)}
                              className="dva-glass-input w-full px-3 py-2.5 text-[16px] sm:text-xs"
                            >
                              {availableDistricts.length === 0 ? (
                                <option value={selectedDistrict} className="bg-[#0B0D12] text-white">
                                  {selectedDistrict}
                                </option>
                              ) : (
                                availableDistricts.map((dist) => (
                                  <option key={dist.name} value={dist.name} className="bg-[#0B0D12] text-white">
                                    {dist.name}
                                  </option>
                                ))
                              )}
                            </select>
                          </div>

                          <div>
                            <label className="block text-[11px] font-bold text-white mb-1">
                              3. Ward / Commune *
                            </label>
                            <select
                              value={selectedWard}
                              onChange={(e) => setSelectedWard(e.target.value)}
                              className="dva-glass-input w-full px-3 py-2.5 text-[16px] sm:text-xs"
                            >
                              {availableWards.length === 0 ? (
                                <option value={selectedWard} className="bg-[#0B0D12] text-white">
                                  {selectedWard}
                                </option>
                              ) : (
                                availableWards.map((w) => (
                                  <option key={w} value={w} className="bg-[#0B0D12] text-white">
                                    {w}
                                  </option>
                                ))
                              )}
                              <option value="Other (Specify in street address)" className="bg-[#0B0D12] text-slate-400">
                                Other (Specify in street address)
                              </option>
                            </select>
                          </div>
                        </div>

                        {/* 4. Specific street / house number */}
                        <div>
                          <label className="block text-[11px] font-bold text-white mb-1">
                            4. Specific Street Address, House / Apt Number *
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. No. 15, Alley 29, 155 Truong Chinh Street..."
                            value={specificAddress}
                            onChange={(e) => setSpecificAddress(e.target.value)}
                            className="dva-glass-input w-full px-3.5 py-2.5 text-[16px] sm:text-xs"
                          />
                        </div>

                        {/* Complete address preview */}
                        {shippingAddress && (
                          <div className="p-2.5 rounded-xl bg-white/[0.04] border border-orange-500/25 text-[11px] text-slate-300">
                            <span className="text-slate-400">Shipping Label Destination: </span>
                            <strong className="text-orange-300 font-medium">{shippingAddress}</strong>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Notes */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 mb-1">
                      Order Notes (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Print font preference, evening court pickup time..."
                      value={orderNotes}
                      onChange={(e) => setOrderNotes(e.target.value)}
                      className="dva-glass-input w-full px-3.5 py-2.5 text-[16px] sm:text-xs"
                    />
                  </div>

                  {/* SUBMIT BUTTON (Hidden when Commerce Pause is active) */}
                  <div className="pt-2 space-y-3">
                    {commercePaused ? (
                      <CommercePauseBanner compact />
                    ) : (
                      <>
                        <TermsConsentCheckbox
                          checked={termsAgreed}
                          onChange={(v) => { setTermsAgreed(v); if (v) setTermsError(false); }}
                          error={termsError}
                        />
                        <button
                          type="submit"
                          disabled={submitting || !termsAgreed}
                          className="w-full py-3.5 rounded-full bg-gradient-to-r from-[#B91C1C] via-red-600 to-orange-500 hover:brightness-110 text-white font-heading font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_10px_28px_rgba(249,115,22,0.35)] active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {submitting ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              <span>Generating VietQR Payment...</span>
                            </>
                          ) : (
                            <>
                              <span>Proceed to VietQR Payment</span>
                              <ArrowRight className="w-4 h-4" />
                            </>
                          )}
                        </button>
                        <CheckoutReconcileNote />
                      </>
                    )}
                  </div>
                </form>
              )}

              {/* PAYMENT STEP */}
              {checkoutStep === 'PAYMENT' && paymentInfo && createdOrder && (
                <div className="space-y-6 text-center animate-in fade-in">
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-950/70 border border-emerald-800/80 text-emerald-300 text-xs font-black uppercase">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Order #{createdOrder.orderCode} Created</span>
                  </div>

                  <div className="bg-white/[0.04] border border-white/12 rounded-3xl p-6 max-w-md mx-auto space-y-4">
                    <div className="flex justify-center">
                      <div className="p-3 bg-white rounded-2xl shadow-2xl">
                        <img
                          src={paymentInfo.qrUrl}
                          alt="VietQR MB Bank"
                          width={224}
                          height={224}
                          decoding="async"
                          className="w-56 h-56 object-contain"
                        />
                      </div>
                    </div>

                    <div className="space-y-2 text-left text-xs bg-white/[0.04] p-4 rounded-2xl border border-white/10">
                      <div className="flex justify-between items-center py-1 border-b border-white/10">
                        <span className="text-slate-400">Beneficiary Bank:</span>
                        <span className="font-bold text-white">{paymentInfo.bankName}</span>
                      </div>
                      <div className="flex justify-between items-center py-1 border-b border-white/10">
                        <span className="text-slate-400">Account Number:</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-sky-400">{paymentInfo.accountNo}</span>
                          <button
                            type="button"
                            aria-label="Copy account number"
                            onClick={() => handleCopyText(paymentInfo.accountNo, 'ACC')}
                            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg bg-white/[0.08] hover:bg-white/15 text-slate-300 cursor-pointer"
                          >
                            {copiedField === 'ACC' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>
                      <div className="flex justify-between items-center py-1 border-b border-white/10">
                        <span className="text-slate-400">Account Holder:</span>
                        <span className="font-bold text-white">{paymentInfo.accountName}</span>
                      </div>
                      <div className="flex justify-between items-center py-1 border-b border-white/10">
                        <span className="text-slate-400">Total Amount (VND):</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-black text-emerald-400 text-sm whitespace-nowrap">
                            {paymentInfo.amount.toLocaleString('vi-VN')} đ
                          </span>
                          <button
                            type="button"
                            aria-label="Copy transfer amount"
                            onClick={() => handleCopyText(String(paymentInfo.amount), 'AMT')}
                            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg bg-white/[0.08] hover:bg-white/15 text-slate-300 cursor-pointer"
                          >
                            {copiedField === 'AMT' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-slate-400">Transfer Memo:</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-black text-amber-400">
                            {paymentInfo.transferContent}
                          </span>
                          <button
                            type="button"
                            aria-label="Copy transfer memo"
                            onClick={() => handleCopyText(paymentInfo.transferContent, 'MEMO')}
                            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg bg-white/[0.08] hover:bg-white/15 text-slate-300 cursor-pointer"
                          >
                            {copiedField === 'MEMO' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Confirmation Action Button */}
                  <div className="max-w-md mx-auto space-y-2">
                    <button
                      type="button"
                      disabled={confirmingTransfer}
                      onClick={handleConfirmTransferred}
                      className="w-full py-4 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-heading font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-xl shadow-emerald-950/50 cursor-pointer disabled:opacity-50"
                    >
                      {confirmingTransfer ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Notifying Club Staff...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>I Have Transferred / Confirm Order</span>
                        </>
                      )}
                    </button>
                    <p className="text-[11px] text-slate-400">
                      Clicking this records your transfer timestamp and dispatches confirmation email & Google Sheets sync.
                    </p>
                    <CheckoutReconcileNote />
                  </div>
                </div>
              )}

              {/* CONFIRMED STEP */}
              {checkoutStep === 'CONFIRMED' && createdOrder && (
                <div className="text-center py-8 space-y-4 animate-in fade-in">
                  <div className="w-16 h-16 rounded-full bg-emerald-600/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <h3 className="font-heading font-black text-2xl text-white">Order Confirmed!</h3>
                  <p className="text-xs text-slate-300 max-w-md mx-auto leading-relaxed">
                    Thank you, <strong>{createdOrder.customerName}</strong>! Your order{' '}
                    <span className="font-mono text-amber-400 font-bold">{createdOrder.orderCode}</span> has been received. Our team will verify the payment and email you tracking or court pickup notices.
                  </p>
                  <div className="pt-4 flex flex-wrap justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setShowOrderReceipt(true)}
                      className="px-5 py-2.5 rounded-full bg-white/[0.1] hover:bg-white/20 border border-white/15 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <Receipt className="w-3.5 h-3.5 text-amber-300" />
                      <span>Xem biên nhận</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCloseBuyNow}
                      className="px-6 py-2.5 rounded-full bg-white/[0.06] hover:bg-white/15 border border-white/12 text-white text-xs font-bold cursor-pointer transition-colors"
                    >
                      Continue Browsing
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      <ReceiptModal
        receipt={showOrderReceipt && createdOrder ? mapOrderToReceipt(createdOrder) : null}
        onClose={() => setShowOrderReceipt(false)}
      />
    </div>
  );
};

export default ShopPage;
