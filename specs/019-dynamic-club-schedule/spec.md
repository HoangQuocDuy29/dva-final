# Feature Specification: Dynamic Weekly Arena Schedule & Squad Training Matrix

**Feature ID**: `019-dynamic-club-schedule`  
**Status**: Implementing  
**Date**: 2026-12-01

---

## 1. Overview & Objectives

Convert Section **`2. Weekly Arena Schedule & Squad Training Matrix`** on `/information` (`InformationPage.tsx`) from hardcoded static markup (4 slots at `BTL Thong Tin Court`) into a database-backed, dynamically managed module so `SUPERADMIN` can **Create / Edit / Delete / Reorder / Toggle visibility** of weekly club sessions (day/time, activity name, target level `SENIOR | JUNIOR | YOUTH | ALL`, court allocation) with bilingual EN/VI support directly from the Admin Dashboard.

---

## 2. Requirements

### 2.1 Database Model & Idempotent Seed (`prisma/schema.prisma`)
- Add strictly additive model **`ClubScheduleSlot`** mapped to `club_schedule_slots`:
  - `id String @id @default(uuid())`
  - `sessionDayEn String` (e.g. `"Mon · Wed · Sat (19:00 – 21:30)"`)
  - `sessionDayVi String` (e.g. `"Thứ 2 · Thứ 4 · Thứ 7 (19:00 – 21:30)"`)
  - `activityEn String` (e.g. `"Senior Squad – Play"`)
  - `activityVi String` (e.g. `"Đội Senior – Đấu tập"`)
  - `targetLevel String` (`"SENIOR"` | `"JUNIOR"` | `"YOUTH"` | `"ALL"`)
  - `courtAllocationEn String` (e.g. `"BTL Thong Tin Court · Court A"`)
  - `courtAllocationVi String` (e.g. `"Sân BTL Thông Tin · Sân A"`)
  - `sortOrder Int @default(0)`
  - `isActive Boolean @default(true)`
  - `createdAt DateTime @default(now())`
  - `updatedAt DateTime @updatedAt`
  - Index: `@@index([isActive, sortOrder(sort: Asc), createdAt(sort: Asc)])`
- **Idempotent Seed**: When `club_schedule_slots` has 0 records, automatically seed the 4 official DVA slots so `/information` is never empty on initial rollout:
  1. `Mon · Wed · Sat (19:00 – 21:30)` / `Thứ 2 · Thứ 4 · Thứ 7 (19:00 – 21:30)` — `Senior Squad – Play` (`SENIOR`) — `BTL Thong Tin Court · Court A`
  2. `Friday Evening (19:00 – 21:30)` / `Tối Thứ 6 (19:00 – 21:30)` — `Junior Squad – Play` (`JUNIOR`) — `BTL Thong Tin Court · Court A`
  3. `Sunday Afternoon (14:00 – 16:30)` / `Chiều Chủ Nhật (14:00 – 16:30)` — `Junior Squad – Matchplay` (`JUNIOR`) — `BTL Thong Tin Court · Court A & B`
  4. `Sunday Evening (17:00 – 19:00)` / `Tối Chủ Nhật (17:00 – 19:00)` — `Youth Squad – Training & Matchplay` (`YOUTH`) — `BTL Thong Tin Court · Court A`

### 2.2 Backend API & RBAC
- **Public Endpoint**:
  - `GET /api/club-schedules` — added to `PUBLIC_RULES` in `server/middlewares/auth.middleware.ts`, short-TTL in-memory cache + `applyPublicCacheHeaders`, returns `isActive: true` slots ordered by `sortOrder ASC, createdAt ASC`.
- **Admin Endpoints (`requireSuperAdmin`)**:
  - `GET /api/admin/club-schedules` — all slots (including hidden), `Cache-Control: no-store`.
  - `POST /api/admin/club-schedules` — create slot (supports bilingual fallback when only EN or only VI is filled).
  - `PATCH /api/admin/club-schedules/:id` — update fields, toggle `isActive`, update `sortOrder`.
  - `DELETE /api/admin/club-schedules/:id` — permanently delete slot.
- All mutations immediately invalidate the `club-schedules` server cache.

### 2.3 Superadmin Dashboard UI (`Training & Scrimmages` Tab)
- Modular panel **`Weekly Arena Schedule (Lịch Hoạt Động Tuần CLB)`** rendered inside `TrainingTab.tsx` (SUPERADMIN-only module; action buttons explicitly gated by `isSuperAdmin`).
- Spatial Dark Glassmorphism & GPU discipline:
  - Container uses `.dva-glass-panel` (`rounded-3xl bg-white/[0.03] border border-white/10`), zero `backdrop-blur` on table rows.
  - Level badges with canonical colors: `SENIOR` (red/orange), `JUNIOR` (sky/blue), `YOUTH` (emerald), `ALL` (purple/violet).
  - Controls per row: Reorder (`ArrowUp` / `ArrowDown`), visibility toggle switch (`isActive`), Edit (`Pencil`), Delete (`Trash2`).
  - **`+ Thêm Lịch Sinh Hoạt`** opens a Spatial Glass Modal (`.dva-glass-modal`) with bilingual EN/VI inputs (auto-fallback if one side left blank) and a Custom Glass Dropdown for `Target Level` (`SENIOR`, `JUNIOR`, `YOUTH`, `ALL`).

### 2.4 Public `InformationPage.tsx` Section 2
- Fetches live active slots via `clubScheduleService.getPublic()` (`GET /api/club-schedules`) with instant SWR cache and safe fallback to the 4 default DVA slots if the API is temporarily unreachable.
- Renders both Desktop/Tablet Spatial Glass table (`hidden md:block`) and Mobile vertical glass cards (`md:hidden`) cleanly at `1440×900` and `375×812`.
- Dynamically reflects current i18n language (`vi` vs `en`) for section headings, table headers, and slot values, and renders accurate level badges (`SENIOR` / `JUNIOR` / `YOUTH` / `ALL`).
