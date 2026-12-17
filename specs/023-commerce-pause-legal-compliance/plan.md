# Implementation Plan: Commerce Pause & `online.gov.vn` Legal Compliance

## 1. Database (`prisma/schema.prisma`)
- Extend `model AppConfig` with:
  - `commercePaused Boolean @default(false)`
  - `commercePauseMessage String? @db.Text`
- Apply with `npx prisma db push` and `npx prisma generate`.

## 2. Backend (`server/`)
- **Schema Validation** (`server/utils/schemas.ts`): Add `COMMERCE_MODE_UPDATE_SCHEMA`.
- **System Module** (`server/modules/system/system.service.ts`, `server/modules/system/system.routes.ts`):
  - `getSystemStatus()` backed by `AppConfig` (`id: 'default'`) and `appCache` (`system:status`, 30s TTL).
  - `updateCommerceMode()` upserting `AppConfig` and invalidating `system` cache scope.
  - `GET /api/system/status` (public, added to `PUBLIC_RULES` in `server/middlewares/auth.middleware.ts`, `Cache-Control: no-store` so frontend reflects toggles immediately).
  - `PATCH /api/admin/system/commerce-mode` (`requireSuperAdmin`).
- **Protection Middleware** (`server/middlewares/commercePause.middleware.ts`):
  - `requireCommerceActive` blocks non-`SUPERADMIN` requests with HTTP `503` when `commercePaused === true`.
  - `requirePaidTrainingCommerceActive` checks whether the requested `courseId` is paid (`price > 0`) before blocking with HTTP `503`.
  - Mount on `POST /bookings`, `POST /courts/book`, `POST /training/register`, and `POST /store/orders`.
- Mount `systemRouter` in `server/index.ts`.

## 3. Frontend Infrastructure (`src/`)
- Add `SystemCommerceStatus` type (`src/types/index.ts`) and `systemService` (`src/services/api.ts`).
- Create `src/context/SystemStatusContext.tsx` (`SystemStatusProvider` & `useSystemStatus`), mounted in `src/App.tsx`.
- Create `src/components/common/CommercePauseBanner.tsx` using single-layer GPU glass (`bg-white/[0.04] backdrop-blur-md border border-white/[0.08]`) with Zalo `0768 299 329` CTA.

## 4. Admin Dashboard (`src/pages/admin/`)
- Create `src/pages/admin/components/overview/CommercePauseControlCard.tsx` (SUPERADMIN only) inside `OverviewTab.tsx` with 1-click toggle (`OFF` / `PAUSED`) and editable custom message.
- Update `src/pages/admin/layout/AdminHeader.tsx` to render an amber warning pill whenever `commercePaused === true`.

## 5. Legal Footer & Public Pricing / Policy Pages
- Update `src/components/layout/Footer.tsx` + `src/locales/{en,vi}/common.json` with complete seller legal details (Owner, MST `034203006902`, Address, Phone/Zalo, Email) and links to `/pricing` and `/policies/*`.
- Create `src/components/layout/LegalPolicyLayout.tsx` (single-layer GPU glass layout with policy nav bar and verified seller info block).
- Create `src/pages/PricingPage.tsx` and `src/pages/PolicyPages.tsx` (`PaymentPolicyPage`, `DeliveryPolicyPage`, `WarrantyPolicyPage`, `RefundPolicyPage`).
- Register `/pricing`, `/policies/payment`, `/policies/delivery`, `/policies/warranty`, `/policies/refund` in `src/App.tsx`.

## 6. Commerce Pause UI Integration
- Integrate `useSystemStatus()` + `CommercePauseBanner` and hide/disable transaction buttons in:
  - `PricingPage.tsx`
  - `CourtBookingPage.tsx`
  - `TrainingPage.tsx`, `CourseDetailModal.tsx`, `TrainingRegistrationModal.tsx`
  - `ShopPage.tsx`
  - `HomePage.tsx` & `InformationPage.tsx` (disable/swap `Book Court` CTA when paused)

## 7. Verification & Docs
- Run `npx tsc --noEmit` and `npm run build`.
- Run live API & Playwright/browser verification across Desktop (`1280px`) and Mobile (`375px`), testing both `PAUSED` and `OFF` states.
- Update `ARCHITECTURE.md`.
