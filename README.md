# BeautyDesk – beauty salon booking demo

A demo beauty salon website with online booking and a staff admin area. **Fictional business, demo data only.**
Languages: English (default), Dutch, French (`/en`, `/nl`, `/fr`).

## What it does
- **Customer:** browse treatments and stylists, pick a treatment (hair, nails, skin, brows), a stylist or "any qualified stylist", a date and a free time slot. **Only stylists with the required skill are offered**, both in the UI and on the server, then confirm. A private link lets the customer view or cancel the booking.
- **Staff admin (`/en/admin`):** dashboard (today, upcoming, revenue from demo data, cancellation rate, service popularity), day/week calendar, bookings with search/filter and status changes, services, stylist working hours/breaks/time off (owner), customers (owner), activity history (owner). Stylists only see their own appointments.
- **No double booking:** availability is re-checked on the server, and a PostgreSQL exclusion constraint (`booking_no_overlap`) makes overlapping bookings for one stylist impossible even under simultaneous requests.

## Cancellation and rescheduling policy (demo)
Customers can cancel free of charge with their private link. To reschedule, cancel and book a new time. (Policy text is demo content.)

## Stack
Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · PostgreSQL + Prisma 7 · Auth.js (credentials) · Zod · Vitest · Playwright

## Setup
```bash
npm install
cp .env.example .env        # fill DATABASE_URL, DIRECT_URL, AUTH_SECRET
npx prisma migrate deploy   # create tables
npx prisma db seed          # demo data (this also RESETS the database)
npm run dev
```
Local PostgreSQL option: `docker run -e POSTGRES_PASSWORD=pw -p 5432:5432 postgres:16`, then use `postgresql://postgres:pw@localhost:5432/postgres` for both URLs.

Demo logins (fake accounts, password `demo1234`): `owner@beautydesk.demo` (owner), `sofie@beautydesk.demo` (stylist).

**Reset the demo:** `npm run db:seed` wipes bookings, customers and users and recreates the demo data.

## Tests
```bash
npm test                    # unit + integration tests (integration tests use the database in .env)
npm run build && npx playwright test   # end-to-end demo workflow
node scripts/check-i18n.mjs # EN/NL/FR dictionaries have identical keys
```

## Deployment (free tier)
Vercel (Hobby) + Neon (free Postgres). Set `DATABASE_URL` (pooled), `DIRECT_URL`, `AUTH_SECRET`, `AUTH_TRUST_HOST=true`, `NEXT_PUBLIC_SITE_URL` in the Vercel project settings, then deploy.

## SEO and privacy notes
Public pages have unique titles/descriptions, canonical + hreflang, Open Graph, `sitemap.xml`, `robots.txt` and Schema.org JSON-LD (no invented address, rating or phone). Admin, login, booking-token and lookup pages are `noindex`, disallowed in robots and excluded from the sitemap. Technical SEO does not guarantee rankings.
Only name, email and optional phone are collected. The privacy page is a placeholder to replace before real use.

## Simulated / simplified
- No emails are sent (the confirmation page shows the private link).
- No payments.
- One shop timezone: times are stored as shop-local wall-clock values (UTC instants), so there is no DST handling.
- Stylist photos are generated initials, not real photos.
