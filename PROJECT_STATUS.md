# PROJECT_STATUS – 02 BeautyDesk

**Status:** complete except the limitations below.

## Links
- Repo: https://github.com/ArmanGrigoryan/beautydesk (branch `main`)
- Live demo: https://beautydesk-pearl.vercel.app (Vercel Hobby + Neon free Postgres, eu-central-1)
- Demo logins (fake): `owner@beautydesk.demo` (owner), `sofie@beautydesk.demo` (stylist), password `demo1234`

## Architecture
Same proven foundation as 01 BarberFlow (Next.js 16, `[lang]` en/nl/fr, Prisma 7 + Neon Postgres, Auth.js credentials, Zod, PostgreSQL exclusion constraint against overlapping bookings), adapted to a beauty salon: `Treatment.requiredSkill` must be in `Stylist.skills`; availability and booking creation both enforce it on the server; the booking form only lists qualified stylists. Seed includes 42 historical demo bookings so the dashboard is not empty.

## Verified (actually run)
- `npx vitest run`: 18 passed (slot logic, skills filtering for manicure/facial, unqualified stylist rejected server-side, 150-min colour booking, overlap rejected, simultaneous-request race, cancel reopens, invalid input).
- Playwright e2e: 3 passed locally (manicure booked with the only nail-qualified stylist, unqualified stylists not shown, slot blocked, owner sees booking in admin, cancel reopens; admin redirect when signed out; EN/NL/FR homepages).
- Playwright e2e against the production URL: 3 passed on the final run. NOTE: the very first production run had 1 failure in the booking test (timeout on a visible-element check, most likely cold start right after deploy); it passed on two re-runs.
- `npm run build`, `npx tsc --noEmit`, `npx eslint src` clean; `node scripts/check-i18n.mjs` nl/fr match en.

## Known limitations
- No emails, no payments (simulated).
- Times stored as shop-local wall-clock in UTC columns (no DST handling).
- Rescheduling = cancel + rebook (no in-place reschedule UI). Customer notes per customer not implemented. Treatment categories are stored but not shown as filters. Utilization KPI not implemented (dashboard shows today, upcoming, demo revenue, cancellation rate, popular treatments).
- Gallery and FAQ pages from the brief are NOT built.
- Accessibility audit / Lighthouse not run; layouts not screenshot-reviewed.
- Demo and production share one Neon database; `npx prisma db seed` resets it.

## Next action
Project 03 (AutoShine).
