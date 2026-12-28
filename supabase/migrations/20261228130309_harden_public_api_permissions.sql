create schema if not exists private authorization postgres;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

create or replace function private.is_jam_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.admin_users
    where user_id = (select auth.uid())
  );
$function$;

revoke all on function private.is_jam_admin() from public, anon, authenticated;
grant execute on function private.is_jam_admin() to authenticated, service_role;

do $migration$
declare
  policy_row record;
  using_clause text;
  check_clause text;
  function_definition text;
begin
  for policy_row in
    select schemaname, tablename, policyname, qual, with_check
    from pg_policies
    where schemaname = 'public'
      and (coalesce(qual, '') like '%is_jam_admin()%'
        or coalesce(with_check, '') like '%is_jam_admin()%')
  loop
    using_clause := case
      when policy_row.qual is null then ''
      else ' using (' || replace(policy_row.qual, 'is_jam_admin()', 'private.is_jam_admin()') || ')'
    end;
    check_clause := case
      when policy_row.with_check is null then ''
      else ' with check (' || replace(policy_row.with_check, 'is_jam_admin()', 'private.is_jam_admin()') || ')'
    end;
    execute format(
      'alter policy %I on %I.%I%s%s',
      policy_row.policyname, policy_row.schemaname, policy_row.tablename,
      using_clause, check_clause
    );
  end loop;

  function_definition := pg_get_functiondef(
    'public.admin_update_order_tracking(uuid,text,text,text,text,date,text,text,text,boolean,text)'::regprocedure
  );
  function_definition := replace(function_definition, 'public.is_jam_admin()', 'private.is_jam_admin()');
  execute function_definition;
end;
$migration$;

alter policy "Public can read active categories"
  on public.categories using (is_active);
alter policy "Public can read published products"
  on public.products using (is_published);
alter policy "Public can read images of published products"
  on public.product_images using (
    exists (
      select 1 from public.products p
      where p.id = product_images.product_id and p.is_published
    )
  );
alter policy "Public read public storefront settings"
  on public.storefront_settings using (is_public = true);

revoke all on all tables in schema public from anon, authenticated;
grant select on all tables in schema public to authenticated;
grant select on public.categories, public.products, public.product_images, public.storefront_settings to anon;

grant select, update on public.customer_profiles to authenticated;
grant select, insert, update, delete on public.customer_addresses to authenticated;
grant select, insert, update, delete on public.marketing_consents to authenticated;
grant select, insert, update, delete on public.wishlist_items to authenticated;
grant select, insert, update on public.products to authenticated;
grant select, insert on public.marketing_campaigns to authenticated;

revoke all on all sequences in schema public from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;
alter default privileges for role postgres
  revoke execute on functions from public;
alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated;

revoke all on function public.handle_new_customer() from public, anon, authenticated;
revoke all on function public.record_inventory_movement() from public, anon, authenticated;
revoke all on function public.is_jam_admin() from public, anon, authenticated;
revoke execute on function public.admin_update_order_tracking(uuid,text,text,text,text,date,text,text,text,boolean,text)
  from public, anon;
grant execute on function public.admin_update_order_tracking(uuid,text,text,text,text,date,text,text,text,boolean,text)
  to authenticated, service_role;
