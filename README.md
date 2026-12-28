# JAM — Jomi’s Aura & Mart

Premium, mobile-first JAM storefront.

## Stack
- Vite 5
- React 18.3
- TypeScript
- React Router 6
- Supabase public Data API and Auth
- Vercel static hosting with SPA route fallback

## Local development
```bash
npm install
npm run dev
```

## Quality checks
```bash
npm run lint
npm run typecheck
npm run build
```

## Environment
Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. The publishable key is browser-safe and constrained by Supabase RLS. Never expose a service-role/secret key in browser code.

The Vite configuration temporarily accepts the existing `NEXT_PUBLIC_SUPABASE_*` deployment variables as a compatibility bridge, so the current Vercel environment does not need to be replaced during this migration.

## Hosting
Vercel serves the Vite build from `dist/` and rewrites application routes to `index.html` for React Router. The app remains a static client application; payment initialization, verification and email delivery must stay in audited server-side Supabase Edge Functions.

## Migration safeguards
- The existing JAM Supabase project, data, RLS policies and migration history are retained.
- The legacy `jam-commerce` repository is untouched.
- Existing storefront, customer account, bag, favourites, checkout foundation and Control Room components are retained.
- Product detail pages now resolve from the live catalogue at runtime instead of depending on Next.js build-time static route generation.

## Supabase Edge Function configuration

The payment and marketing functions run on Supabase Edge Functions. Keep provider credentials in **Supabase → Edge Functions → Secrets** only; never put them in Vite variables, browser code, GitHub, or the public Vercel environment.

Required private function secrets:

| Secret | Purpose |
| --- | --- |
| `PAYSTACK_SECRET_KEY` | Initialize and verify Paystack transactions; verify webhook signatures |
| `JAM_SITE_URL` | Canonical storefront origin and Paystack callback base URL |
| `JAM_ALLOWED_ORIGINS` | Comma-separated allowed browser origins |
| `RESEND_API_KEY` | Send opted-in marketing campaigns |
| `RESEND_FROM_EMAIL` | Verified sender, for example `JAM <updates@your-verified-domain>` |
| `JAM_UNSUBSCRIBE_SECRET` | Private HMAC secret used to sign unsubscribe tokens |

Supabase injects its project URL and server API credentials into Edge Functions. The functions support the platform's `SUPABASE_SECRET_KEYS` / `SUPABASE_PUBLISHABLE_KEYS` variables and legacy service-role/anon variables.

Configure the Paystack webhook URL as:

`https://fbidnisbrbvgdzsdtkdl.supabase.co/functions/v1/paystack-webhook`

Delivery fees and estimated delivery windows are configured per Nigerian state in **Control Room → Delivery**. All seeded states start disabled; enable a state only after setting its real fee and delivery window. Checkout reads the enabled rate on the server. The `jam-expire-stale-checkouts` Postgres Cron job runs every five minutes and releases stock held by unpaid checkouts after their 30-minute reservation window.

Marketing sends only to customer records with explicit active email consent. Every campaign email includes a signed unsubscribe link and one-click unsubscribe headers. Campaign sends are initiated manually from Control Room.

**Go-live gates:** configure the private secrets above, set actual inventory counts in Control Room, verify the sender domain in Resend, configure the Paystack webhook, and complete a real low-value Paystack test transaction before enabling production checkout.

A verified Paystack payment also triggers an idempotent transactional order-confirmation email through Resend when the private sender credentials are configured. This service email is separate from marketing consent and is recorded against the order.

Customer-visible tracking updates can also trigger transactional Resend notifications. Updates marked staff-only remain internal and do not send customer email.
