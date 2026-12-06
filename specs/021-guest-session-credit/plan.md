# Implementation Plan: Guest Sessions Credit & Offset (`021-guest-session-credit`)

1. **Database Schema (`prisma/schema.prisma`)**:
   - Add `CREDITED` and `USED_CREDIT` to `enum PaymentStatus`.
   - Add `creditNote String? @db.Text`, `appliedFromBookingId String?`, `creditRemaining Int?` to `model GuestSession`.
   - Run `npx prisma db push` and `npx prisma generate`.
2. **Shared Types & Helpers (`src/types/index.ts`, `server/config/prisma.ts`)**:
   - Introduce `GuestSessionPaymentStatus = PaymentStatus | 'CREDITED' | 'USED_CREDIT'` so `Booking` and `TournamentTeam` remain strictly `PaymentStatus`.
   - Extend `GuestSessionRecord` and `toGuestSessionDto` with `creditNote`, `appliedFromBookingId`, `creditRemaining`.
   - Add shared `normalizeGuestPhone` / `isSameGuestIdentity` / `isRevenueGuestSession` helpers.
3. **Backend API & RBAC (`server/utils/schemas.ts`, `server/middlewares/rbac.middleware.ts`, `server/modules/bookings/bookings.service.ts`, `server/modules/bookings/bookings.routes.ts`, `server/modules/integrations/sheets.service.ts`)**:
   - Add `GUEST_SESSION_CREDIT_SCHEMA` and `GUEST_SESSION_APPLY_CREDIT_SCHEMA`.
   - Add `creditNote`, `appliedFromBookingId`, `creditRemaining` to `SENSITIVE_FIELD_KEYS`.
   - Implement `creditGuestSession` and transactional `applyGuestSessionCredit` (Cases 1, 2, 3 with optimistic concurrency check).
   - Guard `updateGuestSessionStatus` against directly mutating `CREDITED`/`USED_CREDIT` rows, and allow filtering by `CREDITED`/`USED_CREDIT` in `listGuestSessions`.
   - Mount `POST /admin/guest-sessions/:id/credit` and `POST /admin/guest-sessions/:id/apply-credit` with `requireSuperAdmin` (not in `ADMIN_ALLOWED_RULES`).
   - Update `getAdminOverviewSummary` revenue & monthly trend calculation to exclude rows with `appliedFromBookingId` and include original `PAID`, `CREDITED`, `USED_CREDIT`.
4. **Frontend API, Metrics & UI (`src/services/api.ts`, `src/pages/admin/hooks/useAdminMetrics.ts`, `src/pages/admin/components/overview/GuestSessionsPanel.tsx`)**:
   - Add `adminService.creditGuestSession` and `adminService.applyGuestSessionCredit`.
   - Update `useAdminMetrics` guest session revenue & monthly trend to match backend formula.
   - Enhance `GuestSessionsPanel` with status filter pills (`Tất cả`, `Pending`, `Paid`, `Đang bảo lưu (Credited)`), status badges (`CREDITED`, `USED_CREDIT`, `PAID` + `Cấn trừ bảo lưu`), `Bảo lưu` button + compact reason modal, auto-matching credit banner on `PENDING` rows with 1-click `Áp dụng cấn trừ`, and zero `backdrop-blur` on rows/pills.
5. **Verification (`/speckit.analyze`)**:
   - Run `npx prisma db push`, `npx prisma generate`, `npx tsc --noEmit`, and `npm run build`.
   - Execute end-to-end verification tests covering: (1) `SUPERADMIN` crediting a `PAID` session; (2) matching `PENDING` session across all 3 offset cases + revenue conservation; (3) `ADMIN` blocked with `403 Forbidden` on both credit endpoints and hidden in UI.
