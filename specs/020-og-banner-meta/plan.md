# Implementation Plan: Update OG Banner Meta (`020-og-banner-meta`)

1. Verified `public/og-banner.png` exists (`1200×630` PNG) and audited `src/` + `server/` (zero dynamic `og:image` / `twitter:image` overrides).
2. Add Open Graph image metadata (`og:image`, `og:image:type`, `og:image:width`, `og:image:height`) and `twitter:image` in `index.html` pointing to `https://dva-volleyball-hanoi.com/og-banner.png` alongside existing `twitter:card="summary_large_image"`.
3. Leave favicon links (`/logo.png`) and all UI logos untouched.
4. Run `npm run build` and verify `dist/index.html` + `dist/og-banner.png` output cleanly.
