# JAM — Jomi’s Aura & Mart

A clean, mobile-first storefront foundation for JAM.

## Stack
- Next.js App Router
- React 19
- TypeScript
- Static HTML export for deployment portability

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
Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_SUPABASE_URL` plus `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. The catalogue reads active categories, published products and their primary images from the existing JAM Supabase project through the public Data API. The publishable key is designed for browser use and is constrained by RLS. Never expose a Supabase secret/service-role key in client code. Add the same two variables to the deployment build environment before publishing.

## Architecture principles
- Keep the storefront independent from the legacy `jam-commerce` repository.
- Preserve the existing Supabase project and audit its schema, policies and functions before connecting.
- Keep customer and admin experiences responsive from mobile upward.
- Do not depend on a client-side service worker for first render.
- Validate real-device Safari and hosting reachability separately from browser rendering tests.
