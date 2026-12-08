# LeanTrack

A mobile-first tracker for a 12-week fat-loss and body-recomposition program: workouts, daily weight and waist, with a rewards game (XP, coins, levels, badges, a character that gets fitter, and a shop) that pays most for actually working out. No account, no photos, no food tracking. Everything is saved on your phone.

**Live app:** https://steiner007.github.io/leantrack-fitness/

Built with React, TypeScript, Vite, Tailwind CSS and Recharts. Installable as a home-screen app (PWA).

## What it does

| Area | Details |
| --- | --- |
| Dashboard | Program week/day and phase, level/XP/coins, today's workout, latest weight, change from start, 7-day average, waist, water, steps, streak, progress summary |
| Workouts | Preloaded Mon–Sun routine; per-set weight/reps and checkboxes; rest timer; last performance; personal-best flag; instructions; add/substitute exercises; notes; editable schedule that never alters logged history |
| Weight | One-tap daily entry, lb or kg, edit any past date, 7-day rolling average, weekly/monthly trend, projection toward goal |
| Rewards | XP and coins from workouts (most), sets, PRs, streaks, perfect weeks, weigh-ins, waist, steps, water, check-ins; levels; 6 body stages for the avatar; 17 badges; coin shop for outfits and gear. Calculated from your history, so edits and deletions stay consistent |
| Progress | Weight, body and training views over 7 days, 30 days, 12 weeks, all time |
| Program | Three phases (weeks 1–4, 5–8, 9–12), weekly check-in |
| Calendar | Workout, weight and waist markers; tap a day to view and edit everything |
| Data | JSON backup, delete all data |

Deliberate limits:

- **Data lives on this phone only** (browser IndexedDB). It doesn't sync to other devices. Deleting the home-screen app or clearing Safari website data erases it, so use Profile → Back up data now and then.
- **No body-fat estimates.**
- **Reminders are in-app only** (shown on Home when due); no push notifications.

## Install on your iPhone

Open the live link in **Chrome** → tap the **Share** icon in the address bar → **Add to Home Screen** (Safari works too: Share → Add to Home Screen; needs iOS 16.4+ for Chrome). It gets the LeanTrack icon and opens full screen. Adding it to the home screen also keeps Safari from clearing its saved data.

## Run it locally

Requires Node 20+.

```bash
npm install
npm run dev
```

## Deployment (GitHub Pages)

`.github/workflows/pages.yml` runs the tests, builds the app for `/leantrack-fitness/`, and publishes it on every push to `main` (live about 2 minutes later).

One-time setup: repo **Settings → Pages → Build and deployment → Source: GitHub Actions**.

`npm run build:artifact` produces a separate build that runs as a Claude artifact.

## Tests

```bash
npm test                                # calculations
npm run build && npm run test:smoke     # end-to-end in a real browser (needs Chrome)
```

- `tests/calc.test.ts`: timezone-safe dates, 7-day average, trend and projection, program week/phase, streaks, personal bests, starting weights and the seeded routine.
- `tests/rewards.test.ts`: levels, body stages, workout vs habit payouts, PRs, streaks and perfect weeks, weekly limits, purchases, and edits.
- `scripts/smoke.mjs`: drives the built app at phone size through navigation, weight, workouts, schedule edits vs history, rewards, level-ups, the shop, measurements, calendar, charts, profile, check-in, reminders, backup, PWA files, layout and data deletion. `SMOKE_TARGET=artifact` runs it against the Claude-artifact build.

## Maintenance

- **Change what rewards pay, levels, badges or shop items:** `src/lib/rewards.ts`.
- **Change the default routine or targets:** `src/lib/seed.ts` (new installs only; existing data is edited in the app).
- **Update dependencies:** `npm update`, then the tests.

This app is a tracking tool, not medical advice. Calorie and macro targets are editable starting estimates.
