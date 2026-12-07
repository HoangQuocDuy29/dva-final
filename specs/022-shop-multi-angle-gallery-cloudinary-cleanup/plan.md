# Implementation Plan: Shop Multi-Angle Jersey Gallery & Automatic Cloudinary Cleanup

**Feature ID**: `022-shop-multi-angle-gallery-cloudinary-cleanup`

## 1. Schema, Types & Validation
- **`prisma/schema.prisma`**: Add `galleryImages String[] @default([])` to `model Product`.
- **`src/types/index.ts`**:
  - Add `galleryImages?: string[]` to `StoreProduct`.
  - Add `ProductGalleryItem` interface and `getProductGalleryItems(product)` helper to deduplicate `[frontImage, backImage, ...galleryImages]` with structured roles/labels (`Front`, `Back`, `Detail #3`, ...).
- **`server/config/prisma.ts`**: Include deduplicated `galleryImages` in `toProductDto()`.
- **`server/utils/schemas.ts`**: Add `IMAGE_URL_ARRAY(12)` validation rule for `galleryImages` in `PRODUCT_SCHEMA`.
- **`server/modules/store/store.routes.ts`**: Normalize `galleryImages: null` to `[]` on create/update.

## 2. Backend Cloudinary Cleanup & Shop CRUD Hooks
- **`server/utils/cloudinary.ts`** (new shared utility, zero external deps):
  - `extractCloudinaryPublicId(rawUrl, expectedCloudName?)`: Validates `res.cloudinary.com`, verifies cloud name segment matches configured cloud when provided, strips transform segments + version `/v\d+/` + extension, returns decoded `public_id`.
  - `destroyCloudinaryPublicIds(publicIds, opts?)`: Executes signed SHA-1 REST `POST https://api.cloudinary.com/v1_1/<cloud>/image/destroy` (`invalidate=true`) via `Promise.allSettled` + 6s timeout + `try/catch` fault isolation.
  - `deleteCloudinaryImagesByUrls(urls, opts?)`: Extracts unique `public_id`s from URLs (with optional `allowedPrefix` safety filter) and destroys them via `destroyCloudinaryPublicIds`.
- **`server/modules/content/content.service.ts`**: Delegate tournament purge helpers to `server/utils/cloudinary.ts` while preserving all existing exports and strict `dva_club/tournaments/` scoping.
- **`server/modules/store/store.service.ts`**:
  - Persist deduplicated `galleryImages` in `createProduct()` and `updateProduct()`.
  - Add `collectProductImageUrls()` and `filterUnreferencedProductImageUrls(excludeProductId, urls)`.
  - In `updateProduct()`: diff `oldUrls` vs `newUrls` and call `deleteCloudinaryImagesByUrls(removedUrls)` in `try/catch`.
  - In `deleteProduct()`: on permanent delete (no linked `OrderItem`s), delete DB row then call `deleteCloudinaryImagesByUrls(allUrls)` in `try/catch`.

## 3. Admin Dashboard (`src/pages/admin/tabs/StoreTab.tsx`)
- Replace fixed 2-slot Front/Back state in `ProductFormState` with ordered `images: string[]` synced to `{ frontImage, backImage, galleryImages }` on load/save.
- Build multi-image manager UI inside the Add/Edit Product modal:
  - Multi-file upload button (`<input type="file" accept="image/*" multiple />`) uploading to `uploadToCloudinary(file, 'shop')` with live progress (`Uploading X/Y...`) plus manual URL add input.
  - Responsive thumbnail grid (no `backdrop-blur` on cards/thumbnails) showing clear role badges (`Ảnh #1 · Mặt trước / Front`, `Ảnh #2 · Mặt sau / Back`, `Góc chi tiết #3...`), move-left (`Đưa lên trước`), move-right (`Đưa xuống sau`), and remove (`Xóa ảnh`) actions.
- Show `+N ảnh` count badge in the Admin Products table when `galleryImages.length > 0`.

## 4. Public Storefront (`src/pages/ShopPage.tsx`)
- **`ShopProductCard`**: Strictly unchanged lazy Front (#1) / Back (#2) behavior — never fetches `galleryImages`.
- **Dedicated Product Detail View (`/shop/:categorySlug/:productSlug`)**:
  - Render full `getProductGalleryItems(currentDetailProduct)` with large `aspect-[4/5]` viewer, Left/Right chevron arrows, angle counter pill (`Front · 1 / 5`), and horizontal thumbnail strip below (zero `backdrop-blur` on thumbnails) showing angle labels (`Front`, `Back`, `Detail #3`, ...).
- **Quick View Modal**: Upgrade to the same multi-angle gallery with Left/Right arrows and compact thumbnail strip.
- **High-Res Zoom / Lightbox Modal**: Support full gallery array with Left/Right buttons, keyboard arrow navigation, and angle title indicator.

## 5. Verification & Architecture Sync
- Run `npx prisma db push`, `npx prisma generate`, `npx tsc --noEmit`, and `npm run build`.
- Execute automated verification script testing:
  1. `extractCloudinaryPublicId` across transformed, versioned, nested-folder, wrong-cloud, local, and external URLs.
  2. Live CRUD against PostgreSQL: create test Jersey with 5 images -> verify `frontImage`, `backImage`, `galleryImages` -> remove 1 image on update -> verify diff & `deleteCloudinaryImagesByUrls` invocation -> permanently delete test product -> verify full image URL cleanup & DB cleanup.
- Update `ARCHITECTURE.md` with Spec 022 summary.
