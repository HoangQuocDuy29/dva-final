# Implementation Plan: Update OG Banner Meta (`020-og-banner-meta`)

1. Verified `public/og-banner.jpg` exists (`1200×630` JPEG, 49KB), confirmed `public/og-banner.png` is removed, and audited `src/` + `server/` (zero dynamic `og:image` / `twitter:image` overrides).
2. Update `index.html` with `og:image="https://dva-volleyball-hanoi.com/og-banner.jpg"`, `og:image:type="image/jpeg"`, `og:image:width="1200"`, `og:image:height="630"`, `twitter:card="summary_large_image"`, and `twitter:image="https://dva-volleyball-hanoi.com/og-banner.jpg"`.
3. Keep favicon (`/logo.png`) and all UI logos untouched.
4. Run `npm run build` and verify `dist/index.html` + `dist/og-banner.jpg` cleanly with zero leftover `og-banner.png`.
