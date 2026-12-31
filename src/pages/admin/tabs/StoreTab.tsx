import React, { useEffect, useMemo, useState } from 'react';
import {
  ShoppingBag,
  Shirt,
  Shield,
  Footprints,
  Plus,
  Package,
  Receipt,
  Wallet,
  Layers,
  Search,
  Edit3,
  Trash2,
  Upload,
  Send,
  CheckCircle2,
  Truck,
  MapPin,
  X,
  XCircle,
  Loader2,
  Sparkles,
  AlertTriangle,
  Ruler,
  RotateCcw,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Images,
} from 'lucide-react';
import { ReceiptModal, mapOrderToReceipt } from '../../../components/common/ReceiptModal';
import {
  OrderStatus,
  StoreCategoryId,
  StoreOrder,
  StoreOrderItem,
  StoreProduct,
  StoreSubView,
  SHOP_CATEGORIES,
  getShopCategoryCode,
  getShopCategoryLabel,
  isJerseyCategory,
  slugifyProductName,
} from '../../../types';
import { storeService } from '../../../services/api';
import { DEFAULT_SHOP_SIZE_GUIDE, getAccessorySizeGuidePreset, normalizeProductCustomSizeGuide, resolveProductGender, type ProductCustomSizeGuide, type ProductGenderCategory, type ShopSizeGuideConfig, type SizeGuideRow } from '../../../shared/sizeGuide';
import { optimizeCloudinaryUrl, uploadToCloudinary } from '../../../utils/cloudinary';
import { Pagination } from '../../../components/common/Pagination';
import { useAdminDashboard } from '../context/AdminDashboardContext';
import { useAdminMetrics } from '../hooks/useAdminMetrics';

const PRODUCTS_PAGE_SIZE = 8;
const ORDERS_PAGE_SIZE = 10;
const MAX_PRODUCT_IMAGES = 12;

const SUB_TABS: { id: StoreSubView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'ORDERS', label: 'Orders Management & VietQR', icon: Receipt },
  { id: 'PRODUCTS', label: 'Products & Inventory', icon: Package },
  { id: 'CATEGORIES', label: 'Categories & Merch', icon: Layers },
  { id: 'SIZE_GUIDE', label: 'Bảng Size (Nam / Nữ)', icon: Ruler },
];

const CATEGORY_OPTIONS: { id: 'ALL' | StoreCategoryId; label: string }[] = [
  { id: 'ALL', label: 'All Categories' },
  { id: 'SLEEVELESS', label: 'Sleeveless Jersey' },
  { id: 'SHORT_SLEEVE', label: 'Short Sleeve Jersey' },
  { id: 'WOMEN', label: "Women's Jersey" },
  { id: 'KNEE_PADS', label: 'Knee Pads' },
  { id: 'SOCKS', label: 'Athletic Socks' },
  { id: 'VOLLEYBALLS', label: 'Volleyballs & Gear' },
];

const CATEGORIES_OVERVIEW: {
  id: StoreCategoryId;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  body: string;
}[] = [
  {
    id: 'SLEEVELESS',
    icon: Shirt,
    title: 'Sleeveless Jerseys (SLV)',
    body: 'Pro sleeveless match kits with custom name & number printing.',
  },
  {
    id: 'SHORT_SLEEVE',
    icon: Shirt,
    title: 'Short Sleeve Jerseys (SS)',
    body: 'Official home/away tournament kits with custom printing.',
  },
  {
    id: 'WOMEN',
    icon: Sparkles,
    title: "Women's Competition Jerseys (WMN)",
    body: "Tailored four-way stretch kits for DVA Women's Division.",
  },
  {
    id: 'KNEE_PADS',
    icon: Shield,
    title: 'Volleyball Knee Pads (KP)',
    body: 'EVA impact-shield knee protection for Taraflex court dives.',
  },
  {
    id: 'SOCKS',
    icon: Footprints,
    title: 'Athletic Crew Socks (SCK)',
    body: 'Grip-lock compression crew socks for explosive footwork.',
  },
  {
    id: 'VOLLEYBALLS',
    icon: ShoppingBag,
    title: 'Match Volleyballs & Official Gear (BAL)',
    body: 'FIVB official tournament volleyballs (Mikasa V200W) & professional arena gear.',
  },
];

const ORDER_STATUS_FILTERS: { id: 'ALL' | OrderStatus; label: string }[] = [
  { id: 'ALL', label: 'All Orders' },
  { id: 'PENDING', label: 'Pending' },
  { id: 'PAID', label: 'Paid' },
  { id: 'SHIPPED', label: 'Shipped' },
  { id: 'COMPLETED', label: 'Completed' },
  { id: 'CANCELLED', label: 'Cancelled' },
];

interface ProductFormState {
  id?: string;
  name: string;
  sku: string;
  slug: string;
  category: StoreCategoryId;
  genderCategory: ProductGenderCategory | '';
  originalPrice: number | string;
  price: number;
  stock: number;
  sortOrder: number | string;
  images: string[];
  description: string;
  sizesInput: string;
  customSizeGuide: ProductCustomSizeGuide | null;
  badge: string;
  allowCustomPrint: boolean;
  isPaused: boolean;
  isComingSoon: boolean;
  isActive: boolean;
}

const createInitialProductForm = (product?: StoreProduct | null): ProductFormState => {
  if (product) {
    const initialImages = Array.from(
      new Set(
        [
          product.frontImage || product.imageUrl || '',
          product.backImage || '',
          ...(Array.isArray(product.galleryImages) ? product.galleryImages : []),
        ]
          .map((u) => (typeof u === 'string' ? u.trim() : ''))
          .filter(Boolean)
      )
    );
    return {
      id: product.id,
      name: product.name,
      sku: product.sku || '',
      slug: product.slug || '',
      category: product.category || 'SHORT_SLEEVE',
      genderCategory: isJerseyCategory(product.category) ? (product.genderCategory ?? (product.category === 'WOMEN' ? 'FEMALE' : 'MALE')) : '',
      originalPrice: product.originalPrice ?? '',
      price: Number(product.price) || 350000,
      stock: Number(product.stock ?? 50),
      sortOrder: product.sortOrder ?? 0,
      images: initialImages.length > 0 ? initialImages : ['/courts/btl.webp'],
      description: product.description || '',
      sizesInput:
        Array.isArray(product.sizes) && product.sizes.length > 0
          ? product.sizes.join(', ')
          : isJerseyCategory(product.category)
          ? 'S, M, L, XL, 2XL, 3XL, 4-5XL'
          : product.category === 'VOLLEYBALLS'
          ? 'Size 5'
          : 'S/M, L/XL',
      customSizeGuide: normalizeProductCustomSizeGuide(product.customSizeGuide),
      badge: product.badge || '',
      allowCustomPrint: isJerseyCategory(product.category) && (product.allowCustomPrint !== undefined ? Boolean(product.allowCustomPrint) : true),
      isPaused: Boolean(product.isPaused),
      isComingSoon: Boolean(product.isComingSoon),
      isActive: product.isActive !== false,
    };
  }
  return {
    name: '',
    sku: '',
    slug: '',
    category: 'SHORT_SLEEVE',
    genderCategory: 'MALE',
    originalPrice: 420000,
    price: 350000,
    stock: 50,
    sortOrder: 0,
    images: [],
    description: '',
    sizesInput: 'S, M, L, XL, 2XL, 3XL, 4-5XL',
    customSizeGuide: null,
    badge: 'NEW RELEASE',
    allowCustomPrint: true,
    isPaused: false,
    isComingSoon: false,
    isActive: true,
  };
};

/**
 * DVA Store module — Phase 2 full implementation:
 * - Orders Management with status filters (`PENDING`, `PAID`, `SHIPPED`, `COMPLETED`, `CANCELLED`),
 *   idempotent Google Sheets (`DonHang_Shop`) sync, and Stage 2 "Send Shipping Update" Resend email trigger.
 * - Product Catalog CRUD with Cloudinary dual-image upload (`frontImage` & `backImage`) and `isActive` toggle.
 */
export const StoreTab: React.FC = () => {
  const {
    storeSubView,
    setStoreSubView,
    notify,
    data: { storeProducts, storeOrders },
    setData: { setStoreProducts, setStoreOrders },
  } = useAdminDashboard();
  const metrics = useAdminMetrics();

  const [categoryFilter, setCategoryFilter] = useState<'ALL' | StoreCategoryId>('ALL');
  const [productQuery, setProductQuery] = useState('');
  const [productsPage, setProductsPage] = useState(1);
  const [reordering, setReordering] = useState(false);

  const [orderStatusFilter, setOrderStatusFilter] = useState<'ALL' | OrderStatus>('ALL');
  const [orderQuery, setOrderQuery] = useState('');
  const [ordersPage, setOrdersPage] = useState(1);

  // Product Modal State
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [productForm, setProductForm] = useState<ProductFormState>(() => createInitialProductForm(null));
  const [savingProduct, setSavingProduct] = useState(false);
  const [uploadingImages, setUploadingImages] = useState<{ current: number; total: number } | null>(null);
  const [imageUrlDraft, setImageUrlDraft] = useState('');

  // Order Shipping Email & Dedicated Dispatch Modal State
  const [dispatchModalOrder, setDispatchModalOrder] = useState<StoreOrder | null>(null);
  const [dispatchTrackingCode, setDispatchTrackingCode] = useState('');
  const [dispatchCarrier, setDispatchCarrier] = useState('Viettel Post');
  const [dispatchShippingNotes, setDispatchShippingNotes] = useState('');
  const [isSendingDispatch, setIsSendingDispatch] = useState(false);
  const [sendingShippingOrderId, setSendingShippingOrderId] = useState<string | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  // Order Safe Delete Modal State
  const [deleteModalOrder, setDeleteModalOrder] = useState<StoreOrder | null>(null);
  const [receiptOrder, setReceiptOrder] = useState<StoreOrder | null>(null);
  const [isDeletingOrder, setIsDeletingOrder] = useState(false);

  const [sizeGuide, setSizeGuide] = useState<ShopSizeGuideConfig>(DEFAULT_SHOP_SIZE_GUIDE);
  const [sizeGuideTab, setSizeGuideTab] = useState<'male' | 'female'>('male');
  const [savingSizeGuide, setSavingSizeGuide] = useState(false);
  const [sizeGuideLoaded, setSizeGuideLoaded] = useState(false);

  useEffect(() => {
    if ((storeSubView === 'SIZE_GUIDE' || isProductModalOpen) && !sizeGuideLoaded) {
      storeService.getSizeGuide().then((cfg) => { setSizeGuide(cfg); setSizeGuideLoaded(true); });
    }
  }, [storeSubView, isProductModalOpen, sizeGuideLoaded]);

  const patchCustomGuide = (fn: (g: ProductCustomSizeGuide) => ProductCustomSizeGuide) =>
    setProductForm((prev) => (prev.customSizeGuide ? { ...prev, customSizeGuide: fn(prev.customSizeGuide) } : prev));

  const buildCustomGuideRows = (form: ProductFormState, existing?: SizeGuideRow[]): SizeGuideRow[] => {
    const tpl = isJerseyCategory(form.category)
      ? sizeGuide[resolveProductGender(form) === 'FEMALE' ? 'female' : 'male']
      : getAccessorySizeGuidePreset(form.category).rows;
    const lookup = new Map<string, SizeGuideRow>();
    tpl.forEach((r) => lookup.set(r.size.trim().toUpperCase(), r));
    existing?.forEach((r) => { if (r.size.trim()) lookup.set(r.size.trim().toUpperCase(), r); });
    const parsed = form.sizesInput.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 15);
    return parsed.length === 0
      ? (tpl.length > 0 ? tpl.map((r) => ({ ...r })) : [{ size: 'Standard', weight: '', height: '' }])
      : parsed.map((sz) => { const m = lookup.get(sz.toUpperCase()); return m ? { ...m, size: sz } : { size: sz, weight: '', height: '' }; });
  };

  const updateSizeRow = (idx: number, field: keyof SizeGuideRow, val: string) =>
    setSizeGuide((prev) => ({ ...prev, [sizeGuideTab]: prev[sizeGuideTab].map((r, i) => (i === idx ? { ...r, [field]: val } : r)) }));

  const handleSaveSizeGuide = async () => {
    setSavingSizeGuide(true);
    try { setSizeGuide(await storeService.updateSizeGuide(sizeGuide)); notify('Đã lưu cấu hình Bảng Size Nam & Nữ.'); }
    catch (err: any) { notify(err?.message || 'Không thể lưu bảng size.'); }
    finally { setSavingSizeGuide(false); }
  };

  const sortedProducts = useMemo(
    () => [...storeProducts].sort((a, b) => (Number(b.sortOrder) || 0) - (Number(a.sortOrder) || 0) || (b.createdAt || '').localeCompare(a.createdAt || '')),
    [storeProducts]
  );
  const canReorderProducts = categoryFilter === 'ALL' && !productQuery.trim();

  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    return sortedProducts.filter((product) => {
      if (categoryFilter !== 'ALL' && product.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        product.name.toLowerCase().includes(q) ||
        (product.sku || '').toLowerCase().includes(q) ||
        getShopCategoryLabel(product.category).toLowerCase().includes(q)
      );
    });
  }, [sortedProducts, categoryFilter, productQuery]);

  const filteredOrders = useMemo(() => {
    const q = orderQuery.trim().toLowerCase();
    return storeOrders.filter((order) => {
      const effectiveStatus = (order.status || order.paymentStatus || 'PENDING') as OrderStatus;
      if (orderStatusFilter !== 'ALL' && effectiveStatus !== orderStatusFilter) return false;
      if (!q) return true;
      return (
        order.orderCode.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        (order.phone || order.customerPhone || '').toLowerCase().includes(q) ||
        (order.email || order.customerEmail || '').toLowerCase().includes(q) ||
        (order.transferContent || '').toLowerCase().includes(q)
      );
    });
  }, [storeOrders, orderStatusFilter, orderQuery]);

  const safeProductsPage = Math.min(
    Math.max(1, productsPage),
    Math.max(1, Math.ceil(filteredProducts.length / PRODUCTS_PAGE_SIZE))
  );
  const paginatedProducts = filteredProducts.slice(
    (safeProductsPage - 1) * PRODUCTS_PAGE_SIZE,
    safeProductsPage * PRODUCTS_PAGE_SIZE
  );

  const safeOrdersPage = Math.min(
    Math.max(1, ordersPage),
    Math.max(1, Math.ceil(filteredOrders.length / ORDERS_PAGE_SIZE))
  );
  const paginatedOrders = filteredOrders.slice(
    (safeOrdersPage - 1) * ORDERS_PAGE_SIZE,
    safeOrdersPage * ORDERS_PAGE_SIZE
  );

  const handleOpenCreateProduct = () => {
    const maxOrder = storeProducts.reduce((max, p) => Math.max(max, Number(p.sortOrder) || 0), 0);
    setProductForm({ ...createInitialProductForm(null), sortOrder: maxOrder + 1 });
    setImageUrlDraft('');
    setIsProductModalOpen(true);
  };

  const handleMoveProduct = async (globalIdx: number, delta: -1 | 1) => {
    const targetIdx = globalIdx + delta;
    if (!canReorderProducts || reordering || targetIdx < 0 || targetIdx >= sortedProducts.length) return;
    const prevList = sortedProducts;
    const swapped = [...prevList];
    [swapped[globalIdx], swapped[targetIdx]] = [swapped[targetIdx], swapped[globalIdx]];
    const normalized = swapped.map((item, idx) => ({ ...item, sortOrder: swapped.length - idx }));
    const changed = normalized.filter((item, idx) => item.sortOrder !== (Number(swapped[idx].sortOrder) || 0)).map(({ id, sortOrder }) => ({ id, sortOrder: sortOrder! }));
    setStoreProducts(normalized);
    if (changed.length === 0) return;
    setReordering(true);
    try { await storeService.reorderProducts(changed); }
    catch (err: any) { setStoreProducts(prevList); notify(err?.message || 'Không thể cập nhật thứ tự sản phẩm.'); }
    finally { setReordering(false); }
  };

  const handleOpenEditProduct = (product: StoreProduct) => {
    setProductForm(createInitialProductForm(product));
    setImageUrlDraft('');
    setIsProductModalOpen(true);
  };

  const handleProductImagesUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const remainingSlots = MAX_PRODUCT_IMAGES - productForm.images.length;
    if (remainingSlots <= 0) {
      notify(`Mỗi sản phẩm tối đa ${MAX_PRODUCT_IMAGES} ảnh.`);
      return;
    }
    const files = Array.from(fileList).slice(0, remainingSlots);
    setUploadingImages({ current: 0, total: files.length });
    const uploadedUrls: string[] = [];
    let fallbackCount = 0;
    let failedCount = 0;

    try {
      for (let i = 0; i < files.length; i++) {
        setUploadingImages({ current: i + 1, total: files.length });
        try {
          const result = await uploadToCloudinary(files[i], 'shop');
          const url = (result.secure_url || result.url || '').trim();
          if (url) uploadedUrls.push(url);
          if (result.source === 'local_fallback') fallbackCount += 1;
        } catch {
          failedCount += 1;
        }
      }

      if (uploadedUrls.length > 0) {
        setProductForm((prev) => ({
          ...prev,
          images: Array.from(new Set([...prev.images, ...uploadedUrls])).slice(0, MAX_PRODUCT_IMAGES),
        }));
        if (fallbackCount > 0) {
          notify(`Đã tải ${uploadedUrls.length} ảnh (${fallbackCount} ảnh lưu local fallback do Cloudinary không phản hồi).`);
        } else {
          notify(`Đã tải ${uploadedUrls.length} ảnh sản phẩm lên Cloudinary (dva_club/shop).`);
        }
      }
      if (failedCount > 0) {
        notify(`${failedCount} ảnh tải lên thất bại. Vui lòng thử lại hoặc dán URL ảnh trực tiếp.`);
      }
    } finally {
      setUploadingImages(null);
    }
  };

  const handleAddImageUrl = () => {
    const clean = imageUrlDraft.trim();
    if (!clean) return;
    if (productForm.images.length >= MAX_PRODUCT_IMAGES) {
      notify(`Mỗi sản phẩm tối đa ${MAX_PRODUCT_IMAGES} ảnh.`);
      return;
    }
    if (productForm.images.includes(clean)) {
      notify('Ảnh này đã có trong danh sách.');
      setImageUrlDraft('');
      return;
    }
    setProductForm((prev) => ({ ...prev, images: [...prev.images, clean] }));
    setImageUrlDraft('');
  };

  const handleMoveProductImage = (idx: number, delta: -1 | 1) => {
    setProductForm((prev) => {
      const target = idx + delta;
      if (target < 0 || target >= prev.images.length) return prev;
      const next = [...prev.images];
      [next[idx], next[target]] = [next[target], next[idx]];
      return { ...prev, images: next };
    });
  };

  const handleRemoveProductImage = (idx: number) => {
    setProductForm((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== idx),
    }));
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productForm.name.trim()) {
      notify('Product name is required.');
      return;
    }
    setSavingProduct(true);
    try {
      const parsedSizes = productForm.sizesInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const parsedOrigPrice =
        productForm.originalPrice !== '' && productForm.originalPrice !== undefined
          ? Math.max(0, Math.round(Number(productForm.originalPrice) || 0))
          : undefined;

      const isApparel = isJerseyCategory(productForm.category);
      const cleanImages = Array.from(
        new Set(productForm.images.map((u) => u.trim()).filter(Boolean))
      ).slice(0, MAX_PRODUCT_IMAGES);
      const frontImage = cleanImages[0] || '/courts/btl.webp';
      const backImage = cleanImages[1] || '';
      const galleryImages = cleanImages.slice(2);

      const payload: Partial<StoreProduct> = {
        name: productForm.name.trim(),
        sku: productForm.sku.trim().toUpperCase() || undefined,
        slug: productForm.slug.trim() || undefined,
        category: productForm.category,
        genderCategory: isApparel ? (productForm.genderCategory || null) : null,
        originalPrice: parsedOrigPrice,
        price: Math.max(0, Math.round(Number(productForm.price) || 0)),
        stock: Math.max(0, Math.round(Number(productForm.stock) || 0)),
        sortOrder: Math.round(Number(productForm.sortOrder) || 0),
        frontImage,
        backImage,
        galleryImages,
        description: productForm.description.trim(),
        sizes: parsedSizes.length > 0 ? parsedSizes : ['S', 'M', 'L', 'XL', '2XL'],
        customSizeGuide: productForm.customSizeGuide ? normalizeProductCustomSizeGuide(productForm.customSizeGuide) : null,
        badge: productForm.badge.trim() || undefined,
        allowCustomPrint: isApparel ? productForm.allowCustomPrint : false,
        isPaused: productForm.isPaused,
        isComingSoon: productForm.isComingSoon,
        isActive: productForm.isActive,
      };

      if (productForm.id) {
        const updated = await storeService.updateProduct(productForm.id, payload);
        setStoreProducts((prev) => prev.map((p) => (p.id === productForm.id ? updated : p)));
        notify(`Product "${updated.name}" updated.`);
      } else {
        const created = await storeService.createProduct(payload);
        setStoreProducts((prev) => [created, ...prev]);
        notify(`Product "${created.name}" added to DVA Store catalog.`);
      }
      setIsProductModalOpen(false);
    } catch (err: any) {
      notify(err?.message || 'Unable to save product.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleToggleProductActive = async (productId: string, nextActive: boolean) => {
    try {
      const updated = await storeService.toggleProductActive(productId, nextActive);
      setStoreProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, ...updated, isActive: nextActive } : p))
      );
      notify(`Product visibility updated to ${nextActive ? 'Active' : 'Hidden'}.`);
    } catch {
      notify('Unable to update product visibility.');
    }
  };

  const handleToggleProductPaused = async (productId: string, nextPaused: boolean) => {
    try {
      const updated = await storeService.toggleProductPaused(productId, nextPaused);
      setStoreProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, ...updated, isPaused: nextPaused } : p))
      );
      notify(`Product stock status updated to ${nextPaused ? 'Paused / Out of Stock' : 'In Stock'}.`);
    } catch {
      notify('Unable to update product paused status.');
    }
  };

  const handleDeleteProduct = async (product: StoreProduct) => {
    try {
      const res = await storeService.deleteProduct(product.id);
      if (res.softDeleted && res.product) {
        setStoreProducts((prev) => prev.map((p) => (p.id === product.id ? res.product! : p)));
        notify(`Product "${product.name}" has linked orders and was archived (Hidden).`);
      } else {
        setStoreProducts((prev) => prev.filter((p) => p.id !== product.id));
        notify(`Product "${product.name}" deleted.`);
      }
    } catch {
      notify('Unable to delete product.');
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    setUpdatingOrderId(orderId);
    try {
      const updated = await storeService.updateOrderStatus(orderId, status);
      setStoreOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                ...updated,
                status,
                paymentStatus: status,
              }
            : o
        )
      );
      notify(`Order updated to ${status} & synced to Google Sheet (DonHang_Shop).`);
    } catch {
      notify('Unable to update order status.');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleOpenDispatchModal = (order: StoreOrder) => {
    setDispatchModalOrder(order);
    setDispatchTrackingCode('');
    setDispatchCarrier('Viettel Post');
    setDispatchShippingNotes('');
  };

  const handleConfirmSendDispatchEmail = async () => {
    if (!dispatchModalOrder) return;
    setIsSendingDispatch(true);
    try {
      const res = await storeService.sendShippingUpdateEmail(dispatchModalOrder.id, {
        trackingCode:
          dispatchModalOrder.deliveryMethod === 'HOME_DELIVERY' ? dispatchTrackingCode.trim() || undefined : undefined,
        carrier:
          dispatchModalOrder.deliveryMethod === 'HOME_DELIVERY' ? dispatchCarrier.trim() || undefined : undefined,
        shippingNotes: dispatchShippingNotes.trim() || undefined,
      });
      if (res?.order) {
        setStoreOrders((prev) =>
          prev.map((o) =>
            o.id === dispatchModalOrder.id
              ? { ...o, ...res.order, status: 'SHIPPED', paymentStatus: 'SHIPPED' }
              : o
          )
        );
      }
      notify(
        res?.message ||
          (dispatchModalOrder.deliveryMethod === 'HOME_DELIVERY'
            ? 'Shipping update email sent to customer & order marked SHIPPED!'
            : 'Court pick-up notification sent to customer & order marked SHIPPED!')
      );
      setDispatchModalOrder(null);
    } catch (err: any) {
      notify(err?.message || 'Could not dispatch shipping notification email.');
    } finally {
      setIsSendingDispatch(false);
    }
  };

  const handleSendShippingUpdate = async (orderId: string) => {
    const targetOrder = storeOrders.find((o) => o.id === orderId);
    if (targetOrder) {
      handleOpenDispatchModal(targetOrder);
      return;
    }
    setSendingShippingOrderId(orderId);
    try {
      const res = await storeService.sendShippingUpdateEmail(orderId);
      if (res?.order) {
        setStoreOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
      }
      notify(res?.message || 'Stage 2 Shipping / Court Pick-up Ready email sent via Resend!');
    } catch (err: any) {
      notify(err?.message || 'Could not dispatch shipping notification email.');
    } finally {
      setSendingShippingOrderId(null);
    }
  };

  const handleConfirmDeleteOrder = async () => {
    if (!deleteModalOrder) return;
    const target = deleteModalOrder;
    setIsDeletingOrder(true);
    try {
      const res = await storeService.deleteOrder(target.id);
      setStoreOrders((prev) => prev.filter((o) => o.id !== target.id));
      notify(res?.message || `Order ${target.orderCode} permanently deleted & marked DELETED in Google Sheet.`);
      setDeleteModalOrder(null);
    } catch (err: any) {
      notify(err?.message || 'Unable to delete order.');
    } finally {
      setIsDeletingOrder(false);
    }
  };

  const kpis = [
    {
      icon: Wallet,
      label: 'Verified Shop Revenue',
      value: `${metrics.storeRevenue.toLocaleString('vi-VN')} đ`,
      tone: 'text-[#FACC15]',
    },
    {
      icon: Package,
      label: 'Active Products',
      value: `${storeProducts.filter((p) => p.isActive !== false).length} / ${storeProducts.length}`,
      tone: 'text-[#38BDF8]',
    },
    {
      icon: Receipt,
      label: 'Total Orders',
      value: `${storeOrders.length} (${metrics.pendingStoreOrdersCount} pending)`,
      tone: 'text-[#F97316]',
    },
  ];

  const getOrderStatusBadgeClass = (status: OrderStatus) => {
    switch (status) {
      case 'PAID':
        return 'bg-emerald-950 text-emerald-300 border border-emerald-800';
      case 'SHIPPED':
        return 'bg-sky-950 text-sky-300 border border-sky-800';
      case 'COMPLETED':
        return 'bg-purple-950 text-purple-300 border border-purple-800';
      case 'CANCELLED':
        return 'bg-white/[0.06] text-slate-400 border border-white/10';
      default:
        return 'bg-amber-950 text-amber-300 border border-amber-800';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Add Product CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#FACC15]/10 border border-[#FACC15]/30 flex items-center justify-center">
            <ShoppingBag className="w-5 h-5 text-[#FACC15]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-heading font-black text-xl text-white">DVA Store Management</h2>
              <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wide bg-emerald-950 text-emerald-400 border border-emerald-800">
                Live VietQR & Resend
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Manage official DVA jerseys, gear inventory, VietQR orders, and Stage 2 shipping notifications.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <a
            href="/shop"
            target="_blank"
            rel="noreferrer"
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-white/[0.04] hover:bg-white/[0.08] text-slate-200 border border-white/10 transition-colors duration-150"
          >
            View Public /shop
          </a>
          <button
            type="button"
            onClick={handleOpenCreateProduct}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-rose-600 to-orange-500 hover:brightness-110 text-white flex items-center gap-1.5 shadow-[0_0_18px_rgba(249,115,22,0.28)] transition-colors duration-150 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {/* Store KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {kpis.map(({ icon: Icon, label, value, tone }) => (
          <div key={label} className="rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-xl p-5 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400 font-semibold">{label}</span>
              <Icon className="w-4 h-4 text-slate-500" />
            </div>
            <div className={`font-mono font-black text-2xl tabular-nums ${tone}`}>{value}</div>
          </div>
        ))}
      </div>

      {/* Segmented Internal Sub-Tabs */}
      <div
        role="tablist"
        aria-label="DVA Store views"
        className="inline-flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-white/[0.03] border border-white/10"
      >
        {SUB_TABS.map(({ id, label, icon: Icon }) => {
          const active = storeSubView === id;
          const badgeCount =
            id === 'ORDERS'
              ? metrics.pendingStoreOrdersCount
              : id === 'PRODUCTS'
              ? storeProducts.length
              : 0;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setStoreSubView(id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 border transition-colors duration-150 cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-rose-600 to-orange-500 border-orange-400/40 text-white shadow-[0_0_16px_rgba(249,115,22,0.25)]'
                  : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/10 text-slate-300 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
              {badgeCount > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-black tabular-nums ${
                    id === 'ORDERS'
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                      : 'bg-white/15 text-white'
                  }`}
                >
                  {badgeCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* =================================================================== */}
      {/* SUB-VIEW 1: ORDERS MANAGEMENT & VIETQR                              */}
      {/* =================================================================== */}
      {storeSubView === 'ORDERS' && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-xl p-6 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {ORDER_STATUS_FILTERS.map((st) => {
                const count =
                  st.id === 'ALL'
                    ? storeOrders.length
                    : storeOrders.filter((o) => (o.status || o.paymentStatus) === st.id).length;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      setOrderStatusFilter(st.id);
                      setOrdersPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors duration-150 cursor-pointer flex items-center gap-1.5 ${
                      orderStatusFilter === st.id
                        ? 'bg-gradient-to-r from-rose-600 to-orange-500 border-orange-400/40 text-white'
                        : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    <span>{st.label}</span>
                    <span className="text-[10px] opacity-80">({count})</span>
                  </button>
                );
              })}
            </div>

            <div className="relative w-full md:w-72">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={orderQuery}
                onChange={(e) => {
                  setOrderQuery(e.target.value);
                  setOrdersPage(1);
                }}
                placeholder="Order code, customer, phone, VietQR memo…"
                className="w-full h-9 pl-8 pr-3 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500/40 transition-colors duration-150"
              />
            </div>
          </div>

          {paginatedOrders.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <Receipt className="w-10 h-10 text-slate-600 mx-auto" />
              <div>
                <p className="text-sm font-bold text-white">No Matching Store Orders</p>
                <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                  Orders placed on `/shop` automatically appear here and sync to the `DonHang_Shop` sheet tab.
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto -mx-3 px-3 sm:mx-0 sm:px-0 no-scrollbar rounded-2xl border border-white/10">
                <table className="w-full min-w-[960px] text-xs text-left border-collapse">
                  <thead>
                    <tr className="bg-white/[0.04] text-slate-400 font-bold border-b border-white/10">
                      <th className="py-3 px-3">Order / VietQR Syntax</th>
                      <th className="py-3 px-3">Customer</th>
                      <th className="py-3 px-3">Items & Custom Specs</th>
                      <th className="py-3 px-3">Delivery</th>
                      <th className="py-3 px-3">Total</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3 min-w-[260px] text-right">Actions & Stage 2 Email</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.08] text-slate-300">
                    {paginatedOrders.map((o) => {
                      const effectiveStatus = (o.status || o.paymentStatus || 'PENDING') as OrderStatus;
                      const isUpdating = updatingOrderId === o.id;
                      const isSendingMail = sendingShippingOrderId === o.id;
                      const isDeleteLocked = ['PAID', 'SHIPPED', 'COMPLETED'].includes(effectiveStatus);

                      return (
                        <tr key={o.id} className="hover:bg-white/[0.03] transition-colors duration-150 align-top">
                          {/* Order Code & Transfer Content */}
                          <td className="py-3.5 px-3 font-mono space-y-1">
                            <span className="font-bold text-white block">{o.orderCode}</span>
                            <span className="inline-block px-2 py-0.5 rounded bg-amber-950/60 border border-amber-800/70 text-amber-300 text-[10px] font-bold">
                              CK: {o.transferContent}
                            </span>
                            <span className="block text-[10px] text-slate-500">
                              {o.createdAt ? o.createdAt.slice(0, 16).replace('T', ' ') : ''}
                            </span>
                            {o.customerConfirmedAt && effectiveStatus === 'PENDING' && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-950/80 border border-emerald-700 text-emerald-300 text-[10px] font-sans font-bold">
                                <CheckCircle2 className="w-3 h-3" />
                                Customer Reported Transfer
                              </span>
                            )}
                          </td>

                          {/* Customer Info */}
                          <td className="py-3.5 px-3 space-y-0.5">
                            <span className="font-bold text-white block">{o.customerName}</span>
                            <span className="font-mono text-[11px] text-slate-300 block">
                              {o.phone || o.customerPhone}
                            </span>
                            <span className="text-[11px] text-slate-400 block truncate max-w-[180px]">
                              {o.email || o.customerEmail}
                            </span>
                            {o.socialLink && (
                              <span className="text-[10px] text-sky-400 block truncate max-w-[180px]">
                                IG/FB: {o.socialLink}
                              </span>
                            )}
                          </td>

                          {/* Items & Custom Jersey Specs */}
                          <td className="py-3.5 px-3 space-y-1.5">
                            {Array.isArray(o.items) && o.items.length > 0 ? (
                              o.items.map((item) => (
                                <div key={item.id} className="space-y-0.5">
                                  <div className="font-semibold text-white">
                                    {item.productName}{' '}
                                    <span className="text-orange-400 font-mono">×{item.quantity}</span>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                                    <span className="px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/10 text-slate-300 font-bold">
                                      Size: {item.size}
                                    </span>
                                    {(item.height || item.weight) && (
                                      <span className="px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/10 text-slate-400">
                                        {item.height || '?'}cm / {item.weight || '?'}kg
                                      </span>
                                    )}
                                    {(item.customName || item.customNumber) && (
                                      <span className="px-1.5 py-0.5 rounded bg-orange-950/70 border border-orange-800 text-orange-300 font-mono font-bold">
                                        Print: {item.customName || ''}{' '}
                                        {item.customNumber ? `#${item.customNumber}` : ''}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              ))
                            ) : (
                              <span className="text-slate-400">{o.productName || 'DVA Merchandise'}</span>
                            )}
                            {o.notes && (
                              <p className="text-[10px] text-slate-400 italic truncate max-w-[240px]" title={o.notes}>
                                Note: {o.notes}
                              </p>
                            )}
                          </td>

                          {/* Delivery Method */}
                          <td className="py-3.5 px-3 max-w-[210px]">
                            {o.deliveryMethod === 'HOME_DELIVERY' ? (
                              <div className="space-y-1">
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-orange-300 bg-orange-950/60 border border-orange-800/70 px-2 py-0.5 rounded">
                                  <Truck className="w-3 h-3" />
                                  Home Delivery (COD Fee)
                                </span>
                                <p className="text-[11px] text-slate-300 leading-snug">
                                  {o.shippingAddress || 'No address provided'}
                                </p>
                              </div>
                            ) : (
                              <div className="space-y-1">
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300 bg-emerald-950/60 border border-emerald-800/70 px-2 py-0.5 rounded">
                                  <MapPin className="w-3 h-3" />
                                  Court Pick-up (Free)
                                </span>
                                <p className="text-[10px] text-slate-400">
                                  BTL Thong Tin Court
                                </p>
                              </div>
                            )}
                          </td>

                          {/* Total */}
                          <td className="py-3.5 px-3 font-mono font-bold text-[#FACC15] whitespace-nowrap">
                            {Number(o.totalAmount || 0).toLocaleString('vi-VN')} đ
                          </td>

                          {/* Status Badge */}
                          <td className="py-3.5 px-3 space-y-1">
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded text-[10px] font-bold ${getOrderStatusBadgeClass(
                                effectiveStatus
                              )}`}
                            >
                              {effectiveStatus}
                            </span>
                            {o.shippingEmailSentAt && (
                              <span className="block text-[10px] text-emerald-400 font-semibold">
                                ✓ Shipping Email Sent
                              </span>
                            )}
                          </td>

                          {/* Actions: Primary -> Secondary -> | -> Danger Icons (Single Row) */}
                          <td className="py-3.5 px-3 min-w-[260px] text-right">
                            <div className="inline-flex items-center justify-end gap-2 whitespace-nowrap">
                              {effectiveStatus === 'PENDING' && (
                                <button
                                  type="button"
                                  disabled={isUpdating}
                                  onClick={() => handleUpdateOrderStatus(o.id, 'PAID')}
                                  className="h-8 px-3.5 rounded-full bg-gradient-to-r from-rose-600 to-orange-500 hover:brightness-110 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-[0_0_16px_rgba(249,115,22,0.3)] transition-colors duration-150 cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Verify Paid</span>
                                </button>
                              )}

                              {['PAID', 'SHIPPED', 'COMPLETED'].includes(effectiveStatus) && (
                                <button
                                  type="button"
                                  onClick={() => setReceiptOrder(o)}
                                  title="Xem & in biên nhận thanh toán"
                                  className="h-8 px-2.5 rounded-full bg-emerald-500/12 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 text-xs font-semibold inline-flex items-center gap-1 transition-colors duration-150 cursor-pointer"
                                >
                                  <Receipt className="w-3.5 h-3.5" />
                                  <span>Receipt</span>
                                </button>
                              )}

                              {effectiveStatus === 'PAID' && (
                                <button
                                  type="button"
                                  disabled={isUpdating || isSendingDispatch || isSendingMail}
                                  onClick={() => handleOpenDispatchModal(o)}
                                  className="h-8 px-3.5 rounded-full bg-gradient-to-r from-rose-600 to-orange-500 hover:brightness-110 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-[0_0_16px_rgba(249,115,22,0.3)] transition-colors duration-150 cursor-pointer"
                                  title="Open preview modal & send dispatch notice email"
                                >
                                  <Send className="w-3.5 h-3.5" />
                                  <span>Dispatch &amp; Email</span>
                                </button>
                              )}

                              {effectiveStatus === 'SHIPPED' && (
                                <button
                                  type="button"
                                  disabled={isUpdating}
                                  onClick={() => handleUpdateOrderStatus(o.id, 'COMPLETED')}
                                  className="h-8 px-3.5 rounded-full bg-gradient-to-r from-rose-600 to-orange-500 hover:brightness-110 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-[0_0_16px_rgba(249,115,22,0.3)] transition-colors duration-150 cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Complete</span>
                                </button>
                              )}

                              {(effectiveStatus === 'SHIPPED' || effectiveStatus === 'COMPLETED') && (
                                <button
                                  type="button"
                                  disabled={isUpdating || isSendingDispatch || isSendingMail}
                                  onClick={() => handleOpenDispatchModal(o)}
                                  title="Resend Dispatch Email"
                                  className="h-8 px-3 rounded-full bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 disabled:opacity-50 text-sky-300 text-xs font-medium inline-flex items-center gap-1.5 transition-colors duration-150 cursor-pointer"
                                >
                                  <Send className="w-3.5 h-3.5" />
                                  <span>Resend Email</span>
                                </button>
                              )}

                              {effectiveStatus !== 'CANCELLED' && (
                                <span className="w-px h-4 bg-white/10 mx-0.5" aria-hidden="true" />
                              )}

                              {effectiveStatus !== 'CANCELLED' && effectiveStatus !== 'COMPLETED' && (
                                <button
                                  type="button"
                                  disabled={isUpdating}
                                  onClick={() => handleUpdateOrderStatus(o.id, 'CANCELLED')}
                                  title="Cancel Order"
                                  aria-label={`Cancel order ${o.orderCode}`}
                                  className="w-8 h-8 rounded-full bg-white/[0.04] hover:bg-amber-500/20 border border-white/12 hover:border-amber-400/40 disabled:opacity-40 text-slate-400 hover:text-amber-300 flex items-center justify-center transition-colors duration-150 cursor-pointer"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                </button>
                              )}

                              <button
                                type="button"
                                disabled={isDeleteLocked || isUpdating || isDeletingOrder}
                                onClick={() => !isDeleteLocked && setDeleteModalOrder(o)}
                                title={isDeleteLocked ? 'Cancel order before deleting' : 'Delete Order'}
                                aria-label={isDeleteLocked ? 'Cancel order before deleting' : `Delete order ${o.orderCode}`}
                                className={`w-8 h-8 rounded-full border flex items-center justify-center transition-colors duration-150 ${
                                  isDeleteLocked
                                    ? 'bg-white/[0.02] border-white/10 text-slate-500 opacity-40 cursor-not-allowed'
                                    : 'bg-white/[0.04] hover:bg-rose-500/20 border-white/12 hover:border-rose-500/40 text-slate-400 hover:text-rose-400 cursor-pointer'
                                }`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <Pagination
                currentPage={safeOrdersPage}
                totalItems={filteredOrders.length}
                pageSize={ORDERS_PAGE_SIZE}
                onPageChange={setOrdersPage}
                itemLabel="orders"
              />
            </>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* SUB-VIEW 2: PRODUCTS & INVENTORY                                    */}
      {/* =================================================================== */}
      {storeSubView === 'PRODUCTS' && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-xl p-6 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {CATEGORY_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setCategoryFilter(opt.id);
                    setProductsPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors duration-150 cursor-pointer ${
                    categoryFilter === opt.id
                      ? 'bg-gradient-to-r from-rose-600 to-orange-500 border-orange-400/40 text-white'
                      : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/10 text-slate-300 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-64">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={productQuery}
                onChange={(e) => {
                  setProductQuery(e.target.value);
                  setProductsPage(1);
                }}
                placeholder="Search product or category…"
                className="w-full h-9 pl-8 pr-3 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500/40 transition-colors duration-150"
              />
            </div>
          </div>

          {paginatedProducts.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <Package className="w-10 h-10 text-slate-600 mx-auto" />
              <div>
                <p className="text-sm font-bold text-white">No Products Found</p>
                <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                  Click &ldquo;Add Product&rdquo; above to add a new jersey, knee pad, or sock item to the catalog.
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto -mx-3 px-3 sm:mx-0 sm:px-0 no-scrollbar rounded-2xl border border-white/10">
                <table className="w-full min-w-[840px] text-xs text-left border-collapse">
                  <thead>
                    <tr className="bg-white/[0.04] text-slate-400 font-bold border-b border-white/10">
                      <th className="py-3 px-3 w-[112px] uppercase tracking-wider text-[10px]">Thứ tự</th>
                      <th className="py-3 px-3">Front / Back Preview</th>
                      <th className="py-3 px-3">Product Name & Slug</th>
                      <th className="py-3 px-3">Category</th>
                      <th className="py-3 px-3">Sizes</th>
                      <th className="py-3 px-3">Price & Discount</th>
                      <th className="py-3 px-3">Stock & Visibility</th>
                      <th className="py-3 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.08] text-slate-300">
                    {paginatedProducts.map((p, rowIdx) => {
                      const globalIdx = (safeProductsPage - 1) * PRODUCTS_PAGE_SIZE + rowIdx;
                      const gender = resolveProductGender(p);
                      const isJerseyRow = isJerseyCategory(p.category);
                      const hasMetaBadges = Boolean(gender || isJerseyRow || p.customSizeGuide);
                      const discountPct =
                        p.originalPrice && p.originalPrice > p.price
                          ? Math.round(((p.originalPrice - p.price) / p.originalPrice) * 100)
                          : null;
                      return (
                        <tr key={p.id} className="hover:bg-white/[0.03] transition-colors duration-150">
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={!canReorderProducts || globalIdx === 0 || reordering}
                                onClick={() => handleMoveProduct(globalIdx, -1)}
                                title={!canReorderProducts ? 'Chuyển về All Categories để sắp xếp thứ tự' : 'Đưa lên trên'}
                                aria-label={`Move ${p.name} up`}
                                className="w-7 h-7 rounded-full border border-white/10 bg-white/[0.04] hover:bg-white/[0.1] disabled:opacity-30 disabled:cursor-not-allowed text-slate-200 flex items-center justify-center transition-colors duration-150 cursor-pointer"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={!canReorderProducts || globalIdx === sortedProducts.length - 1 || reordering}
                                onClick={() => handleMoveProduct(globalIdx, 1)}
                                title={!canReorderProducts ? 'Chuyển về All Categories để sắp xếp thứ tự' : 'Đưa xuống dưới'}
                                aria-label={`Move ${p.name} down`}
                                className="w-7 h-7 rounded-full border border-white/10 bg-white/[0.04] hover:bg-white/[0.1] disabled:opacity-30 disabled:cursor-not-allowed text-slate-200 flex items-center justify-center transition-colors duration-150 cursor-pointer"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <span className="ml-1 font-mono font-black text-xs text-orange-300 tabular-nums">
                                #{globalIdx + 1}
                              </span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2">
                              <img
                                src={optimizeCloudinaryUrl(p.frontImage || p.imageUrl || '/courts/btl.webp', 'thumb')}
                                alt={`${p.name} front`}
                                width={44}
                                height={44}
                                loading="lazy"
                                decoding="async"
                                className="w-11 h-11 rounded-lg object-cover border border-white/10"
                                title="Front Image"
                              />
                              {p.backImage && p.backImage !== (p.frontImage || p.imageUrl) ? (
                                <img src={optimizeCloudinaryUrl(p.backImage, 'thumb')} alt={`${p.name} back`} width={44} height={44} loading="lazy" decoding="async" className="w-11 h-11 rounded-lg object-cover border border-white/10 opacity-85" title="Back Image" />
                              ) : (
                                <span className="w-11 h-11 rounded-lg border border-dashed border-white/15 bg-white/[0.02] flex items-center justify-center text-[9px] text-slate-500">No back</span>
                              )}
                              {Array.isArray(p.galleryImages) && p.galleryImages.length > 0 && (
                                <span
                                  className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-500/15 text-orange-300 border border-orange-500/35 whitespace-nowrap"
                                  title={`${p.galleryImages.length} ảnh góc chi tiết bổ sung`}
                                >
                                  +{p.galleryImages.length} góc
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-bold text-white block">{p.name}</span>
                            <span className="font-mono text-[10px] text-slate-500 block truncate max-w-xs">
                              Slug: {p.slug || slugifyProductName(p.name)} {p.badge ? `· Badge: ${p.badge}` : ''}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-semibold text-slate-200 text-xs block">
                              {getShopCategoryLabel(p.category)} <span className="text-slate-400 font-mono text-[10px]">({getShopCategoryCode(p.category)})</span>
                            </span>
                            {hasMetaBadges && (
                              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                                {gender && (
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${gender === 'MALE' ? 'bg-sky-500/15 text-sky-300 border-sky-500/35' : 'bg-pink-500/15 text-pink-300 border-pink-500/35'}`}>
                                    {gender === 'MALE' ? '♂ Form Nam' : '♀ Form Nữ'}
                                  </span>
                                )}
                                {isJerseyRow && (
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${p.allowCustomPrint !== false ? 'bg-orange-500/15 text-orange-300 border-orange-500/35' : 'bg-white/[0.04] text-slate-400 border-white/10'}`}>
                                    {p.allowCustomPrint !== false ? 'In tên/số: BẬT' : 'In tên/số: TẮT'}
                                  </span>
                                )}
                                {p.customSizeGuide && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-500/15 text-orange-300 border border-orange-500/35">
                                    <Ruler className="w-2.5 h-2.5" /> Size riêng
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-[11px] text-slate-400">
                            {(Array.isArray(p.sizes) ? p.sizes : []).join(', ')}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span className="font-mono font-bold text-[#FACC15] block">
                              {Number(p.price || 0).toLocaleString('vi-VN')} đ
                            </span>
                            {discountPct && (
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <span className="text-[10px] text-slate-500 line-through font-mono">
                                  {Number(p.originalPrice).toLocaleString('vi-VN')} đ
                                </span>
                                <span className="text-[9px] font-bold text-red-400 bg-red-950/70 px-1 rounded border border-red-900">
                                  -{discountPct}%
                                </span>
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleToggleProductActive(p.id, !p.isActive)}
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border transition-colors duration-150 cursor-pointer ${
                                  p.isActive
                                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                                    : 'bg-white/[0.05] text-slate-400 border-white/12'
                                }`}
                              >
                                {p.isActive ? 'ACTIVE' : 'HIDDEN'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleProductPaused(p.id, !p.isPaused)}
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border transition-colors duration-150 cursor-pointer ${
                                  p.isPaused
                                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                                    : 'bg-sky-500/15 text-sky-300 border-sky-500/35'
                                }`}
                                title="Toggle Paused / Out of Stock status"
                              >
                                {p.isPaused ? 'PAUSED' : 'IN STOCK'}
                              </button>
                              {p.isComingSoon && (
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold border bg-violet-500/15 text-violet-300 border-violet-500/40">
                                  COMING SOON
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-slate-400 block font-mono">
                              Stock: {p.stock}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right">
                            <div className="inline-flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => handleOpenEditProduct(p)}
                                className="w-8 h-8 rounded-full bg-white/[0.04] hover:bg-white/12 border border-white/12 text-slate-300 hover:text-white flex items-center justify-center transition-colors duration-150 cursor-pointer"
                                title="Edit Product"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteProduct(p)}
                                className="w-8 h-8 rounded-full bg-white/[0.04] hover:bg-rose-500/20 border border-white/12 hover:border-rose-500/40 text-slate-400 hover:text-rose-400 flex items-center justify-center transition-colors duration-150 cursor-pointer"
                                title="Delete / Archive Product"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <Pagination
                currentPage={safeProductsPage}
                totalItems={filteredProducts.length}
                pageSize={PRODUCTS_PAGE_SIZE}
                onPageChange={setProductsPage}
                itemLabel="products"
              />
            </>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* SUB-VIEW 3: CATEGORIES & MERCH                                      */}
      {/* =================================================================== */}
      {storeSubView === 'CATEGORIES' && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-xl p-6 space-y-4">
          <h3 className="font-bold text-sm text-white">DVA Store Categories & VietQR Prefix Codes</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {CATEGORIES_OVERVIEW.map(({ id, icon: Icon, title, body }) => {
              const count = storeProducts.filter((p) => p.category === id).length;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setCategoryFilter(id);
                    setStoreSubView('PRODUCTS');
                  }}
                  className="rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 hover:border-orange-400/40 p-5 text-left space-y-2 transition-colors duration-150 cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <Icon className="w-7 h-7 text-[#FACC15]" />
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-white/[0.05] text-slate-300 border border-white/12">
                      DVA {getShopCategoryCode(id)} [CODE]
                    </span>
                  </div>
                  <p className="font-bold text-sm text-white">{title}</p>
                  <p className="text-xs text-slate-400">{body}</p>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-400">
                    {count} products in catalog →
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {storeSubView === 'SIZE_GUIDE' && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white/[0.05] border border-white/12">
              {(['male', 'female'] as const).map((g) => (
                <button key={g} type="button" onClick={() => setSizeGuideTab(g)} className={`px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors border ${sizeGuideTab === g ? (g === 'male' ? 'bg-sky-500/20 text-sky-200 border-sky-400/50' : 'bg-pink-500/20 text-pink-200 border-pink-400/50') : 'text-slate-400 hover:text-white border-transparent'}`}>
                  {g === 'male' ? '♂ Bảng Size Nam (MALE)' : '♀ Bảng Size Nữ (FEMALE)'}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setSizeGuide((prev) => ({ ...prev, [sizeGuideTab]: DEFAULT_SHOP_SIZE_GUIDE[sizeGuideTab].map((r) => ({ ...r })) }))} className="px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-slate-300 text-xs font-bold inline-flex items-center gap-1.5 transition-colors duration-150 cursor-pointer">
                <RotateCcw className="w-3.5 h-3.5" /> Mặc định
              </button>
              <button type="button" disabled={savingSizeGuide} onClick={handleSaveSizeGuide} className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-rose-600 to-orange-500 hover:brightness-110 disabled:opacity-50 text-white text-xs font-bold cursor-pointer">
                {savingSizeGuide ? 'Đang lưu...' : 'Lưu Bảng Size'}
              </button>
            </div>
          </div>
          <div className="overflow-x-auto no-scrollbar rounded-2xl border border-white/10">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-white/[0.04] text-slate-400 border-b border-white/10">
                  <th className="py-2 px-2 w-28">Size</th>
                  <th className="py-2 px-2">Cân nặng (Weight)</th>
                  <th className="py-2 px-2">Chiều cao (Height)</th>
                  <th className="py-2 px-2 w-12" />
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {sizeGuide[sizeGuideTab].map((row, idx) => (
                  <tr key={idx}>
                    <td className="py-2 px-2"><input value={row.size} onChange={(e) => updateSizeRow(idx, 'size', e.target.value)} className="dva-glass-input w-full px-3 py-1.5 text-xs font-bold text-orange-300" /></td>
                    <td className="py-2 px-2"><input value={row.weight} onChange={(e) => updateSizeRow(idx, 'weight', e.target.value)} className="dva-glass-input w-full px-3 py-1.5 text-xs" /></td>
                    <td className="py-2 px-2"><input value={row.height} onChange={(e) => updateSizeRow(idx, 'height', e.target.value)} className="dva-glass-input w-full px-3 py-1.5 text-xs" /></td>
                    <td className="py-2 px-2 text-right">
                      <button type="button" disabled={sizeGuide[sizeGuideTab].length <= 1} onClick={() => setSizeGuide((prev) => ({ ...prev, [sizeGuideTab]: prev[sizeGuideTab].filter((_, i) => i !== idx) }))} className="p-1.5 rounded-lg bg-red-950/40 hover:bg-red-500/20 disabled:opacity-30 text-red-300 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button type="button" onClick={() => setSizeGuide((prev) => ({ ...prev, [sizeGuideTab]: [...prev[sizeGuideTab], { size: '', weight: '', height: '' }] }))} className="px-3.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/12 border border-white/12 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> Thêm dòng size
          </button>
        </div>
      )}

      {/* =================================================================== */}
      {/* ADD / EDIT PRODUCT MODAL (WITH CLOUDINARY DUAL-IMAGE UPLOAD)        */}
      {/* =================================================================== */}
      {isProductModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 animate-in fade-in">
          <div className="dva-glass-modal w-full max-w-full sm:max-w-2xl rounded-3xl bg-[#0B0D12]/90 backdrop-blur-2xl border border-white/15 shadow-[0_24px_64px_rgba(0,0,0,0.85)] overflow-hidden text-white flex flex-col max-h-[90dvh]">
            <div className="px-6 py-4 bg-white/[0.03] border-b border-white/10 flex items-center justify-between">
              <h3 className="font-heading font-black text-base text-white">
                {productForm.id ? 'Edit Store Product' : 'Add New Store Product'}
              </h3>
              <button
                type="button"
                onClick={() => setIsProductModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="p-6 overflow-y-auto no-scrollbar space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-300 mb-1">Product Name *</label>
                  <input
                    type="text"
                    required
                    value={productForm.name}
                    onChange={(e) => setProductForm((prev) => ({ ...prev, name: e.target.value }))}
                    placeholder="e.g. DVA Pro Sleeveless Match Jersey 2026"
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-white/[0.03] border border-white/10 focus:border-orange-500/40 focus:outline-none text-white transition-colors"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-300 mb-1">
                    Internal SKU (Reconciliation Code)
                  </label>
                  <input
                    type="text"
                    value={productForm.sku}
                    onChange={(e) =>
                      setProductForm((prev) => ({
                        ...prev,
                        sku: e.target.value.toUpperCase().replace(/[^A-Z0-9-_]/g, ''),
                      }))
                    }
                    placeholder="e.g. MIKASA-V200W or DVA-JSY-01"
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-white/[0.03] border border-white/10 focus:border-orange-500/40 focus:outline-none text-white font-mono uppercase transition-colors"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-300 mb-1">
                    URL Slug (for /shop/[category]/[slug])
                  </label>
                  <input
                    type="text"
                    value={productForm.slug}
                    onChange={(e) =>
                      setProductForm((prev) => ({
                        ...prev,
                        slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''),
                      }))
                    }
                    placeholder="e.g. dva-pro-jersey-2026 (auto if blank)"
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-white/[0.03] border border-white/10 focus:border-orange-500/40 focus:outline-none text-white font-mono transition-colors"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-300 mb-1">Category *</label>
                  <select
                    value={productForm.category}
                    onChange={(e) => {
                      const nextCat = e.target.value as StoreCategoryId;
                      const isJ = isJerseyCategory(nextCat);
                      setProductForm((prev) => ({
                        ...prev,
                        category: nextCat,
                        genderCategory: nextCat === 'WOMEN' ? 'FEMALE' : isJ ? (prev.genderCategory || 'MALE') : '',
                        allowCustomPrint: isJ ? (isJerseyCategory(prev.category) ? prev.allowCustomPrint : true) : false,
                        sizesInput: isJ
                          ? 'S, M, L, XL, 2XL, 3XL, 4-5XL'
                          : nextCat === 'VOLLEYBALLS'
                          ? 'Size 5'
                          : nextCat === 'KNEE_PADS'
                          ? 'XS/S, M/L, XL'
                          : 'M (36-40), L (41-45)',
                      }));
                    }}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-white/[0.03] border border-white/10 focus:border-orange-500/40 focus:outline-none text-white [&>option]:bg-[#0B0D12] transition-colors"
                  >
                    {SHOP_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label} ({cat.code})
                      </option>
                    ))}
                  </select>
                </div>

                {isJerseyCategory(productForm.category) && (
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-300 mb-1.5">Phân loại Form áo (Nam / Nữ)</label>
                  <div className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-full bg-white/[0.04] border border-white/12">
                    {([['MALE', '♂ Form Nam', 'bg-sky-500/20 text-sky-200 border-sky-400/50'], ['FEMALE', '♀ Form Nữ', 'bg-pink-500/20 text-pink-200 border-pink-400/50'], ['', 'Không phân loại', 'bg-white/15 text-white border-white/25']] as const).map(([id, label, active]) => (
                      <button key={id || 'NONE'} type="button" onClick={() => setProductForm((prev) => ({ ...prev, genderCategory: id }))} className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${productForm.genderCategory === id ? active : 'border-transparent text-slate-400 hover:text-white'}`}>
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                )}

                <div>
                  <label className="block font-bold text-slate-300 mb-1">Badge Label (Optional)</label>
                  <input
                    type="text"
                    value={productForm.badge}
                    onChange={(e) => setProductForm((prev) => ({ ...prev, badge: e.target.value }))}
                    placeholder="PRO KIT / BEST SELLER / OFFICIAL MATCH"
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-white/[0.03] border border-white/10 focus:border-orange-500/40 focus:outline-none text-white transition-colors"
                  />
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {['NEW RELEASE', 'OFFICIAL MATCH', 'BEST SELLER', 'HOT DEAL', 'LIMITED EDITION'].map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() =>
                          setProductForm((prev) => ({
                            ...prev,
                            badge: prev.badge === chip ? '' : chip,
                          }))
                        }
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold border cursor-pointer transition-colors ${
                          productForm.badge === chip
                            ? 'bg-gradient-to-r from-rose-600 to-orange-500 border-orange-400/40 text-white'
                            : 'bg-white/[0.04] border-white/10 text-slate-400 hover:text-white hover:bg-white/[0.08]'
                        }`}
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">
                      Display Priority (Sort Order)
                    </label>
                    <input
                      type="number"
                      value={productForm.sortOrder}
                      onChange={(e) => setProductForm((prev) => ({ ...prev, sortOrder: e.target.value }))}
                      placeholder="0 (Top Pin: 100)"
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-white/[0.03] border border-white/10 focus:border-orange-500/40 focus:outline-none text-white font-mono transition-colors"
                    />
                    <span className="text-[10px] text-slate-400 block mt-0.5">Higher number ranks first</span>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-300 mb-1">
                      Stock Inventory
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={productForm.stock}
                      onChange={(e) => setProductForm((prev) => ({ ...prev, stock: Number(e.target.value) }))}
                      placeholder="50"
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-white/[0.03] border border-white/10 focus:border-orange-500/40 focus:outline-none text-white font-mono transition-colors"
                    />
                    <span className="text-[10px] text-slate-400 block mt-0.5">Available units in stock</span>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-300 mb-1">
                    Original Price (VND - Optional)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={productForm.originalPrice}
                    onChange={(e) => setProductForm((prev) => ({ ...prev, originalPrice: e.target.value }))}
                    placeholder="e.g. 420000"
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-white/[0.03] border border-white/10 focus:border-orange-500/40 focus:outline-none text-white font-mono transition-colors"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-300 mb-1">
                    Selling Price (VND) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    required
                    value={productForm.price}
                    onChange={(e) => setProductForm((prev) => ({ ...prev, price: Number(e.target.value) }))}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-white/[0.03] border border-white/10 focus:border-orange-500/40 focus:outline-none text-white font-mono transition-colors"
                  />
                </div>

                {/* Discount Live Preview */}
                {Number(productForm.originalPrice) > Number(productForm.price) && (
                  <div className="sm:col-span-2 p-3 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-200 flex items-center justify-between">
                    <span>Discount Live Preview:</span>
                    <div className="flex items-center gap-2">
                      <span className="line-through text-slate-400 font-mono">
                        {Number(productForm.originalPrice).toLocaleString('vi-VN')} đ
                      </span>
                      <span className="font-bold text-emerald-400 font-mono">
                        → {Number(productForm.price).toLocaleString('vi-VN')} đ
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-rose-600/95 text-white font-bold text-[10px]">
                        -{Math.round(((Number(productForm.originalPrice) - Number(productForm.price)) / Number(productForm.originalPrice)) * 100)}%
                      </span>
                    </div>
                  </div>
                )}

                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-300 mb-1">
                    {isJerseyCategory(productForm.category) ? 'Available Sizes / Variants (Comma-separated, S and up)' : 'Available Sizes / Variants (Comma-separated)'}
                  </label>
                  <input
                    type="text"
                    value={productForm.sizesInput}
                    onChange={(e) => setProductForm((prev) => ({ ...prev, sizesInput: e.target.value }))}
                    placeholder={isJerseyCategory(productForm.category) ? 'S, M, L, XL, 2XL' : productForm.category === 'KNEE_PADS' ? 'XS/S, M/L, XL' : productForm.category === 'VOLLEYBALLS' ? 'Size 5' : 'M (36-40), L (41-45)'}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-white/[0.03] border border-white/10 focus:border-orange-500/40 focus:outline-none text-white transition-colors"
                  />
                </div>

                <div className="sm:col-span-2 rounded-2xl bg-white/[0.03] border border-white/10 p-3.5 space-y-2.5">
                  {!productForm.customSizeGuide ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-slate-300 font-semibold">
                        <Ruler className="w-3.5 h-3.5 text-orange-400" />
                        {isJerseyCategory(productForm.category)
                          ? `Đang dùng bảng size chuẩn (${resolveProductGender(productForm) === 'FEMALE' ? 'Form Nữ' : 'Form Nam'})`
                          : 'Bảng size / thông số phụ kiện (Mặc định: Chưa gán bảng riêng)'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setProductForm((prev) => {
                          const preset = isJerseyCategory(prev.category) ? null : getAccessorySizeGuidePreset(prev.category);
                          return { ...prev, customSizeGuide: { ...(preset?.col1Label ? { col1Label: preset.col1Label } : {}), ...(preset?.col2Label ? { col2Label: preset.col2Label } : {}), rows: buildCustomGuideRows(prev) } };
                        })}
                        className="px-3 py-1.5 rounded-full bg-orange-500/15 hover:bg-orange-500/25 border border-orange-400/40 text-orange-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Plus className="w-3 h-3" /> {isJerseyCategory(productForm.category) ? 'Tùy chỉnh bảng size riêng cho áo này' : 'Thiết lập bảng size riêng cho sản phẩm này'}
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-bold text-orange-300">
                          <Ruler className="w-3.5 h-3.5" /> {isJerseyCategory(productForm.category) ? 'Bảng size riêng của áo này' : 'Bảng size / thông số riêng của sản phẩm'}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button type="button" onClick={() => patchCustomGuide((g) => { const p = isJerseyCategory(productForm.category) ? null : getAccessorySizeGuidePreset(productForm.category); return { ...g, col1Label: g.col1Label || p?.col1Label || '', col2Label: g.col2Label || p?.col2Label || '', rows: buildCustomGuideRows(productForm, g.rows) }; })} className="px-2.5 py-1 rounded-full bg-white/[0.06] hover:bg-white/12 border border-white/12 text-slate-200 text-[10px] font-bold cursor-pointer">
                            Đồng bộ theo Sizes
                          </button>
                          <button type="button" onClick={() => setProductForm((prev) => ({ ...prev, customSizeGuide: null }))} className="px-2.5 py-1 rounded-full bg-white/[0.06] hover:bg-rose-500/20 border border-white/12 hover:border-rose-400/40 text-slate-300 hover:text-rose-200 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer">
                            <RotateCcw className="w-3 h-3" /> {isJerseyCategory(productForm.category) ? 'Quay về bảng chuẩn' : 'Gỡ bảng riêng'}
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input type="text" maxLength={40} value={productForm.customSizeGuide.col1Label || ''} onChange={(e) => patchCustomGuide((g) => ({ ...g, col1Label: e.target.value }))} placeholder={isJerseyCategory(productForm.category) ? 'Cột 1 (mặc định: Cân nặng / Weight)' : 'Cột 1 (VD: Chu vi vòng gối (cm))'} className="dva-glass-input w-full px-3 py-1.5 text-[11px]" />
                        <input type="text" maxLength={40} value={productForm.customSizeGuide.col2Label || ''} onChange={(e) => patchCustomGuide((g) => ({ ...g, col2Label: e.target.value }))} placeholder={isJerseyCategory(productForm.category) ? 'Cột 2 (mặc định: Chiều cao / Height)' : 'Cột 2 (VD: Khuyến nghị / Chiều cao)'} className="dva-glass-input w-full px-3 py-1.5 text-[11px]" />
                      </div>
                      <div className="max-h-52 overflow-y-auto no-scrollbar rounded-xl border border-white/10">
                        <table className="w-full text-[11px] text-left border-collapse">
                          <thead className="bg-white/[0.04] text-slate-400 border-b border-white/10 sticky top-0">
                            <tr>
                              <th className="py-1.5 px-2 w-24">Size</th>
                              <th className="py-1.5 px-2">{productForm.customSizeGuide.col1Label?.trim() || (isJerseyCategory(productForm.category) ? 'Cân nặng' : 'Thông số 1')}</th>
                              <th className="py-1.5 px-2">{productForm.customSizeGuide.col2Label?.trim() || (isJerseyCategory(productForm.category) ? 'Chiều cao' : 'Thông số 2')}</th>
                              <th className="py-1.5 px-1 w-8" />
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/[0.06]">
                            {productForm.customSizeGuide.rows.map((row, idx) => (
                              <tr key={idx}>
                                {(['size', 'weight', 'height'] as const).map((field) => (
                                  <td key={field} className="py-1 px-1.5">
                                    <input value={row[field]} onChange={(e) => patchCustomGuide((g) => ({ ...g, rows: g.rows.map((r, i) => (i === idx ? { ...r, [field]: e.target.value } : r)) }))} className={`dva-glass-input w-full px-2.5 py-1 text-[11px] ${field === 'size' ? 'font-bold text-orange-300' : ''}`} />
                                  </td>
                                ))}
                                <td className="py-1 px-1 text-right">
                                  <button type="button" disabled={productForm.customSizeGuide!.rows.length <= 1} onClick={() => patchCustomGuide((g) => ({ ...g, rows: g.rows.filter((_, i) => i !== idx) }))} className="p-1 rounded-lg bg-red-950/40 hover:bg-red-500/20 disabled:opacity-30 text-red-300 cursor-pointer"><Trash2 className="w-3 h-3" /></button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {productForm.customSizeGuide.rows.length < 15 && (
                        <button type="button" onClick={() => patchCustomGuide((g) => ({ ...g, rows: [...g.rows, { size: '', weight: '', height: '' }] }))} className="px-3 py-1 rounded-xl bg-white/[0.06] hover:bg-white/12 border border-white/12 text-slate-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer">
                          <Plus className="w-3 h-3" /> Thêm dòng size
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Multi-Angle Product Gallery Manager */}
              <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Images className="w-4 h-4 text-orange-400" />
                      <span className="font-bold text-white">
                        Thư viện ảnh sản phẩm ({productForm.images.length}/{MAX_PRODUCT_IMAGES})
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Ảnh #1 (<strong className="text-emerald-300">Mặt trước / Front</strong>) &amp; Ảnh #2 (<strong className="text-sky-300">Mặt sau / Back</strong>) hiển thị ngoài danh sách. Ảnh #3+ hiển thị trong Gallery chi tiết. Ảnh bị xóa sẽ tự động dọn khỏi Cloudinary khi lưu.
                    </p>
                  </div>

                  <label
                    className={`px-3.5 py-2 rounded-full border font-bold text-[11px] inline-flex items-center gap-1.5 transition-colors ${
                      uploadingImages || productForm.images.length >= MAX_PRODUCT_IMAGES
                        ? 'bg-white/[0.03] border-white/10 text-slate-500 cursor-not-allowed'
                        : 'bg-gradient-to-r from-rose-600/80 to-orange-500/80 hover:brightness-110 border-orange-400/40 text-white cursor-pointer'
                    }`}
                  >
                    {uploadingImages ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Đang tải {uploadingImages.current}/{uploadingImages.total}…</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-3.5 h-3.5" />
                        <span>Tải lên nhiều ảnh</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={Boolean(uploadingImages) || productForm.images.length >= MAX_PRODUCT_IMAGES}
                      className="hidden"
                      onChange={(e) => {
                        void handleProductImagesUpload(e.target.files);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>

                {/* Direct URL Quick-Add */}
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={imageUrlDraft}
                    onChange={(e) => setImageUrlDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddImageUrl();
                      }
                    }}
                    placeholder="Hoặc dán URL ảnh Cloudinary / local rồi bấm Thêm URL..."
                    className="flex-1 px-3.5 py-2 rounded-2xl bg-white/[0.04] border border-white/12 focus:border-orange-500/40 focus:outline-none text-[11px] text-white font-mono transition-colors"
                  />
                  <button
                    type="button"
                    onClick={handleAddImageUrl}
                    disabled={!imageUrlDraft.trim() || productForm.images.length >= MAX_PRODUCT_IMAGES}
                    className="px-3.5 py-2 rounded-2xl bg-white/[0.06] hover:bg-white/[0.12] disabled:opacity-40 disabled:cursor-not-allowed border border-white/15 text-orange-300 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Thêm URL</span>
                  </button>
                </div>

                {/* Ordered Thumbnail Grid (Zero backdrop-blur for GPU Single-Layer compliance) */}
                {productForm.images.length === 0 ? (
                  <div className="py-6 px-4 rounded-2xl border border-dashed border-white/15 bg-white/[0.02] text-center text-slate-400 text-[11px]">
                    Chưa có ảnh nào. Bấm <strong className="text-orange-300">Tải lên nhiều ảnh</strong> (chọn 1 hoặc nhiều góc chụp cùng lúc) hoặc dán URL ảnh vào ô trên.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {productForm.images.map((url, idx) => {
                      const isFront = idx === 0;
                      const isBack = idx === 1;
                      const roleLabel = isFront
                        ? 'Ảnh #1 · Mặt trước / Front'
                        : isBack
                          ? 'Ảnh #2 · Mặt sau / Back'
                          : `Góc chi tiết #${idx + 1}`;
                      const roleBadgeClass = isFront
                        ? 'bg-emerald-950/90 text-emerald-300 border-emerald-500/45'
                        : isBack
                          ? 'bg-sky-950/90 text-sky-300 border-sky-500/45'
                          : 'bg-[#0B0D12]/90 text-slate-200 border-white/20';

                      return (
                        <div
                          key={`${url}-${idx}`}
                          className={`rounded-2xl border p-2 space-y-2 transition-colors ${
                            isFront
                              ? 'bg-emerald-500/[0.05] border-emerald-500/35'
                              : isBack
                                ? 'bg-sky-500/[0.04] border-sky-500/30'
                                : 'bg-white/[0.02] border-white/10'
                          }`}
                        >
                          <div className="relative aspect-[4/5] w-full rounded-xl overflow-hidden bg-slate-900 border border-white/10">
                            <img
                              src={optimizeCloudinaryUrl(url, 'card')}
                              alt={roleLabel}
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full object-cover object-center"
                            />
                            <span
                              className={`absolute top-1.5 left-1.5 right-1.5 px-2 py-0.5 rounded-lg border text-[10px] font-extrabold truncate ${roleBadgeClass}`}
                              title={roleLabel}
                            >
                              {roleLabel}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-1">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleMoveProductImage(idx, -1)}
                                title="Đưa lên trước"
                                aria-label={`Move image ${idx + 1} earlier`}
                                className="w-7 h-7 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] disabled:opacity-30 disabled:cursor-not-allowed border border-white/12 text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <ArrowLeft className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === productForm.images.length - 1}
                                onClick={() => handleMoveProductImage(idx, 1)}
                                title="Đưa xuống sau"
                                aria-label={`Move image ${idx + 1} later`}
                                className="w-7 h-7 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] disabled:opacity-30 disabled:cursor-not-allowed border border-white/12 text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleRemoveProductImage(idx)}
                              title="Xóa ảnh này"
                              aria-label={`Remove image ${idx + 1}`}
                              className="px-2 py-1 rounded-lg bg-rose-950/60 hover:bg-rose-600/30 border border-rose-500/35 text-rose-300 hover:text-rose-200 text-[10px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Xóa</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <label className="block font-bold text-slate-300 mb-1">
                  Description (Markdown / Specs)
                </label>
                <textarea
                  rows={3}
                  value={productForm.description}
                  onChange={(e) => setProductForm((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Material, fit, performance highlights, sizing advice..."
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-white/[0.03] border border-white/10 focus:border-orange-500/40 focus:outline-none text-white font-sans leading-relaxed transition-colors"
                />
              </div>

              <div className="space-y-2 pt-2 border-t border-white/10">
                <label className="flex items-center gap-2.5 font-bold text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={productForm.isActive}
                    onChange={(e) => setProductForm((prev) => ({ ...prev, isActive: e.target.checked }))}
                    className="w-4 h-4 rounded text-emerald-500 focus:ring-emerald-400"
                  />
                  <span>Active Catalog Item (Show on public /shop)</span>
                </label>

                <label className="flex items-center gap-2.5 font-bold text-amber-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={productForm.isPaused}
                    onChange={(e) => setProductForm((prev) => ({ ...prev, isPaused: e.target.checked }))}
                    className="w-4 h-4 rounded text-amber-500 focus:ring-amber-400"
                  />
                  <span>Temporarily Paused / Out of Stock (Disable Buy Now on Storefront)</span>
                </label>

                <label className="flex items-center gap-2.5 font-bold text-violet-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={productForm.isComingSoon}
                    onChange={(e) => setProductForm((prev) => ({ ...prev, isComingSoon: e.target.checked }))}
                    className="w-4 h-4 rounded text-violet-500 focus:ring-violet-400"
                  />
                  <span>Coming Soon (Show on /shop as Preview Only — Disable Buy Now)</span>
                </label>

                {isJerseyCategory(productForm.category) && (
                <label className="flex items-center gap-2.5 font-bold text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={productForm.allowCustomPrint}
                    onChange={(e) =>
                      setProductForm((prev) => ({ ...prev, allowCustomPrint: e.target.checked }))
                    }
                    className="w-4 h-4 rounded text-orange-500 focus:ring-orange-400"
                  />
                  <span>Allow Player Name &amp; Number Printing on Jersey</span>
                </label>
                )}
              </div>

              <div className="pt-4 border-t border-white/10 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsProductModalOpen(false)}
                  className="px-4 py-2 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/12 text-slate-300 hover:text-white font-bold transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProduct || Boolean(uploadingImages)}
                  className="px-5 py-2 rounded-full bg-gradient-to-r from-rose-600 to-orange-500 hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold shadow-[0_0_18px_rgba(249,115,22,0.3)] transition-all cursor-pointer"
                >
                  {savingProduct ? 'Saving...' : uploadingImages ? 'Uploading...' : productForm.id ? 'Update Product' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Stage 2 Dedicated Dispatch Email Preview Modal */}
      {dispatchModalOrder && (
        <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto no-scrollbar">
          <div className="bg-[#0B0D12]/90 backdrop-blur-2xl border border-white/15 rounded-3xl w-full max-w-full sm:max-w-2xl p-4 sm:p-6 shadow-2xl space-y-6 relative max-h-[90dvh] overflow-y-auto no-scrollbar my-auto">
            {/* Header */}
            <div className="flex items-start justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <span className="p-2.5 rounded-2xl bg-gradient-to-br from-orange-500/20 to-amber-500/10 text-orange-400 border border-orange-500/20">
                  <Truck className="w-6 h-6" />
                </span>
                <div>
                  <h3 className="text-lg font-black text-white tracking-tight">
                    {dispatchModalOrder.shippingEmailSentAt ? 'Resend Dispatch Email' : 'Send Dispatch Email'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    Order <span className="font-mono text-orange-400 font-bold">#{dispatchModalOrder.orderCode}</span> · Stage 2 Fulfillment Notification
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDispatchModalOrder(null)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Read-only Order Summary Card */}
            <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-3">
              <div className="text-[11px] font-black uppercase tracking-wider text-slate-400 flex items-center justify-between">
                <span>Order Details (Read-only)</span>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${getOrderStatusBadgeClass(dispatchModalOrder.status || 'PENDING')}`}>
                  {dispatchModalOrder.status}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 block text-[11px]">Customer:</span>
                  <span className="font-bold text-white text-sm">{dispatchModalOrder.customerName}</span>
                  <span className="block text-slate-400 font-mono text-[11px]">{dispatchModalOrder.customerPhone || dispatchModalOrder.phone}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Email Recipient:</span>
                  <span className="font-bold text-sky-400 font-mono text-xs break-all">
                    {dispatchModalOrder.customerEmail || dispatchModalOrder.email || (
                      <span className="text-rose-400 italic">No email provided</span>
                    )}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Fulfillment Method:</span>
                  {dispatchModalOrder.deliveryMethod === 'HOME_DELIVERY' ? (
                    <span className="inline-flex items-center gap-1 font-bold text-orange-400">
                      <Truck className="w-3.5 h-3.5" /> Home Delivery (Ship COD)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-bold text-emerald-400">
                      <MapPin className="w-3.5 h-3.5" /> Court Pick-up (Free)
                    </span>
                  )}
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Destination / Pickup Address:</span>
                  <span className="text-slate-200 text-xs">
                    {dispatchModalOrder.deliveryMethod === 'HOME_DELIVERY'
                      ? dispatchModalOrder.shippingAddress || 'Not specified'
                      : '155 Truong Chinh - Thanh Xuan - Hanoi (DVA Court - BTL Thong Tin)'}
                  </span>
                </div>
              </div>

              {/* Products list */}
              <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                <span className="text-[11px] font-bold text-slate-400">Ordered Items:</span>
                {dispatchModalOrder.items && dispatchModalOrder.items.length > 0 ? (
                  dispatchModalOrder.items.map((it: StoreOrderItem, idx: number) => (
                    <div key={idx} className="flex items-center justify-between text-xs py-1.5 px-3 rounded-xl bg-slate-950/50 border border-slate-800/50">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-white">{it.productName}</span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] text-sky-300 font-semibold">
                          Size: {it.size || 'Free Size'}
                        </span>
                        <span className="text-slate-400 font-bold">×{it.quantity || 1}</span>
                        {(it.customName || it.customNumber) && (
                          <span className="text-[10px] text-amber-300 font-semibold bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20">
                            Print: {[it.customName, it.customNumber ? `#${it.customNumber}` : ''].filter(Boolean).join(' ')}
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-emerald-400 font-bold">
                        {((Number(it.unitPrice ?? it.price) || 0) * (Number(it.quantity) || 1)).toLocaleString('vi-VN')} đ
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="text-xs text-slate-300 py-1">
                    {dispatchModalOrder.productName} ({dispatchModalOrder.size}) × {dispatchModalOrder.quantity || 1}
                  </div>
                )}
                <div className="flex justify-between items-center pt-1 text-xs font-bold">
                  <span className="text-slate-400">Total Order Amount:</span>
                  <span className="text-[#FACC15] font-mono text-sm">
                    {Number(dispatchModalOrder.totalAmount || 0).toLocaleString('vi-VN')} đ
                  </span>
                </div>
              </div>
            </div>

            {/* Dynamic Fulfillment Form Inputs */}
            {dispatchModalOrder.deliveryMethod === 'HOME_DELIVERY' ? (
              <div className="space-y-4 p-4 rounded-2xl bg-orange-950/20 border border-orange-800/30">
                <div className="flex items-center gap-2 text-xs font-bold text-orange-400">
                  <Truck className="w-4 h-4" />
                  <span>Home Delivery Shipping Parameters</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Shipping Carrier
                    </label>
                    <input
                      type="text"
                      value={dispatchCarrier}
                      onChange={(e) => setDispatchCarrier(e.target.value)}
                      placeholder="Viettel Post, GHTK, EMS..."
                      className="w-full px-3.5 py-2 bg-[#0B0F19] border border-slate-700 rounded-xl text-white text-xs font-medium"
                    />
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {['Viettel Post', 'GHTK', 'GHN', 'EMS'].map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setDispatchCarrier(c)}
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer transition-colors ${
                            dispatchCarrier === c
                              ? 'bg-orange-600 text-white'
                              : 'bg-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Tracking Code / Parcel ID
                    </label>
                    <input
                      type="text"
                      value={dispatchTrackingCode}
                      onChange={(e) => setDispatchTrackingCode(e.target.value)}
                      placeholder="e.g. VTP892348123"
                      className="w-full px-3.5 py-2 bg-[#0B0F19] border border-slate-700 rounded-xl text-white text-xs font-mono font-bold text-amber-400"
                    />
                    <span className="text-[10px] text-slate-400 block mt-1">
                      Customer will use this tracking code to check parcel delivery status
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    Shipping Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={dispatchShippingNotes}
                    onChange={(e) => setDispatchShippingNotes(e.target.value)}
                    placeholder="e.g. Dispatched to courier hub, estimated delivery within 1-2 days..."
                    className="w-full px-3.5 py-2 bg-[#0B0F19] border border-slate-700 rounded-xl text-white text-xs"
                  />
                </div>

                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-200/90 leading-relaxed">
                  ⚠️ <strong>Notice:</strong> Customer notification email automatically includes a reminder to pay courier shipping fee (COD) upon receiving the parcel.
                </div>
              </div>
            ) : (
              <div className="space-y-4 p-4 rounded-2xl bg-emerald-950/20 border border-emerald-800/30">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
                  <MapPin className="w-4 h-4" />
                  <span>Court Pick-up Fulfillment Parameters (Free Pick-up)</span>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 text-xs space-y-1.5">
                  <div className="font-bold text-white">📍 DVA Arena (BTL Thong Tin Volleyball Court)</div>
                  <div className="text-slate-300 text-[11px]">155 Truong Chinh, Phuong Liet, Thanh Xuan, Hanoi</div>
                  <p className="text-[11px] text-emerald-300/90 leading-relaxed pt-1">
                    Jerseys / gear are ready at the arena. The email instructs the customer to collect directly from the Head Coach during scheduled training or open scrimmage sessions.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    Pickup Instructions / Note for Customer (Optional)
                  </label>
                  <input
                    type="text"
                    value={dispatchShippingNotes}
                    onChange={(e) => setDispatchShippingNotes(e.target.value)}
                    placeholder="e.g. Jersey kept at DVA office desk, contact Coach Duy before 18:00 scrimmage..."
                    className="w-full px-3.5 py-2 bg-[#0B0F19] border border-slate-700 rounded-xl text-white text-xs"
                  />
                </div>
              </div>
            )}

            {/* Live Email Preview Box */}
            <div className="space-y-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 block">
                Live Customer Email Preview
              </span>
              <div className="p-4 rounded-2xl bg-[#090D16] border border-slate-800 space-y-3 text-xs">
                <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                  <span className="text-slate-400 font-mono text-[11px]">
                    To: <strong className="text-sky-300">{dispatchModalOrder.customerEmail || dispatchModalOrder.email || 'customer@email.com'}</strong>
                  </span>
                  <span className="px-2 py-0.5 rounded bg-sky-950/80 text-sky-400 text-[10px] font-bold">
                    Resend Official Domain
                  </span>
                </div>

                <div className="font-bold text-white text-sm">
                  {dispatchModalOrder.deliveryMethod === 'HOME_DELIVERY'
                    ? '🚚 YOUR ORDER IS ON THE WAY / ĐƠN HÀNG ĐANG ĐƯỢC GIAO ĐẾN BẠN!'
                    : '🏐 YOUR GEAR IS READY AT DVA COURT! / ĐỒNG PHỤC ĐÃ SẴN SÀNG TẠI SÂN DVA!'}
                </div>

                <p className="text-slate-300 text-[11px] leading-relaxed">
                  Xin chào / Dear <strong>{dispatchModalOrder.customerName}</strong>,{' '}
                  {dispatchModalOrder.deliveryMethod === 'HOME_DELIVERY'
                    ? `your order has been dispatched via courier (${dispatchCarrier || 'Viettel Post'}) to ${dispatchModalOrder.shippingAddress || 'your registered address'}. Please prepare cash for courier COD upon delivery.`
                    : 'your order is ready for pickup at DVA Court (155 Truong Chinh, Hanoi). You may collect directly from Head Coach Hoang Quoc Duy.'}
                </p>

                {dispatchModalOrder.deliveryMethod === 'HOME_DELIVERY' && (
                  <div className="p-2.5 rounded-xl bg-slate-900 border border-sky-900/60 flex items-center justify-between">
                    <span className="text-slate-400 text-[11px]">Tracking Code:</span>
                    <span className="font-mono font-bold text-amber-400 text-sm">
                      {dispatchTrackingCode || 'Updating / Pending'}
                    </span>
                  </div>
                )}

                {dispatchShippingNotes && (
                  <div className="text-[11px] text-slate-400 italic">
                    Note: {dispatchShippingNotes}
                  </div>
                )}
              </div>
            </div>

            {/* Modal Actions */}
            <div className="pt-2 border-t border-slate-800 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isSendingDispatch}
                onClick={() => setDispatchModalOrder(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSendingDispatch}
                onClick={handleConfirmSendDispatchEmail}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-orange-600 to-amber-500 hover:from-orange-500 hover:to-amber-400 disabled:opacity-50 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-orange-950/40 cursor-pointer transition-all"
              >
                {isSendingDispatch ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span>
                  {isSendingDispatch
                    ? 'Sending via Resend...'
                    : dispatchModalOrder.shippingEmailSentAt
                    ? 'Confirm & Resend Dispatch Email'
                    : 'Confirm & Send Dispatch Email'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* DELETE ORDER CONFIRMATION MODAL                                      */}
      {/* =================================================================== */}
      {deleteModalOrder && (
        <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#111827] border border-red-900/60 rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-red-950/60 border border-red-800/70 flex items-center justify-center text-red-400">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-heading font-black text-base text-white">Delete Store Order?</h3>
                  <p className="text-[11px] text-slate-400">
                    This action permanently deletes the order from the database.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isDeletingOrder}
                onClick={() => setDeleteModalOrder(null)}
                className="p-2 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-[#0B0F19] border border-slate-800 rounded-2xl p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Order Code:</span>
                <span className="font-mono font-bold text-white">{deleteModalOrder.orderCode}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Customer:</span>
                <span className="font-bold text-white truncate max-w-[200px]">
                  {deleteModalOrder.customerName}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Total Amount:</span>
                <span className="font-mono font-bold text-[#FACC15]">
                  {Number(deleteModalOrder.totalAmount || 0).toLocaleString('vi-VN')} đ
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Current Status:</span>
                <span
                  className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${getOrderStatusBadgeClass(
                    (deleteModalOrder.status || deleteModalOrder.paymentStatus || 'PENDING') as OrderStatus
                  )}`}
                >
                  {deleteModalOrder.status || deleteModalOrder.paymentStatus || 'PENDING'}
                </span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-red-950/30 border border-red-900/50 text-[11px] text-red-200/90 leading-relaxed">
              Inventory stock will not be modified. The corresponding row in Google Sheets (
              <span className="font-mono font-semibold text-white">DonHang_Shop</span>) will be updated to{' '}
              <span className="font-mono font-bold text-red-300">DELETED</span> for audit tracking.
            </div>

            <div className="pt-1 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isDeletingOrder}
                onClick={() => setDeleteModalOrder(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs cursor-pointer transition-colors"
              >
                Keep Order
              </button>
              <button
                type="button"
                disabled={isDeletingOrder}
                onClick={handleConfirmDeleteOrder}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-red-950/40 cursor-pointer transition-colors"
              >
                {isDeletingOrder ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                <span>{isDeletingOrder ? 'Deleting...' : 'Confirm Delete Order'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
      <ReceiptModal
        receipt={receiptOrder ? mapOrderToReceipt(receiptOrder) : null}
        onClose={() => setReceiptOrder(null)}
      />
    </div>
  );
};
