# Feature Specification: Guest Sessions Credit & Offset (`CREDITED` → `USED_CREDIT`)

**Feature ID**: `021-guest-session-credit`
**Status**: Implemented
**Date**: 2026-12-06
**Access Control**: Strictly `SUPERADMIN` only (3-layer RBAC: `apiAccessPolicy`, `requireSuperAdmin`, UI guard)

## Goal
Enable `SUPERADMIN` to convert a paid Guest Session (`PAID`) into a credit balance (`CREDITED`) when a guest cannot attend, automatically detect matching active credits on new `PENDING` guest sessions by normalized Email or Phone, and provide 1-click credit offsetting (`PENDING` → `PAID` / reduced balance) inside an atomic transaction without ever double-counting revenue.

## Architecture & Constraints
- **Zero New Tables (100% Additive-Only)**: Extend `enum PaymentStatus` with `CREDITED` and `USED_CREDIT`, and add 3 nullable tracking columns to `GuestSession`: `creditNote`, `appliedFromBookingId`, `creditRemaining`.
- **Zero New Dependencies**: Pure Prisma, Express, React, Lucide icons, and Tailwind CSS.
- **GPU Single-Layer Rule**: Never attach `backdrop-blur` to individual table rows or status pills.

## Functional Requirements
1. **Step 1 — Credit a `PAID` Session (`PAID` → `CREDITED`)**:
   - Action button **`Bảo lưu`** on `PAID` rows (rendered only for `SUPERADMIN`).
   - Compact modal/popover to input `creditNote` (reason).
   - `POST /api/admin/guest-sessions/:id/credit` sets `paymentStatus = 'CREDITED'`, `creditRemaining = amount`, `creditNote`, preserving `paidAt` and `appliedFromBookingId`.
2. **Step 2 — Auto-Detection & 1-Click Offset (`PENDING` → `PAID` / partial)**:
   - Match `PENDING` sessions against `CREDITED` sessions with remaining balance (`creditRemaining ?? amount > 0`) by case-insensitive trimmed `guestEmail` OR normalized Vietnamese phone (`+84`/`84` → `0`, digits only, min 8 digits).
   - Display inline suggestion bar under guest info on matching `PENDING` rows:
     `Đang có bảo lưu {creditAmount}đ (từ buổi {oldDate}) — [Áp dụng cấn trừ]` (action button only for `SUPERADMIN`).
   - `POST /api/admin/guest-sessions/:id/apply-credit` executes inside `prisma.$transaction` with optimistic concurrency guards:
     - **Case 1 (`credit === newFee`)**: source → `USED_CREDIT` (`creditRemaining = 0`); target → `PAID`, `paidAt = now`, `appliedFromBookingId = source.id`.
     - **Case 2 (`credit < newFee`)**: source → `USED_CREDIT` (`creditRemaining = 0`); target stays `PENDING`, `amount = newFee - credit`, `creditNote` records offset & remaining amount to collect (keeping `appliedFromBookingId = null` so the top-up cash is counted once when later marked `PAID`).
     - **Case 3 (`credit > newFee`)**: target → `PAID`, `paidAt = now`, `appliedFromBookingId = source.id`; source stays `CREDITED` with `creditRemaining = credit - newFee`.
3. **Revenue Integrity (No Double-Counting)**:
   - In both `getAdminOverviewSummary` (`sheets.service.ts`) and `useAdminMetrics` (`useAdminMetrics.ts`), Guest Session revenue & monthly trend only sum `amount` for rows where `!appliedFromBookingId && ['PAID', 'CREDITED', 'USED_CREDIT'].includes(paymentStatus)`.
4. **3-Layer RBAC (`SUPERADMIN` Only)**:
   - `auth.middleware.ts`: neither credit route is added to `ADMIN_ALLOWED_RULES` (default-deny `403`).
   - `bookings.routes.ts`: both routes guarded by `requireSuperAdmin` (`403`).
   - `rbac.middleware.ts`: add `creditNote`, `appliedFromBookingId`, `creditRemaining` to `SENSITIVE_FIELD_KEYS`.
   - Frontend: `GuestSessionsPanel` and its credit/offset buttons are strictly gated by `isSuperAdmin`.
5. **Frontend UI Enhancements (`GuestSessionsPanel`)**:
   - Filter pills: `Tất cả` | `Pending` | `Paid` | `Đang bảo lưu (Credited)` (plus `Đã dùng bảo lưu` / `Cancelled` when present).
   - Status badges (single-layer, no `backdrop-blur`):
     - `CREDITED`: translucent purple badge `Bảo lưu • {creditRemaining ?? amount}đ` + reason subtitle/tooltip.
     - `USED_CREDIT`: neutral gray badge `Đã dùng bảo lưu` + subtitle/tooltip.
     - `PAID` with `appliedFromBookingId`: emerald badge `PAID` + teal sub-badge `Cấn trừ bảo lưu`.
