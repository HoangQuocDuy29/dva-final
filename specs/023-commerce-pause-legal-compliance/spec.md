# Feature Specification: Commerce Pause / Maintenance Mode & `online.gov.vn` Legal/Policy Compliance

**Feature Branch**: `023-commerce-pause-legal-compliance`
**Created**: 2026-12-17
**Status**: Approved for Implementation

## 1. Purpose & Goals
1. **Ministry of Industry and Trade (`online.gov.vn`) Compliance**:
   - Display complete operator/seller legal details directly in the global website `Footer` (Owner: `Hoàng Quốc Duy` / `DVA Volleyball Club`, Tax ID / MST: `034203006902`, Address: `155 Trường Chinh, Thanh Xuân, Hà Nội`, Phone/Zalo: `0768 299 329`, Email: `quocduyhoang42@gmail.com`).
   - Provide a complete, consistent set of public Pricing & Policy pages sharing a single lightweight frosted-glass `LegalPolicyLayout`:
     - `/pricing`
     - `/policies/payment`
     - `/policies/delivery`
     - `/policies/warranty`
     - `/policies/refund`
2. **1-Click `Commerce Pause` (SUPERADMIN Only)**:
   - Enable `SUPERADMIN` to toggle online transaction/payment flows (`Court Booking`, paid `Training & Scrimmage`, `Shop` orders) ON or PAUSED from the Admin Dashboard without code changes.
   - Persist `commercePaused` and `commercePauseMessage` in PostgreSQL `AppConfig`.
   - Enforce server-side HTTP `503` blocking on public order/booking/paid-registration creation routes when paused, while never blocking `GET` routes, `/auth`, `/admin`, or `SUPERADMIN` actions.
3. **Uninterrupted Club Information & Admin Access**:
   - `Home`, `Players`, `Tournaments`, `News`, `Court Map`, `/policies/*`, `/login`, and `/admin/dashboard` remain 100% accessible regardless of `commercePaused`.

## 2. Constraints & Non-Functional Requirements
- **Zero New Dependencies**: Reuse existing Prisma, Express, React, Tailwind CSS, and Lucide icons.
- **Minimal Additive Schema Change**: Add `commercePaused Boolean @default(false)` and `commercePauseMessage String? @db.Text` to existing `AppConfig` model, synced via `npx prisma db push` + `npx prisma generate`.
- **Single-Layer GPU Frosted Glass**: Pause banners and policy layouts use `bg-white/[0.04] backdrop-blur-md border border-white/[0.08]`.
- **RBAC Isolation**: `PATCH /api/admin/system/commerce-mode` is restricted strictly to `SUPERADMIN`.

## 3. Acceptance Criteria
- Footer renders full seller legal info (including MST `034203006902`) and links to `/pricing` and all 4 `/policies/*` routes cleanly on Desktop (`1280px`) and Mobile (`375px`).
- Toggling `Commerce Pause` ON in Admin Dashboard displays the amber warning pill in `AdminHeader`, displays maintenance banners and hides/disables booking/purchase/VietQR buttons on `/pricing`, `/services/court-booking`, `/services/training-scrimmage`, and `/shop`, and causes backend `POST` order/booking/paid-training creation to return HTTP `503`.
- Toggling `Commerce Pause` OFF immediately restores all public booking, paid training registration, shop purchasing, and VietQR flows.
- `npx tsc --noEmit` exits with 0 errors and `npm run build` succeeds.
