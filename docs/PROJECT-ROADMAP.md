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
Theme tokens, responsive navigation, reusable controls, page transitions, accessible focus states, reduced-motion support and mobile/tablet/desktop QA.

## Milestone 2: Storefront
Homepage, shop, collections, categories, search and product discovery.

## Milestone 3: Product experience
Product details, image galleries, variants, availability and favourites.

## Milestone 4: Shopping and checkout
Bag, delivery selection, payment integration and order confirmation.

## Milestone 5: Customer accounts
Registration, authentication, profile, addresses and order history.

## Milestone 6: JAM Control Room
Products, categories, stock, customers, orders, tracking, marketing and analytics.

## Milestone 7: Backend and security
Audit and integrate the existing Supabase project; review RLS, functions, roles and least-privilege access before launch.

## Milestone 8: Quality assurance and release
Real-device iOS Safari and Android testing, tablet/desktop QA, accessibility, performance, hosting and release checks.

## Delivery rule
A milestone is complete only when its code is committed, its acceptance checks pass, and remaining exceptions are explicitly recorded. Legacy `jam-commerce` remains untouched until the new experience passes release QA.
