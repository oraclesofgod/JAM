# JAM — Delivery Roadmap

This roadmap governs delivery of Jomi’s Aura & Mart. Work is milestone-based: each milestone has a concrete output and a verification gate. The legacy `jam-commerce` repository and production Supabase data remain untouched unless a separately approved migration is required.

## Delivery principles
- Build mobile-first; validate phone, tablet and desktop layouts at every milestone.
- Treat iOS Safari as a first-class target, not a final patch.
- Keep the customer storefront and admin Control Room on one coherent design system.
- Use the supplied JAM logo assets without redrawing or altering the mark.
- Do not connect production credentials or change production data until the integration and security review is complete.
- No placeholder buttons or fake checkout/order flows in a milestone marked complete.

## Milestone 0 — Project foundation and brand assets
**Status:** Foundation committed; brand asset integration in progress.

Deliverables:
- Next.js / React / TypeScript project baseline.
- Static export baseline and CI workflow.
- Design tokens and accessible global layout.
- Supplied black and white JAM logo variants assigned to light and dark surfaces.
- Favicon, app icon and install metadata derived only from approved brand artwork.

Acceptance gate:
- Clean dependency install, lint, typecheck and production build pass.
- Logo is legible at header, footer and app-icon sizes; transparent padding is controlled.
- No old repository code, CSS, service worker or build output has been copied.

## Milestone 1 — Design system and responsive application shell
Deliverables:
- Final light and dark theme tokens, typography, spacing, surfaces, borders and motion rules.
- Responsive header, navigation, search entry, bag indicator and account entry.
- Shared page containers, buttons, form controls, dialogs, notices and empty/error states.
- Mobile navigation behavior and safe-area handling.

Acceptance gate:
- Layout verified at narrow mobile, large mobile, tablet and desktop widths.
- Keyboard focus, contrast, reduced-motion and touch target checks pass.
- Theme switching uses the correct supplied logo variant with no inversion/filter hacks.

## Milestone 2 — Storefront discovery
Deliverables:
- Homepage editorial sections and collection navigation.
- Shop/catalogue, category and collection listing pages.
- New arrivals, featured products and merchandising slots.
- Search/filter/sort interaction and loading, empty and error states.

Acceptance gate:
- All navigation paths work; no decorative controls masquerade as functional actions.
- Catalogue layouts remain usable with long product names and missing optional imagery.
- Initial content does not flash placeholder copy before real content is ready.

## Milestone 3 — Product experience
Deliverables:
- Product detail pages, image gallery, variants, availability and related products.
- Favourites / saved items.
- Product metadata, SEO and share previews.

Acceptance gate:
- Variant and availability selection updates the visible state correctly.
- Product links are stable and reload-safe.
- Images have responsive sizing, meaningful alt text and sensible fallbacks.

## Milestone 4 — Bag and checkout
Deliverables:
- Persistent shopping bag, quantity changes, remove/save actions and totals.
- Delivery address and delivery option capture.
- Payment provider integration selected after Nigeria-specific requirements are confirmed.
- Order confirmation and recoverable checkout error states.

Acceptance gate:
- Totals are calculated from trusted product/price data, not editable display values.
- Duplicate submissions are prevented and order creation is idempotent.
- Payment success is confirmed server-side before an order is marked paid.

## Milestone 5 — Customer accounts
Deliverables:
- Sign up, sign in, sign out and password recovery.
- Customer profile, avatar, saved addresses and order history.
- Account security and session lifecycle.

Acceptance gate:
- Customer A cannot read or modify Customer B’s profile, addresses or orders.
- Session persistence and recovery flows work on mobile Safari.
- No privileged key is shipped to the browser.

## Milestone 6 — JAM Control Room
Deliverables:
- Responsive admin dashboard and role-aware navigation.
- Product and category create/edit/archive workflows.
- Inventory adjustments and movement history.
- Order management, fulfilment, tracking and customer records.
- Newsletter/marketing audience management and operational metrics.

Acceptance gate:
- Admin layout works on phones without pinch-zoom or horizontal overflow.
- Every mutation is permission-checked and auditable.
- Destructive actions require confirmation; inventory changes are traceable.

## Milestone 7 — Supabase integration and security hardening
Deliverables:
- Read-only schema and migration audit before integration.
- Typed data access layer and environment separation.
- Row-level security review for every customer/admin table.
- Function grants, SECURITY DEFINER review, auth configuration and backup/rollback plan.

Acceptance gate:
- Automated authorization tests cover anonymous, customer and admin roles.
- No service-role key or other secret appears in client bundles or Git history.
- Production data remains unchanged until a reviewed migration is explicitly approved.

## Milestone 8 — Quality, iOS validation and release
Deliverables:
- Automated unit, integration, accessibility and browser tests.
- WebKit/Safari regression suite and real-device test protocol.
- Performance, image, metadata and installability checks.
- Deployment preview, monitoring, rollback plan and production cutover checklist.

Acceptance gate:
- Real iPhone Safari and Android Chrome test results recorded separately.
- HTML, CSS, JavaScript and media requests are verified independently.
- Critical flows pass on supported devices; no unresolved P0/P1 defects.
- User approves cutover before legacy site is retired.

## Execution tracking
Update this document at the end of each milestone with:
- status (not started / in progress / blocked / passed),
- commit or pull request links,
- test evidence,
- known defects and owner,
- explicit acceptance decision.

A milestone is not complete merely because code has been committed.
