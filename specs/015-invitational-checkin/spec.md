# Feature Specification: Invitational Tournament Open Application, Superadmin Selection & Resend Result Notification

**Feature ID**: `015-invitational-checkin`  
**Status**: Updated & Implementing (v2 — Open Application → Selection → Manual Resend Notification)  
**Date**: 2026-11-28

---

## 1. Overview & Core Workflow

Invitational/away tournaments (`Tournament.mode = PARTICIPATING`) use a 3-stage competitive selection workflow:

1. **Stage 1 — Open Application (`/tournaments/:slug/checkin`)**:
   - No hard cap or forced reserve downgrade during registration (`quotaHardLock` deprecated/unused). Before the exact deadline (`registrationDeadline` + `registrationDeadlineTime || "23:59"` in `+07:00`), any Squad member or external guest may apply for their preferred position.
   - Position buttons (`OH`, `MB`, `OP`, `S`, `L`) display target slots vs current applicant count (e.g., `OH · Cần 3 · Đã ĐK: 7`) so players can gauge competition.
   - All new submissions default to `status = "PENDING"` (Chờ duyệt / Ứng tuyển).
   - **Mandatory Contact & Zero Images**: Both Squad members (if not linked to a `User` with email/phone) and Guests must provide valid `Email (Gmail) *` and `Số Zalo / SĐT *`. Zero image/avatar upload inputs exist anywhere in the form or database.
   - **Strict Deduplication (per tournament)**:
     - Unique `(tournamentId, playerId)` (for Squad members)
     - Unique `(tournamentId, phone)` (normalized VN phone `0xxxxxxxxx`)
     - Unique `(tournamentId, email)` (trimmed lowercase)
     - Unique `(tournamentId, jerseyNumber)` (when provided — blocks duplicate jersey numbers immediately on both UI and server and prompts the applicant to choose another number; Squad members can also adjust their jersey number for the tournament if already taken)
   - **Public Privacy & Neutral Attendee Display**:
     - `GET /tournaments/:slugOrId/checkin` strips `email`, `phone`, `note`, `isPaid`, `notifiedAt`, `notifiedStatus`, and internal selection outcome (`PENDING`/`SELECTED`/`RESERVE`/`REJECTED`).
     - Public attendee roster renders a single unified list ("Danh sách anh em đã đăng ký") showing position, name, jersey number, and `Ngoài Squad` badge — never splitting into "Dự bị" or leaking `REJECTED` decisions prematurely.

2. **Stage 2 — Superadmin Roster Selection (`CheckInRosterPanel.tsx`, `requireSuperAdmin`)**:
   - Applicants are grouped by the 5 positions (`OH`, `MB`, `OP`, `S`, `L`) and sorted by **USAV Skill Rank descending (`OPEN → AA → A → BB → B → C`) → Spike Touch (`spikeTouch`) descending → application time ascending** so the Captain/Superadmin can pick the strongest lineup quickly.
   - 1-click status selection per applicant (zero forced caps; Superadmin can select all `<= 14` or any lineup freely):
     - `SELECTED` (Được chọn thi đấu)
     - `RESERVE` (Dự bị)
     - `REJECTED` (Không phù hợp)
     - `PENDING` (Chờ duyệt)
   - Top Position Matrix counts `SELECTED / Target Quota` per position (`OH 3/3 ✓`, `S 1/1 ✓`, etc.) alongside total applicants & pending counts.
   - `Copy Danh Sách Gửi BTC` exports **only `SELECTED`** athletes sorted `S → OH → MB → OP → L` then jersey number.
   - Manual `Đã đóng phí` tracking (`isPaid` / `paidAt`) and VietQR fee modal (`tour_<slug>_<ten>_<sdt>`).

3. **Stage 3 — Manual Resend Email Notification (`SUPERADMIN`-triggered only)**:
   - Changing an applicant's status **NEVER** sends an email automatically. Emails are dispatched **only** when `SUPERADMIN` explicitly clicks **Gửi Mail** (single applicant) or **Gửi Mail Hàng Loạt** (all applicants with `status ∈ {SELECTED, RESERVE, REJECTED}` where `notifiedStatus !== status`).
   - Before sending, Superadmin may enter an optional **Ghi chú tập trung** (e.g., arrival time, jersey color, final venue instructions) included in `SELECTED` emails.
   - Reuses existing Resend setup in `server/utils/email.service.ts` (`getResendClient()`, `getSenderEmail()`, `getAdminEmail()`, `removeVietnameseTones()`, `buildBookingVietQrUrl()`):
     - **`SELECTED`**: Congratulatory email with official schedule, venue, position, jersey number, gathering note, and embedded **VietQR image** (`tour_<slug>_<ten>_<sdt>`) if `feePerPlayer > 0`.
     - **`RESERVE`**: Polite standby notice confirming priority reserve placement.
     - **`REJECTED`**: Courteous thank-you notice inviting them to future DVA tournaments & sessions.
   - Tracks `notifiedAt` & `notifiedStatus` per record immediately on each successful delivery to prevent duplicate spam and highlight when a status has changed since the last email.

---

## 2. Non-Functional Requirements
- **Schema Safety**: `npm run prisma:push` only (no `--accept-data-loss`). Existing `Tournament.quotaHardLock` column stays deprecated in `prisma/schema.prisma` (unused in API/UI/DTO).
- **RBAC**: All admin selection, fee tracking, and email endpoints strictly require `requireSuperAdmin`.
- **GPU Budget**: Maximum 2 `backdrop-blur` layers per screen; zero `backdrop-blur` on list rows, matrix tiles, or position chips.
