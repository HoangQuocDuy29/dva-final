# Feature Specification: Guest Re-book (New Email from Existing Guest Profile)

**Feature ID**: `016-guest-rebook-prefill`
**Status**: Implemented
**Date**: 2026-11-28

## 1. Goal
Let SUPERADMINs quickly re-issue a drop-in pass to a returning guest from the
`Guest Sessions & Drop-in Pass` table, re-using the guest's stored profile.

## 2. User Stories
1. **Re-book from row** — On each row's `Actions` cell a violet round `MailPlus`
   button (`title="Tạo mail buổi mới cho khách này"`) sits left of the Delete
   button. Clicking it opens the `+ New Guest Email` modal pre-filled from that
   record. Submitting performs the normal `POST /admin/guest-sessions/send-email`
   → new independent record + new VietQR memo + new Resend email. The old record
   is never mutated.
2. **Blank create** — The header `+ New Guest Email` button (panel + AdminHeader)
   always opens a fully blank default form.

## 3. Pre-fill Rules
| Field | Source |
|---|---|
| `fullName`, `guestEmail`, `phone` | `guestName`, `guestEmail`, `phone` |
| `position`, `positionPrivilege` (FIXED/RANDOM), `level` | same-name fields |
| `courtAddress` | record (fallback default address) |
| `sessionTime`, `amount` | last values, as reference (editable) |
| `sessionDate` | **reset to today** (never the old, past date) |
| `notes`, `alreadyPaid` | reset (session-specific) |
| `height`, `weight` | **not persisted** on `GuestSession` → left blank |

> Gender / spikeTouch / blockTouch are not part of the `GuestSession` model nor the
> guest email form; they are out of scope (no schema change in this feature).

## 4. UI Indicators
- Banner at modal top (re-book mode only):
  *"Đang tạo buổi mới từ hồ sơ khách quen: **[Tên]** — Vui lòng kiểm tra lại
  **Ngày, Giờ & Số tiền** trước khi gửi."*
- Date · Time · Fee block gets a soft violet highlight ring; date input auto-focuses.

## 5. Constraints
- Zero new dependencies; zero schema/API change.
- Row icon buttons: no `backdrop-blur`.
- Modal uses `.dva-glass-modal`; inputs `.dva-glass-input`; date/select use `[color-scheme:dark]`.
- Action buttons stay on one line at 375px (`inline-flex items-center justify-end gap-2 shrink-0`).
