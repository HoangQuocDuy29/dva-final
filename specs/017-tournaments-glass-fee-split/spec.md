# Feature Specification: Tournaments Spatial Glassmorphism Unification, Custom Glass Dropdown & Automatic Team Entry Fee Split

**Feature ID**: `017-tournaments-glass-fee-split`  
**Status**: Implementing  
**Date**: 2026-11-29

---

## 1. Objectives

1. **Custom Glass Popover Dropdown for Tournament Selection (`TournamentsPage.tsx`)**:
   - Replace the native browser `<select>` dropdown in the top-right header banner with a custom Spatial Dark Glassmorphism selector button + popover menu (closes on outside click or `Esc`).
   - Show clear status badges (`LIVE` / `UPCOMING` / `COMPLETED`), tournament name, start date, and an orange check mark for the active tournament.
   - Align the adjacent `Share Tournament` button to a matching `rounded-full h-10` glass pill.
2. **Automatic Per-Player Entry Fee Split (`Team Entry Fee Split`)**:
   - Unlock `Tổng lệ phí tham dự của đội (VNĐ)` (`Tournament.entryFeePerTeam`) for `DVA Participating / Away` tournaments in `TournamentFormModal.tsx` (strictly isolated from `HOSTED` club revenue metrics).
   - Display a live auto-split preview underneath the input (e.g., `2.000.000 đ` / 13 target players -> `~154.000 đ / người`).
   - Shared pure helper `calculatePerPlayerFee({ totalTeamFee, selectedCount, registeredCount, targetCount })` in `src/shared/tournaments.ts`:
     - If `totalTeamFee <= 0`: free (`perPlayerFee = 0`, `isFree = true`).
     - If `selectedCount > 0`: divisor = `selectedCount`, `isFinalized = true`.
     - Else: divisor = `Math.max(registeredCount, targetCount, 1)`, `isFinalized = false`.
     - Rounding: `Math.ceil((totalTeamFee / divisor) / 1000) * 1000` (rounds up to nearest 1,000 VND so collected total never falls short of BTC team fee).
   - Synchronize the calculated per-player fee everywhere:
     - Public `/tournaments/:slug/checkin` fee pill (`Lệ phí đội: 2.000.000 đ · Dự kiến ~154.000 đ/người` before selection, or `Lệ phí đội: 2.000.000 đ · 200.000 đ/người (10 VĐV)` once `selectedCount > 0`).
     - Admin `CheckInRosterPanel.tsx` financial summary (`Tổng lệ phí đội`, `Mức đóng / VĐV`, `Đã thu X / Y VĐV`) and per-player VietQR modal.
     - Resend `SELECTED` result emails (`tournaments.checkin.service.ts`) and embedded VietQR code.
3. **Full Spatial Dark Glassmorphism Harmonization Across All Tournament Views**:
   - Upgrade all solid dark (`bg-[#111827]`, `bg-[#0B0F19]`, `border-[#1E293B]`) surfaces in `TournamentCheckInView.tsx`, `TournamentDocsGallery.tsx`, `TournamentOverviewView.tsx`, `TournamentBracketView.tsx`, `TournamentScheduleView.tsx`, `TournamentRulesAndOfficialsView.tsx`, `PoolStandingsTable.tsx`, `MatchScoreboardRow.tsx`, and `TeamRosterDrawer.tsx` to translucent dark glass (`bg-white/[0.03]`, `border-white/10`, `shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]`).
   - Strictly enforce GPU budget: at most **2–3 large `backdrop-blur` layers** per screen (Header banner, open Popover/Lightbox); zero `backdrop-blur` on sub-cards, position tiles, poster thumbnails, or list rows.

---

## 2. Constraints
- Zero new third-party dependencies, zero new files added (direct edits only).
- Zero database schema changes needed (`Tournament.entryFeePerTeam` already exists in PostgreSQL).
- `PARTICIPATING` `entryFeePerTeam` MUST NEVER leak into `HOSTED` club revenue summaries (`getTournamentFinanceSummary`, `useAdminMetrics`, `sheets.service.ts`).
