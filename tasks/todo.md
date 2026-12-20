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
