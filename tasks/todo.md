# Register form: three steps, Tanzania defaults (2026-12-20)

- [x] Split `src/features/auth/register-page.tsx` into Account → Contact → Plan, each step checked on Continue
- [x] Stop asking for country, time zone, language and postcode; send Tanzania, Africa/Dar_es_Salaam and the platform's default language
- [x] Phone typed the local way (0712 345 678), sent as 255712345678 (`normalizePhone` from billing)
- [x] A field the server refuses (e.g. email already taken) reopens its step with the message on the field
- [x] `npm run check` (lint, build, 65 tests) and a headless-browser run of the whole flow with the final POST mocked
- [x] Deployed to the VPS (`/home/ipab-smartsms/spa`) 2026-12-20; previous page kept at `/root/smartsms-spa-index.prev.html`, old assets left in place

## Review

- Front end only; the backend's rules are unchanged and still receive every field they require.
- Not tested: a real sign-up against a backend (the POST was mocked so no account or email was created).
- The local backend answers "sign-up isn't open where you are" for 127.0.0.1, so the browser run forced `allowed: true`.

# Composer preview in a realistic iPhone (2026-12-26)

- [x] Phone colour tokens in `src/index.css` (bezel, screen, bubble, bubble ink, meta), light and dark
- [x] iPhone shell in `src/features/compose/preview.tsx`: bezel, side buttons, Dynamic Island, status bar, home indicator
- [x] Messages header (centred avatar and sender), caption, iOS bubble, decorative input bar; thread scrolls inside the screen
- [x] `npm run check`
- [x] Browser screenshots: SMS short/long/tag, placeholders, voice, dark theme
- [x] Deployed to the VPS (`/home/ipab-smartsms/spa`) 2026-12-26 from commit 55dd459, built in a clean checkout; previous page kept at `/root/smartsms-spa-index.prev.html`, old assets left in place

## Review

- Only the Preview card changed (`preview.tsx`, six phone tokens in `index.css`); Summary, props and hooks are as before.
- The phone is sized by height (`clamp(26rem, 100dvh - 27rem, 33rem)`) so the Summary stays in view under the sticky column on short windows.
- Checked in a temporary harness page (removed afterwards) rendering `ComposerPreview` alone in every state, light and dark. Not checked inside the signed-in composer page: the local backend (port 8130) was not running.

# iPAB colours on the dashboard cards (2026-12-26)

- [x] Balance card in iPAB blue with the logo's rings (`hero-panel`), plan card with a brand wash (`tint-panel`)
- [x] Delivery card: brand figure and gradient bar; stat figures as tinted tiles with a colour marker
- [x] `npm run check` and screenshots, light and dark

## Review

- Customer dashboard only (`dashboard-page.tsx`, `delivery-card.tsx`, two panel utilities and two hero tokens in `index.css`); the admin dashboard and the chart are as before.
- Checked on a temporary harness page with made-up figures (removed afterwards), light and dark. Not committed, not deployed.
