# Plan 033 — Varsity Team Registration Polish & Captain Team-Approved Email

## Changes
1. **Optional `schoolName` (Frontend + Backend):**
   - `server/utils/schemas.ts`: Add `OPTIONAL_SCHOOL_NAME` accepting `undefined | null | "" | string(<=120)` and apply to `TOURNAMENT_PUBLIC_REGISTER_SCHEMA`, `TOURNAMENT_PLAYER_JOIN_SCHEMA`, and `TOURNAMENT_TEAM_ADMIN_SCHEMA`.
   - `server/modules/tournaments/tournaments.routes.ts`: Remove `'schoolName'` from `required` in `POST /tournaments/:slugOrId/join`.
   - `src/components/tournaments/CaptainRegisterModal.tsx`: Update label to `Trường học / Club (Không bắt buộc)` (optional, no `required`).
   - `src/components/tournaments/TournamentPlayerJoinView.tsx`: Update label to `Trường học / Club (Không bắt buộc · Optional)`, remove `required`, send `schoolName: schoolName.trim() || undefined`.
   - `src/services/api.ts`: Make `schoolName` optional in `submitPlayerJoin` payload type and add `'TEAM_APPROVED'` to `sendOpsEmails` `type` union.

2. **Captain 24h Confirmation Card (`CaptainRegisterModal.tsx`):**
   - Replace plain confirmed text with a Dark Mode single-layer Success Card displaying Team Name, Tournament Name, status badge (`Chờ xác nhận (Pending verification)` / `Waitlist` / `Approved`), bilingual VI/EN 24-hour Nathan response notice, optional private invite link copy block, Hotline/Zalo `0768 299 329`, and Back to Tournament button.

3. **Captain `TEAM_APPROVED` Email Template & Preview Flow:**
   - `src/shared/tournamentOpsEmail.ts` & `server/utils/email/tournamentOps.templates.ts`: Add `'TEAM_APPROVED'` to `TournamentOpsEmailType` and export `buildTeamApprovedCaptainEmail`.
   - `server/utils/schemas.ts` & `server/modules/tournaments/tournaments.ops-email.service.ts`: Support `type: 'TEAM_APPROVED'` sending via `sendResendBatch` to matching team captain email(s).
   - `src/pages/admin/components/tournaments/TournamentOpsEmailModal.tsx`: Add `'TEAM_APPROVED'` template option, captain recipient resolution, missing-captain-email warning, optional note input, and live iframe HTML preview.
   - `src/pages/admin/components/tournaments/TeamsFeesPanel.tsx` & `src/pages/admin/tabs/TournamentsTab.tsx`: Add `Gửi mail duyệt đội` button (`SUPERADMIN` only) on every non-rejected team row wired to `TournamentOpsEmailModal` (`type: 'TEAM_APPROVED'`, `tab: 'PREVIEW'`), and keep `Mail duyệt VĐV` accessible in Roster modal.

## Verification
- `npx tsc --noEmit` (0 errors) and `npm run build` succeed.
- Browser E2E on `http://localhost:5000`:
  1. Register team on `/tournaments/dva-varsity-2027` with empty `schoolName` -> passes VietQR -> confirms payment -> displays 24h Nathan confirmation card.
  2. Also verify athlete self-join with empty `schoolName` succeeds.
  3. In Admin Dashboard (`?tab=tournaments`), click `Gửi mail duyệt đội` on the newly registered team -> verifies bilingual Preview modal (`[DVA VARSITY 2027] Chúc mừng! Đội ...`, schedule `24/01/2027 • 09:00–20:30`, venue `155 Trường Chinh`, Nathan `0768 299 329`), zero auto-send before confirm, and clean dispatch on confirm.
