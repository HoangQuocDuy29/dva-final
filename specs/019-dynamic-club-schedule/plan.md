# Implementation Plan: Dynamic Weekly Arena Schedule (`019-dynamic-club-schedule`)

## 1. Database Schema (`prisma/schema.prisma`)
- Add `ClubScheduleSlot` model (`@@map("club_schedule_slots")`) at the end of `prisma/schema.prisma`.
- Run `npm run prisma:push` and `npm run prisma:generate` to sync PostgreSQL & Prisma Client cleanly without dropping any columns.

## 2. Backend Module (`server/modules/clubSchedules/`)
- `server/utils/schemas.ts`:
  - Add `CLUB_SCHEDULE_LEVELS = ['SENIOR', 'JUNIOR', 'YOUTH', 'ALL'] as const`.
  - Add `CLUB_SCHEDULE_SLOT_SCHEMA` supporting EN/VI fields (with safe length caps), `targetLevel`, `sortOrder`, `isActive`.
- `server/modules/clubSchedules/clubSchedules.service.ts`:
  - `DEFAULT_CLUB_SCHEDULE_SEED`: 4 canonical DVA weekly schedule slots (EN + VI).
  - `ensureClubSchedulesSeeded()`: single-flight idempotent seed when table count is `0`.
  - `listPublicClubSchedules()`: `getOrSetCache('club-schedules:public', 60_000, ...)` returning `where: { isActive: true }`, `orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }]`.
  - `listAdminClubSchedules()`: returns all records ordered by `[{ sortOrder: 'asc' }, { createdAt: 'asc' }]`.
  - `createClubScheduleSlot(data)`: auto-falls back EN <-> VI if one language is omitted; auto-computes next `sortOrder` if omitted; invalidates cache.
  - `updateClubScheduleSlot(id, data)`: partial update with EN/VI non-empty guard; invalidates cache.
  - `deleteClubScheduleSlot(id)`: verifies existence and deletes; invalidates cache.
- `server/modules/clubSchedules/clubSchedules.routes.ts`:
  - `GET /club-schedules` (public, `applyPublicCacheHeaders` with `maxAgeSec: 60, swrSec: 180`).
  - `GET /admin/club-schedules` (`requireSuperAdmin`, `Cache-Control: no-store`).
  - `POST /admin/club-schedules` (`requireSuperAdmin`).
  - `PATCH /admin/club-schedules/:id` (`requireSuperAdmin`).
  - `DELETE /admin/club-schedules/:id` (`requireSuperAdmin`).
- `server/middlewares/auth.middleware.ts`:
  - Add `rule('GET', /^\/club-schedules\/?$/)` to `PUBLIC_RULES`.
- `server/index.ts`:
  - Mount `app.use('/api', clubSchedulesRouter)`.

## 3. Shared Helpers, Types & API Client (`src/`)
- `src/types/index.ts`:
  - Add `ClubScheduleTargetLevel = 'SENIOR' | 'JUNIOR' | 'YOUTH' | 'ALL'`, `ClubScheduleSlot`, `ClubScheduleSlotPayload`.
- `src/utils/clubSchedule.ts`:
  - Level theme map (`SENIOR`, `JUNIOR`, `YOUTH`, `ALL`) with badge classes, dot classes, text accent, and hover border.
  - `DEFAULT_CLUB_SCHEDULE_FALLBACK`: 4 default slots for graceful fallback.
  - `splitSessionDayTime(sessionDay: string)`: extracts day label and optional `(time)` parenthetical cleanly for mobile cards.
- `src/services/api.ts`:
  - Add `clubSchedulesCache` (`createSwrCache<ClubScheduleSlot[]>`) and `clubScheduleService` (`getCachedPublic`, `getPublic`, `getAdminList`, `create`, `update`, `remove`).

## 4. Superadmin Dashboard UI (`src/pages/admin/components/training/`)
- `ClubScheduleModal.tsx`:
  - Spatial Dark Glass Modal (`.dva-glass-modal`) for Create/Edit with bilingual VI/EN fields, auto-fallback hints, Custom Glass Dropdown for `targetLevel` (`SENIOR`, `JUNIOR`, `YOUTH`, `ALL`), `sortOrder`, and `isActive` toggle.
- `ClubSchedulePanel.tsx`:
  - `.dva-glass-panel` container with header, count pill, `+ Thêm Lịch Sinh Hoạt` button (gated by `isSuperAdmin`), GPU-optimized table (zero `backdrop-blur` on `tr`), responsive mobile card fallback inside dashboard, `↑` / `↓` reorder controls, active toggle switch, Edit (`Pencil`), Delete (`Trash2`) with Glass confirmation dialog.
- `src/pages/admin/tabs/TrainingTab.tsx`:
  - Render `<ClubSchedulePanel />` cleanly in `Training & Scrimmages` tab.

## 5. Public Page (`src/pages/InformationPage.tsx`)
- Replace hardcoded Section 2 rows/cards with dynamic state loaded via `clubScheduleService.getPublic()` (initialized from SWR cache or fallback for zero layout shift).
- Render EN or VI fields based on `isVi` (`i18n.language?.startsWith('vi')`), with dynamic level badge colors for `SENIOR`, `JUNIOR`, `YOUTH`, `ALL`.

## 6. Verification & Build
- Run `npm run prisma:push` and verify table sync.
- Run `npx tsc --noEmit` (0 errors) and `npm run build` (clean).
- Run live server + browser/API verification covering SUPERADMIN CRUD, `/information` EN & VI updates, Desktop (`1440×900`) and Mobile (`375×812`).
