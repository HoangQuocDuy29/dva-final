# Plan 034 — Schedule Stage Deep-Link & Auto-Scroll

## Files (≤ +60 net lines)
1. `src/App.tsx`: Add `/tournaments/:slug/:subView/:stage` route and guard `ScrollToTop` so switching filters within the same tournament schedule does not reset scroll position.
2. `src/pages/TournamentsPage.tsx`: Extract `stage` from `useParams` and pass `stageParam={stage}` into `TournamentScheduleView`.
3. `src/components/tournaments/TournamentScheduleView.tsx`:
   - Parse `:stage` / `location.hash` and `?court=` into `stageFilter` / `courtFilter`.
   - Sync filter clicks to URL using `navigate(..., { replace: true })`.
   - Add `id="stage-group-stage"`, `id="stage-qf"`, `id="stage-sf"`, `id="stage-finals"` with `scroll-mt-28`, and auto-scroll smoothly when arriving via a stage deep-link.
   - Add compact `Copy Link` button beside the stage filter bar with `Đã copy link!` feedback.
