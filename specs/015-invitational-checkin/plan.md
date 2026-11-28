# Implementation Plan: Invitational Open Application, Selection & Resend Notifications (`015-invitational-checkin` v2)

## 1. Database Layer (`prisma/schema.prisma`)
- Keep `Tournament.quotaHardLock Boolean @default(false)` marked `@deprecated` (additive-only compliance with `npm run prisma:push`, no `--accept-data-loss`).
- Update `TournamentCheckIn`:
  - Add `email String`
  - Change default `status String @default("PENDING")` (`PENDING` | `SELECTED` | `RESERVE` | `REJECTED`)
  - Add `notifiedAt DateTime?`
  - Add `notifiedStatus String?`
  - Add unique constraints `@@unique([tournamentId, email])` and `@@unique([tournamentId, jerseyNumber])` (PostgreSQL permits multiple `NULL` jersey numbers while preventing duplicate non-null numbers).
- Sync via `npm run prisma:push` + `npx prisma generate`.

## 2. Backend Email & Tournament Modules
1. **`server/utils/email.service.ts`**:
   - Add `buildTournamentCheckInVietQr(slug, fullName, phone, amount)` producing `tour_<slug>_<ten>_<sdt>` (<= 50 ASCII chars via `removeVietnameseTones()`, preserving full phone digits) + MB Bank VietQR URL via `buildBookingVietQrUrl`.
   - Add `sendTournamentSelectionResultEmail(payload)` supporting `SELECTED` (with schedule, venue, gathering note, VietQR when `feePerPlayer > 0`), `RESERVE`, and `REJECTED` HTML templates via `getResendClient()` and `getSenderEmail()`.
2. **`server/utils/schemas.ts`**:
   - Update `CHECKIN_STATUSES = ['PENDING', 'SELECTED', 'RESERVE', 'REJECTED']`.
   - Update `TOURNAMENT_CHECKIN_PUBLIC_SCHEMA` to accept `email: EM` (optional on squad if account has email, required on guest) and remove public `status` requirement (always `PENDING` on creation).
   - Remove `quotaHardLock` from `TOURNAMENT_SCHEMA` (ignored/deprecated).
   - Add `TOURNAMENT_CHECKIN_NOTIFY_SCHEMA` (`gatheringNote?: S(1000)`, `forceResend?: B`).
3. **`server/config/prisma.ts` & `server/modules/tournaments/tournaments.service.ts`**:
   - Stop exposing/mutating `quotaHardLock` in DTO and create/update flows.
4. **`server/modules/tournaments/tournaments.checkin.service.ts`**:
   - `getPublicTournamentCheckIn`:
     - Select only `{ id, playerId, fullName, position, jerseyNumber }` for public attendees (strictly NO `email`, `phone`, `status` decision, `note`, `isPaid`).
     - Compute per-position `quota` & `registered` applicant counts, plus `takenJerseyNumbers: number[]`.
     - For `squadOptions`, return `hasAccountEmail` & `hasAccountPhone` booleans (never actual email/phone strings).
   - `submitPublicTournamentCheckIn`:
     - Always creates with `status: 'PENDING'`.
     - Allows Squad players to optionally override `jerseyNumber` (if their default jersey number is already taken in this tournament).
     - Enforces valid `email` & normalized VN `phone` (falling back to `User.email` / `User.phoneNumber` only if linked).
     - Checks duplicates cleanly inside transaction (returning descriptive HTTP 409):
       1. `playerId`
       2. `phone`
       3. `email`
       4. `jerseyNumber` (when non-null): `"Số áo #<N> đã có người đăng ký trong giải này. Vui lòng chọn số áo khác."`
   - `listAdminTournamentCheckIns`: returns full records (including `email`, `phone`, `notifiedAt`, `notifiedStatus`, `status`) + matrix counting `SELECTED / quota` + `pendingNotifyCount`.
   - `updateAdminTournamentCheckIn`: updates `status` (`PENDING|SELECTED|RESERVE|REJECTED`), `isPaid`/`paidAt`, `position`, `jerseyNumber` (with duplicate check!), `note`. **NEVER sends email automatically.**
   - `notifySingleTournamentCheckIn(checkInId, opts)`: `SUPERADMIN` manual trigger for 1 applicant (must have status !== `PENDING`); sends via `sendTournamentSelectionResultEmail` and persists `notifiedAt` + `notifiedStatus` immediately on success.
   - `notifyBatchTournamentCheckIns(tournamentId, opts)`: `SUPERADMIN` manual trigger for all decided applicants where `notifiedStatus !== status`; sequential loop with ~550ms pacing to respect Resend rate limits, updating DB after each sent email and returning `{ totalTargeted, sentCount, failedCount, failures }`.
5. **`server/modules/tournaments/tournaments.routes.ts`**:
   - Add `POST /admin/tournaments/checkins/:checkInId/notify` (`requireSuperAdmin`)
   - Add `POST /admin/tournaments/:id/checkins/notify-batch` (`requireSuperAdmin`)

## 3. Shared Types, Helpers, API Client & Locales
- **`src/types/index.ts`**: Update `TournamentCheckInStatus` (`PENDING | SELECTED | RESERVE | REJECTED`), add `email`, `notifiedAt`, `notifiedStatus`, `takenJerseyNumbers`, `hasAccountEmail`, `TournamentCheckInNotifyResult`, `TournamentCheckInBatchNotifyResult`.
- **`src/shared/tournaments.ts`**:
  - Update `buildPositionMatrix` (`selected`, `reserve`, `pending`, `rejected`, `registered`, `quota`, `remaining`, `overflow`).
  - Update `formatBtcRosterText` to filter `status === 'SELECTED'`.
  - Add `sortCheckInsByStrength` (`OPEN → AA → A → BB → B → C` via `SKILL_RANK_LIST` order, then `spikeTouch` DESC, then `createdAt` ASC).
  - Add `buildTournamentCheckInVietQrClient(slug, fullName, phone, amount)` matching `tour_<slug>_<ten>_<sdt>`.
- **`src/services/api.ts`**: Add `notifyAdminCheckIn` & `notifyBatchAdminCheckIns`.
- **`src/locales/{vi,en}/tournaments.json`**: Update check-in strings for open application & selection terminology.

## 4. Frontend UI
- **`src/components/tournaments/TournamentCheckInView.tsx`**:
  - Remove `Chắc chắn / Dự bị` selector & hard-lock warnings.
  - Position chips & buttons display `Cần X · Đã ĐK: Y`.
  - Tab 1 (`Đã có trong Squad`): editable `Số áo thi đấu` (prefilled from Squad, with instant duplicate warning against `takenJerseyNumbers`) + mandatory `Email (Gmail) *` & `Số Zalo / SĐT *` whenever `!hasAccountEmail` / `!hasAccountPhone`.
  - Tab 2 (`Khách mời / Ngoài Squad`): add mandatory `Email (Gmail) *` + instant duplicate warning on `Số áo dự kiến` against `takenJerseyNumbers`. Zero file uploads.
  - Public Attendee List: single unified "Danh sách anh em đã đăng ký" list (no Reserve split, no approval status leak). GPU budget <= 2 `backdrop-blur`.
- **`src/pages/admin/components/tournaments/CheckInRosterPanel.tsx`**:
  - Group by 5 positions (`OH / MB / OP / S / L`), default sorted by USAV Rank DESC → Spike Touch DESC (with toggle for Status sort).
  - 1-click segmented decision buttons per row: `Chọn` (`SELECTED`) | `Dự bị` (`RESERVE`) | `Loại` (`REJECTED`) + quick `"Chọn tất cả"` button.
  - Position Matrix counts `SELECTED / quota`.
  - `Copy Danh Sách Gửi BTC` exports `SELECTED` only.
  - Manual email notification controls: per-row `Gửi Mail` button (with `Đã gửi · SELECTED` / `Cần gửi lại` badge) + top `Gửi Mail Kết Quả (N người)` button opening a confirmation modal with optional `Ghi chú tập trung` before dispatching via Resend.
  - VietQR modal synced to `tour_<slug>_<ten>_<sdt>`.
- **`src/pages/admin/components/tournaments/TournamentFormModal.tsx`**:
  - Remove `quotaHardLock` toggle; keep 5 position target inputs, deadline date + time, fee/player, and open toggle.

## 5. Documentation & Verification
- Update `ARCHITECTURE.md`.
- Verify `npx tsc --noEmit` (0 errors) and `npm run build` (clean).
