# Feature Specification: Guest Sessions Quick Search

**Feature ID**: `017-guest-sessions-search`
**Status**: Implemented
**Date**: 2026-11-28

## Goal
Instant, accent-insensitive search in the `Guest Sessions & Drop-in Pass` table so
admins can find returning guests (then use the 016 "Gửi mail buổi mới" button).

## Requirements
- Search input under the panel header, above the table; `w-full` on mobile, `sm:max-w-md` on desktop.
- `.dva-glass-input h-10 pl-10 pr-9 text-sm`, left `Search` icon, right `X` clear button (only when non-empty). `Esc` also clears.
- Placeholder: `Tìm theo tên khách, email, SĐT hoặc mã VietQR...`
- Matched fields: `guestName`, `guestEmail`, `phone` (raw + digits-only), `transferContent` (VietQR memo), `position`.
- Accent-insensitive (NFD strip + `đ→d`), case-insensitive; multi-word queries require **every** token to match
  (`hoang minh` → `Nguyễn Quang Hoàng Minh`).
- Combines with the status filter (All/Pending/Paid/Cancelled); typing resets to page 1;
  `Pagination` totals reflect the filtered set. Status tab counts stay global.
- Empty result state shows the query and a `Xóa tìm kiếm` button.
- No new deps, no backend change, no `backdrop-blur` on rows/small buttons.

## Plan / Tasks
- [x] T1 `normVi` helper + `searchQuery` state in `GuestSessionsPanel.tsx`
- [x] T2 Combined status + search `useMemo` filter
- [x] T3 Search input UI + clear button + result count
- [x] T4 Search-aware empty state
- [x] T5 `npx tsc --noEmit` + `npm run build`
