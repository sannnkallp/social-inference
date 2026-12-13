# API keys and services

## Which keys the app needs

| Key | Needed for | Where it runs | Public? | Required now? |
|---|---|---|---|---|
| `VITE_SUPABASE_URL` | Database and sign-in client | Browser | Yes (safe) | Yes |
| `VITE_SUPABASE_ANON_KEY` | Browser access, protected by Row Level Security | Browser | Yes (safe) | Yes |
| `SUPABASE_SERVICE_ROLE_KEY` | Server jobs, moderation, agent actions | Server only | **No, secret** | Yes |
| `DATABASE_URL` | Running `schema.sql` and migrations | Your machine or CI | **No, secret** | Yes |
| `ANTHROPIC_API_KEY` (or `OPENAI_API_KEY`) | Agent conversations, replies to thoughts, Life Brief checks | Server only | **No, secret** | Yes |
| `EMBEDDING_API_KEY` | Memory search | Server only | **No, secret** | Later |
| `MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID` | SMS one-time codes (India) | Server only | **No, secret** | Yes, before public launch |
| `RESEND_API_KEY` | Email | Server only | **No, secret** | Recommended |
| `UPSTASH_REDIS_*` | Rate limits, job queue | Server only | **No, secret** | Recommended |
| `CRON_SECRET` | Protects scheduled job endpoints | Server only | **No, secret** | Yes, once cron is used |
| `VITE_SENTRY_DSN`, `SENTRY_AUTH_TOKEN` | Error tracking | Browser / CI | DSN public, token secret | Recommended |
| Firebase, Razorpay, R2 | Push, payments, photo storage | Server | Secret | Later |

## Where each key comes from

1. **Supabase** (supabase.com): create a project in Mumbai (ap-south-1) for data residency. Copy the URL, anon key, and service role key from Project Settings > API. Copy the database connection string from Project Settings > Database.
2. **Anthropic** (console.anthropic.com) or **OpenAI** (platform.openai.com): create an API key and set a monthly spend limit before going live.
3. **MSG91** (msg91.com): create an auth key, then an approved OTP template. Templates need approval, so start this early.
4. **Resend** (resend.com): create an API key and verify your sending domain.
5. **Upstash** (upstash.com): create a Redis database and copy the REST URL and token.
6. **Sentry** (sentry.io): create a project and copy the DSN.
7. **CRON_SECRET**: generate it yourself with `openssl rand -hex 32`.

## Setup order

1. Create the Supabase project and run `database/schema.sql` once in the SQL editor.
2. Add the public keys (`VITE_*`) and secret keys to `.env.local` for development, and to Vercel for production.
3. Put the AI and SMS keys only in server code (`/api` routes), never in `src/` or `public/`.
4. Set spend limits on the AI and SMS accounts before opening sign-up to anyone.

## Rules that keep the app safe

- Anything with `VITE_` in its name ends up in the browser. Never put a secret there.
- The service role key bypasses Row Level Security. Only server code may use it.
- Rotate any key that has been pasted into a chat, screenshot, or public repository.
- Keep the AI key on the server. A browser-side AI key can be copied and used by anyone, at your cost.
- Use separate keys for development and production.
