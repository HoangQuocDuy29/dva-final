# Implementation Plan: Spatial Glassmorphism & Automatic Team Entry Fee Split (`017-tournaments-glass-fee-split`)

## 1. Shared Fee Split Engine & Types
- **`src/types/index.ts`**:
  - Add `TournamentFeeSplitSummary` (`totalTeamFee`, `perPlayerFee`, `divisor`, `isFinalized`, `isFree`, `legacyFixedFee`).
  - Expose `entryFeePerTeam` & `feeSplit` on `TournamentCheckInPublicResponse` and `TournamentCheckInAdminResponse`.
- **`src/shared/tournaments.ts`**:
  - Add `calculatePerPlayerFee({ totalTeamFee, selectedCount, registeredCount, targetCount, fallbackPerPlayerFee })`:
    - When `totalTeamFee > 0`: uses `selectedCount` if `> 0` (`isFinalized: true`), otherwise `Math.max(registeredCount, targetCount, 1)` (`isFinalized: false`), rounded up to nearest 1,000 VND via `Math.ceil(raw / 1000) * 1000`.
    - When `totalTeamFee === 0 && fallbackPerPlayerFee > 0`: backwards-compatible fixed per-player fee.
    - Otherwise `isFree: true`.

## 2. Backend Sync (`server/`)
- **`server/config/prisma.ts`**:
  - In `toTournamentDto`: return `entryFeePerTeam` for `mode === 'PARTICIPATING'` (public + admin, never counted in revenue) while preserving `includeSensitive` protection for `HOSTED`.
- **`server/modules/tournaments/tournaments.service.ts`**:
  - Allow persisting `entryFeePerTeam` on `PARTICIPATING` tournaments in `createTournament` and `updateTournament` (remove forced `entryFeePerTeam: 0` on `PARTICIPATING` while keeping `TournamentTeam.entryFeeAmount = 0` for `PARTICIPATING`).
- **`server/modules/tournaments/tournaments.checkin.service.ts`**:
  - Select `entryFeePerTeam` on `tournament` and count `selectedCount` (without leaking individual `status` into public `attendees[]`).
  - Compute `feeSplit` via `calculatePerPlayerFee` in `getPublicTournamentCheckIn`, `listAdminTournamentCheckIns`, `notifySingleTournamentCheckIn`, and `notifyBatchTournamentCheckIns` so public pill, admin dashboard, VietQR, and Resend emails always share the exact same split amount.

## 3. Public UI & Custom Glass Dropdown
- **`src/pages/TournamentsPage.tsx`**:
  - Replace native `<select>` with Custom Glass Selector button (`rounded-full h-10 bg-white/[0.05] hover:bg-white/[0.09] border-white/15`) + glass Popover menu (`bg-[#0B0D12]/95 backdrop-blur-2xl border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.85)]`, outside-click & `Esc` dismiss, status badges, orange checkmark).
  - Match `ShareButton` pill styling (`rounded-full h-10 bg-white/[0.05] hover:bg-white/[0.1] border-white/15`).
- **`src/components/tournaments/TournamentCheckInView.tsx`**:
  - Upgrade Header card (`.dva-glass-panel`), 5 position chips, Form card, inputs/buttons, USAV bottom sheet, and Attendee List card to Spatial Dark Glassmorphism (`bg-white/[0.03] border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]`, zero per-tile blur).
  - Replace static fee chip with dynamic `feeSplit` glass pill (`Lệ phí đội: ... · Dự kiến ~.../người` vs finalized `.../người (X VĐV)` vs `Miễn phí / Quỹ CLB`).
- **`src/components/tournaments/TournamentDocsGallery.tsx`**:
  - Upgrade outer section to `rounded-3xl bg-white/[0.03] border-white/10`, poster cards to `rounded-2xl bg-white/[0.025] border-white/[0.08]`, zoom pill to `rounded-full bg-white/[0.06] border-white/12`, and lightbox backdrop to `bg-[#07090E]/92 backdrop-blur-2xl`.
- **Remaining Sub-Views**: Harmonize flat dark cards (`bg-[#111827]` / `bg-[#0B0F19]` / `border-[#1E293B]`) across `TournamentOverviewView.tsx`, `TournamentBracketView.tsx`, `TournamentScheduleView.tsx`, `TournamentRulesAndOfficialsView.tsx`, `PoolStandingsTable.tsx`, and `MatchScoreboardRow.tsx` to `bg-white/[0.03] border-white/10`.

## 4. Admin Modal & Roster Panel
- **`src/pages/admin/components/tournaments/TournamentFormModal.tsx`**:
  - Unlock `Tổng lệ phí tham dự của đội (VNĐ)` (`entryFeePerTeam`) in `PARTICIPATING` mode with live split preview against target quota sum (and remove resetting `entryFeePerTeam` to 0 when switching to `PARTICIPATING`).
- **`src/pages/admin/components/tournaments/CheckInRosterPanel.tsx`**:
  - Display clear financial summary (`Tổng lệ phí đội`, `Mức đóng / VĐV`, `Đã thu: X / Y VĐV`) using `data.feeSplit.perPlayerFee` and pass the exact split amount to VietQR modals & email preview.

## 5. Verification
- Update `ARCHITECTURE.md`.
- Run automated verification confirming `2.000.000 đ` -> `154.000 đ/người` (13 target) -> `200.000 đ/người` (10 `SELECTED`).
- Run `npx tsc --noEmit` (0 errors) and `npm run build` (clean).
