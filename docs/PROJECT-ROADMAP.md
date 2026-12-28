# JAM — delivery roadmap

## Milestone 0: Foundation and brand integration
- [x] Independent repository and main branch
- [x] Next.js App Router, React and TypeScript baseline
- [x] Static export configuration for portable hosting
- [x] Mobile-first storefront shell and initial design tokens
- [x] CI workflow for lint, typecheck and production build
- [x] Black and white transparent JAM marks in the public asset directory
- [x] Brand asset usage rules and project delivery roadmap
- [x] Execute CI and verify lint, TypeScript and production static build (GitHub Actions passed)

## Milestone 1: Design system and application shell

### Implemented
- [x] Central light/dark design tokens with persistent user theme selection
- [x] Correct black/white JAM mark switching for light/dark surfaces
- [x] Shared application shell with sticky desktop header
- [x] Mobile bottom navigation with safe-area spacing
- [x] Reusable accessible button primitive with solid, outline and quiet variants
- [x] Keyboard skip link, visible focus states and reduced-motion support
- [x] Responsive layout breakpoints and theme-aware component surfaces
- [x] GitHub Actions lint, TypeScript and static production build passed

### Remaining acceptance checks
- [ ] Physical iOS Safari visual and interaction QA
- [ ] Physical Android visual and interaction QA
- [ ] Tablet and desktop viewport review
- [ ] Final logo asset fidelity check against original supplied masters

Implementation is committed. Do not mark M1 fully accepted until the remaining device and brand-fidelity checks pass.

## Milestone 2: Storefront

### Implemented
- [x] Shop catalogue route with responsive product grid
- [x] Live category and published-product retrieval from the existing JAM Supabase project
- [x] Product images resolved from the existing product_images records
- [x] Search by product name, brand, category and short description
- [x] Category filters and product sorting (featured, name, price)
- [x] Collection directory and six static-hosting-safe category routes
- [x] Stock availability labels and NGN price formatting
- [x] Homepage discovery cards linked to real collection routes
- [x] Shared navigation connected to collection and search routes
- [x] Browser-safe environment template; no service-role key in frontend
- [x] GitHub Actions lint, TypeScript and static production build passed

### Acceptance checks
- [ ] Configure deployment environment with Supabase URL and publishable key
- [ ] Verify public Data API access on the deployed static site
- [ ] Review product images and real stock/pricing accuracy with JAM owner
- [ ] Test search, filters and navigation on iOS Safari and Android

The catalogue uses live published product records; products with zero stock are marked unavailable rather than presented as purchasable. Existing sample/illustrative imagery and seeded products should be reviewed before launch.


## Milestone 3: Product experience

### Implemented
- [x] Static product detail routes generated from published JAM catalogue records at build time
- [x] Product detail layout with description, brand/category, live price and stock availability
- [x] Product image gallery with thumbnail selection and enlarged image view
- [x] Quantity selection constrained by current catalogue stock
- [x] Add-to-bag interaction with persistent browser cart state
- [x] Live bag count in the shared site header
- [x] Bag page with quantity updates, removal and subtotal
- [x] Favourites saved locally with dedicated favourites page
- [x] Product cards link to details and expose save controls
- [x] Favourites and Shop routes accessible from desktop and mobile navigation
- [x] Product detail and bag layouts responsive across narrow and wide screens

### Acceptance checks
- [ ] Confirm static build generates a detail route for every published product
- [ ] Confirm product image galleries contain the expected images
- [ ] Test cart and favourites persistence after reload and route changes
- [ ] Test stock limits and unavailable-product behaviour
- [ ] Physical iOS Safari and Android interaction QA

### Scope boundary
The bag and favourites currently persist in the visitor's browser. Checkout is intentionally disabled until M4 implements verified inventory validation, delivery and payment. Favourites are not yet synchronised to customer accounts; account sync belongs in M5.

**Build configuration note (2026-12-28):** CI lint, typecheck and static build pass. However, the latest GitHub Actions logs show both `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are empty. The build therefore used the known-product-slug fallback rather than fetching the live product list. Product detail pages will be populated only when both values are present in the build environment. M3 is implemented but live-catalogue generation and device acceptance remain pending.



## Milestone 4: Shopping and checkout
Bag, delivery selection, payment integration and order confirmation.

## Milestone 5: Customer accounts

### Implemented
- [x] Customer registration and email/password sign-in using Supabase Auth
- [x] Sign-out and browser-persisted auth session
- [x] Refresh expiring access tokens before protected Data API requests
- [x] Customer profile read and update through owner-scoped RLS
- [x] Saved Nigerian delivery addresses, including default-address selection
- [x] Customer order history with payment and fulfilment status
- [x] Account entry points in desktop navigation and mobile dock
- [x] Responsive account dashboard, sign-in and registration screens

### Acceptance checks / dependencies
- [ ] Configure Supabase Auth Site URL and redirect URLs for the final JAM domain
- [ ] Confirm email confirmation and password reset settings / SMTP delivery
- [ ] Verify signup profile trigger creates the matching customer_profiles row
- [ ] Exercise sign-up, email confirmation, sign-in, refresh, sign-out and password recovery
- [ ] Verify address default handling and profile updates under authenticated RLS
- [ ] End-to-end test order history with a real verified order
- [ ] Physical iOS Safari and Android account QA

### Scope boundary
Customer authentication and account data use the existing Supabase project and its current owner-scoped RLS policies. Guest checkout remains supported by the M4 interface. Favourite synchronisation across devices requires a dedicated customer-favourites table and RLS policy; the current favourites remain browser-local until that migration is reviewed and applied.


## Milestone 6: JAM Control Room

### Implemented
- [x] Admin-only Control Room route gated by existing admin_users membership
- [x] Live overview metrics for products, orders, customers and paid order value
- [x] Product create/edit, price, descriptions, category, stock and publish/feature controls
- [x] Order list and customer-visible tracking updates through the existing admin RPC
- [x] Customer directory with contact details
- [x] Inventory adjustments with inventory movement records
- [x] Email-consent subscriber count and newsletter campaign draft creation/listing; sending remains disabled until a provider is configured
- [x] Responsive mobile, tablet and desktop layouts

### Acceptance checks / dependencies
- [ ] Test using the authorised JAM admin account on the deployed site
- [ ] Verify product create/edit/publish against the live storefront
- [ ] Verify stock adjustments create matching inventory movement rows
- [ ] Verify tracking events appear in customer order history
- [ ] Confirm customer directory access is restricted to admin role
- [ ] Configure an email provider before enabling campaign sending
- [ ] Add customer address and internal-note detail views; complete category administration
- [ ] Physical iOS Safari, Android, tablet and desktop QA

### Scope boundary
The Control Room uses existing admin_users membership and existing RLS policies; no database schema changes, role grants or service-role credentials were introduced. Product removal is intentionally not exposed as a destructive delete. Product media uploads, campaign delivery, refunds and advanced analytics remain outside this first operational surface. Customer address and note detail views, plus full category administration, remain follow-up work.

## Milestone 7: Backend and security
Audit and integrate the existing Supabase project; review RLS, functions, roles and least-privilege access before launch.

## Milestone 8: Quality assurance and release
Real-device iOS Safari and Android testing, tablet/desktop QA, accessibility, performance, hosting and release checks.

## Delivery rule
A milestone is complete only when its code is committed, its acceptance checks pass, and remaining exceptions are explicitly recorded. Legacy `jam-commerce` remains untouched until the new experience passes release QA.
