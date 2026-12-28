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
