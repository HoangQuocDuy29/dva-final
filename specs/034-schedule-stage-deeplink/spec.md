# Spec 034 — Schedule Stage Deep-Link (`/schedule/:stage`) & Auto-Scroll

## Goal
Enable shareable stage URLs on `/tournaments/:slug/schedule` with Zero Schema Change, Zero New Dependency, and ≤ +60 net lines of application code:

1. **URL Sync on Filter Selection:** Clicking stage filters updates the URL seamlessly via `navigate(..., { replace: true })` without reload or scroll jump:
   - `All Matches` → `/tournaments/:slug/schedule`
   - `Group Stage` → `/tournaments/:slug/schedule/group-stage`
   - `Quarterfinals (QF)` → `/tournaments/:slug/schedule/qf` (also accepts `quarterfinals`)
   - `Semifinals (SF)` → `/tournaments/:slug/schedule/sf` (also accepts `semifinals`)
   - `Finals` → `/tournaments/:slug/schedule/finals` (also accepts `final`)
   - Optional `?court=A` / `?court=B` sync when filtering by Court A / Court B, plus a compact `Copy Link` button showing `Đã copy link!`.
2. **Deep-Link Hydration & Auto-Scroll:** Opening a URL with `:stage` or `#group-stage` / `#qf` / `#sf` / `#finals` activates the matching stage filter and smoothly scrolls to `#stage-<slug>` with `scroll-mt-28` so the fixed Navbar does not obscure the heading. Empty stages degrade gracefully with no 404 or crash.
