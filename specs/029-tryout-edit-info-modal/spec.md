# Feature Specification: Consolidate Tryout Edit Into Single SUPERADMIN Modal

**Feature Branch**: `029-tryout-edit-info-modal`
**Created**: 2026-12-26
**Status**: In Progress

## 1. Purpose & Goals
On Admin Dashboard `Tryout Applications & Scorecard` (`/admin/dashboard?tab=applications`), declutter the `Candidate / Profile` column by removing the inline name-edit pencil icon and consolidating athlete contact/identity editing into a single `SUPERADMIN`-only action (`Chỉnh sửa thông tin`) inside the `Actions` overflow menu (`...`).

## 2. Functional & Security Requirements
1. **Backend (`PATCH /api/admin/tryouts/:id`)**:
   - Extend the existing tryout patch endpoint to accept `fullName` (required non-empty when provided), `phone` / `zalo`, `email` / `gmail` (basic email format validation when non-empty), and `instagram`.
   - Enforce `req.user.role === 'SUPERADMIN'` in both route and service for any identity/contact field (`fullName`, `name`, `phone`, `zalo`, `email`, `gmail`, `instagram`), returning HTTP `403` for `ADMIN`, `REF`, or other roles.
   - Trim whitespace on all fields before saving to PostgreSQL (`MemberApplication`), and when the application is already `APPROVED`, atomically sync `fullName`, `phone`/`zalo`, and `email`/`gmail` to the linked `Player`, linked `User` (`fullName`, `phoneNumber`, and safe conflict-free `email`), linked `TournamentCheckIn` (`playerId` + unlinked active matches, guarding `@@unique([tournamentId, phone])`), and linked `TournamentPlayer` (`linkedPlayerId` + unlinked active matches), invalidating `players`/`home`/`tournaments` and `userLookupCache`, and return the updated `MemberApplication` DTO.
2. **Frontend (`ApplicationsTab.tsx` & `EditTryoutInfoModal.tsx`)**:
   - Remove the inline pencil button and inline name editor from the `Candidate / Profile` column.
   - Add a `Chỉnh sửa thông tin` menu item (with `Pencil` icon, rendered exclusively for `SUPERADMIN`) inside the `...` overflow menu in the `Actions` column.
   - Open a compact single-layer Dark Glassmorphism (`rounded-2xl`) `EditTryoutInfoModal` with a 2-column form:
     - **Họ và tên (`*`)** (required, non-empty)
     - **Số điện thoại / Zalo**
     - **Email** (validated if non-empty; blocks save with clear error when invalid)
     - **Instagram** *(tùy chọn)*
   - Provide `Hủy` and `Lưu thay đổi` actions with loading state and clear success/error toast feedback, updating the target row immediately without a page reload.

## 3. Constraints
- **Zero Schema Change & Zero New Dependencies**: `prisma/schema.prisma` and `package.json` untouched; net code diff `≤ +95` lines.
- **Quality Gate**: `npx tsc --noEmit` (0 errors) and `npm run build` succeed.
