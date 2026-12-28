# JAM M7 — Backend security audit

**Project:** `fbidnisbrbvgdzsdtkdl` (`jam-commerce`)  
**Region:** `eu-west-1`  
**Audit date:** 2026-12-28  
**Migration applied:** `20261228130309_harden_public_api_permissions`

## Implemented

- Confirmed all 17 tables in the exposed `public` schema have Row Level Security enabled.
- Removed all direct table write grants from `anon`.
- Limited anonymous table reads to `categories`, `products`, `product_images`, and `storefront_settings`.
- Reduced authenticated write grants to the application operations currently used: customer profile updates, customer-owned addresses/consents/wishlists, product create/update, and campaign draft creation.
- Retained RLS as the row-level authorization boundary for customer ownership and admin membership.
- Moved the admin-membership predicate to `private.is_jam_admin()`, outside the exposed API schema, and updated dependent policies and the tracking RPC.
- Revoked direct API execution of the privileged customer-profile and inventory trigger functions.
- Retained the order-tracking RPC for authenticated clients because the current Control Room calls it; its function body checks admin membership before changing any order. A non-admin invocation was tested and rejected.
- Hardened PostgreSQL default privileges for objects created by `postgres` in `public`: future tables/sequences are not automatically writable by `anon` or `authenticated`, and future functions do not receive blanket public execution.
- Re-ran Supabase security checks after the migration.

## Verification results

- Anonymous write grants on public tables: **0**.
- Anonymous SELECT grants: **4 storefront tables only**.
- RLS-disabled public tables: **0**.
- Public policies still referencing the old exposed admin helper: **0**.
- Trigger-function execution by `anon` and `authenticated`: **denied**.
- Private admin helper: executable by `authenticated` and `service_role`, not `anon`.
- Order-tracking RPC: not executable by `anon`; authenticated execution remains protected by an in-function admin-membership check.
- Security advisor findings reduced from 3 anonymous SECURITY DEFINER findings + 4 authenticated SECURITY DEFINER findings + password-protection warning to **one intentional authenticated SECURITY DEFINER RPC warning and the password-protection warning**.

## Outstanding before M7 can be fully accepted

1. Enable Supabase Leaked Password Protection in Authentication security settings.
2. Decide whether the order-tracking RPC should remain client-callable with its verified admin gate or move behind a dedicated server-side function.
3. Audit Supabase Auth redirect URLs, email confirmation/recovery delivery and sender configuration.
4. Deploy and review the required Edge Functions. The project currently reports **zero deployed Edge Functions**; no secure checkout, Paystack verification/webhook handler, or Resend delivery/webhook handler is deployed.
5. Verify secret storage in Supabase function secrets without exposing secret values to the browser or repository.
6. Complete negative/positive RLS tests with real customer and admin sessions, plus Storage policy review if JAM adds customer/product uploads.

## Important scope note

This migration changes permissions only; it does not delete or rewrite customer, order, product, inventory, or marketing data. Checkout/payment and email delivery are not declared production-ready by this security milestone.
