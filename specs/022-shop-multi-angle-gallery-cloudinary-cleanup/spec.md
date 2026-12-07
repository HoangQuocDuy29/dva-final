# Feature Specification: Shop Multi-Angle Jersey Gallery & Automatic Cloudinary Cleanup

**Feature ID**: `022-shop-multi-angle-gallery-cloudinary-cleanup`  
**Status**: Implementing  
**Date**: 2026-12-07

---

## 1. Overview & Objectives

Upgrade the **DVA Shop** module across Backend, Admin Dashboard (`StoreTab.tsx`), and Public Web (`ShopPage.tsx`) to deliver two capabilities:

1. **Multi-Angle Jersey Gallery:**
   - **Public Catalog Cards (`ShopProductCard`)**: Keep lightweight **Front (#1)** and **Back (#2)** quick preview (hover / toggle button) without loading additional detail angles on the grid page.
   - **Public Product Detail View & Quick View Modal (`ShopPage.tsx`)**: Aggregate `[frontImage, backImage, ...galleryImages]` (deduplicated) into a full multi-angle gallery with a sharp primary frame, Left/Right navigation arrows, high-resolution Zoom lightbox across all angles, and a thumbnail strip below with angle cues (`Front`, `Back`, `Detail #3`, ...). Public UI remains 100% English per Constitution Principle I.
   - **Admin Dashboard (`StoreTab.tsx`)**: Support uploading multiple images sequentially or selecting multiple files at once to Cloudinary (`dva_club/shop`), labeling Image #1 (`Mặt trước / Front`), Image #2 (`Mặt sau / Back`), and Images #3+ (`Góc chi tiết #3...`), reordering (`Đưa lên trước` / `Đưa xuống sau`), and removing individual thumbnails.

2. **Automatic Cloudinary Image Cleanup:**
   - Provide a shared dependency-free Cloudinary cleanup helper (`server/utils/cloudinary.ts`) exposing `deleteCloudinaryImagesByUrls(urls)` and `extractCloudinaryPublicId(url, expectedCloudName?)`.
   - Filter strictly to `res.cloudinary.com` URLs belonging to the configured cloud (safely skipping local `/assets/...`, `/courts/...`, `data:image/...`, and external domains), extract exact `public_id` (including nested folders, stripping transformations, version segments `/v173.../`, and file extensions), and execute signed REST `image/destroy` concurrently via `Promise.allSettled` wrapped in `try/catch` so cloud errors never fail product mutations.
   - Hook cleanup into Shop Product CRUD (`server/modules/store/store.service.ts`):
     - **Permanent `DELETE /api/store/products/:id`**: Collect all image URLs (`frontImage`, `backImage`, `galleryImages`), delete DB record, skip any URL still referenced by another product, and destroy orphaned Cloudinary assets. (Soft-archived products with linked orders retain their images.)
     - **`PUT`/`PATCH /api/store/products/:id`**: Diff `oldUrls` vs `newUrls`, compute `removedUrls`, exclude URLs referenced by other products, and destroy orphaned Cloudinary assets.

---

## 2. Constraints & Invariants

- **Zero New Dependencies**: Reuse native Node `crypto` + `fetch` for signed Cloudinary REST `image/destroy` (matching Spec 018) and existing client upload helper `uploadToCloudinary`.
- **100% Additive Schema Change**: Add only `galleryImages String[] @default([])` to `model Product` in `prisma/schema.prisma`, keeping `frontImage` and `backImage` untouched for full backward compatibility. Sync strictly via `npx prisma db push` + `npx prisma generate`.
- **GPU Single-Layer Rule**: Zero `backdrop-blur` on product grid cards or gallery thumbnails.
- **Public UI Policy**: 100% English across all public shop views (`ShopPage.tsx`).
