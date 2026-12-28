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
Copy `.env.example` to `.env.local` when Supabase integration is introduced. Only browser-safe public keys may use the `NEXT_PUBLIC_` prefix. Never expose a Supabase service-role key in client code.

## Architecture principles
- Keep the storefront independent from the legacy `jam-commerce` repository.
- Preserve the existing Supabase project and audit its schema, policies and functions before connecting.
- Keep customer and admin experiences responsive from mobile upward.
- Do not depend on a client-side service worker for first render.
- Validate real-device Safari and hosting reachability separately from browser rendering tests.
