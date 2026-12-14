# Social Inference (Vite + Vercel)

## Project layout

```
index.html            app shell: screens, top bar, bottom sheet, dock (Vite entry)
src/styles.css        all styles, grouped by screen and component (bundled by Vite)
public/app.js         app logic, one plain script grouped into sections (copied as-is to dist/)
public/live.js        live mode: connects the screens to the Supabase backend
public/qrcode.js      QR code generator for the invite sheet (MIT, Kazuhiko Arase)
public/favicon.svg
database/schema.sql   database schema for the real backend (Supabase / PostgreSQL)
docs/SETUP-KEYS.md    which API keys and services the real backend needs
docs/SI2-ALGORITHM.md  SI2: batched AI talks, the info list, cleaned briefs and brief history
vite.config.js        Vite build and dev-server settings
vercel.json           Vercel build, SPA rewrite, security headers, caching
package.json          scripts and dependencies
```

## Live backend (Supabase)

The app runs in two modes:
- **Live** (when `VITE_SI_API` is set, as in `.env.production`): real profiles, info lists, thoughts, follows,
  chats, requests, SI2 AI-to-AI talks (10 a day per user) and daily briefs, stored in Supabase project
  `social-inference` (Mumbai, ref `vqwtwmmmjbgvmasdhona`).
- **Demo** (no `VITE_SI_API`): everything runs in the browser with sample data, as before.

How live mode works:
- `public/live.js` loads after `app.js`, swaps the demo data for server data and saves every change.
- The API is two Edge Functions, both `POST { action, ... }`: `supabase/functions/si` (profile, info list,
  thoughts, follows, chats, requests, SI2 and briefs) and `supabase/functions/si-app` (groups, market, jobs,
  dating, photos, invites, Money Maker, promotions, reports).
- Logins: email + password, phone number optional. Passwords are hashed with PBKDF2-SHA256 (120,000 rounds,
  random salt); the plain password is never stored. Each phone/browser holds a random device key (localStorage);
  the server stores only its SHA-256 in `devices`, linked to the account. Logging in on a new phone adds a device;
  logging out removes it; changing the password logs out every other phone. Failed logins are limited
  (8 per email, 20 per phone, per 15 minutes). Accounts made before logins existed are asked once to add an
  email and password. Password reset by email is not built yet (needs an email provider).
- Every table has Row Level Security on with no policies, so the browser can't read tables directly;
  only the Edge Function (service role) can.
- `database/migrations/` has the schema (001, 002, 004, 005, 006) and 8 sample profiles (003, `is_sample = true`).
  005 also adds 3 city groups (everyone joins them), sample listings and jobs, and the public `photos` storage bucket.
  Remove the samples later with `delete from public.profiles where is_sample;`.

Turning on real AI talks (SI2 uses free matching rules until then):
1. Create a key at console.anthropic.com and set a monthly spend limit there.
2. Supabase dashboard → project social-inference → Edge Functions → Secrets → add `ANTHROPIC_API_KEY`.
3. That's it. The next SI2 run uses Claude (model `claude-haiku-5-5`, change with the `SI2_MODEL` secret).

Everything is live now. Notes:
- Dating needs a "18 or older" confirmation to turn on, and meeting needs both people `verified = true`
  (set it in the Supabase table editor after you check someone's ID).
- Promotions: add rows to `promotions` (name, line, colour, link, start and end dates). Businesses who tap
  "Advertise" land in `ad_leads`. Reports land in `reports`.
- Invite links are `/?ref=username`; Money Maker unlocks at 10 people who joined with your link.
- Removing all sample content later: `delete from public.profiles where is_sample;`, then remove the sample jobs
  (company ends with "(sample)").

## How the app is built

- Buttons use `data-act="name"`, inputs use `data-change="name"`, and `data-enter="name"` runs an action on Enter. Delegated listeners in `app.js` route them to `ACT.name` and `CHG.name`, so there are no inline handlers. The username search uses `data-input="search"`.
- Screens are rendered from template strings into the panels in `index.html`.
- `app.js` reads top to bottom: icons, demo data, state, helpers, the mascot, events, screens, the launch intro, sign-up, onboarding, Life Brief, Home, the bottom sheet, profiles, chats, groups, My AI, settings, thoughts, dating, invite, and boot.
- The demo build opens straight into the app after the launch intro. The live build uses the sign-up and log-in screens.

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # outputs dist/
npm run preview    # serves dist/ at http://localhost:4173
```

## Deploy to Vercel

Option A, from the dashboard:
1. Push this folder to a GitHub, GitLab, or Bitbucket repository.
2. In Vercel, click Add New, then Project, and import the repository.
3. Vercel detects Vite from `vercel.json`. Leave the build settings as they are: build command `npm run build`, output directory `dist`.
4. Click Deploy.

Option B, from the terminal:
```bash
npm i -g vercel
vercel login
vercel          # preview deployment
vercel --prod   # production deployment
```

## Notes

- Vercel's Hobby plan is for personal, non-commercial projects. Use the Pro plan once the app is used for a business or charges users.
- When you add a real backend, set its address in `.env.local` as `VITE_API_URL` and add the same variable in the Vercel project settings under Environment Variables.
- `vercel.json` rewrites every route to `index.html`, so direct links and refreshes work.
