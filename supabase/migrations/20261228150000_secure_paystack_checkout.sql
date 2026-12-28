-- Secure, idempotent checkout with stock reservation and payment reconciliation.
alter table public.orders
  add column if not exists payment_provider text,
  add column if not exists payment_provider_reference text,
  add column if not exists payment_verified_at timestamptz,
  add column if not exists checkout_idempotency_key text,
  add column if not exists checkout_expires_at timestamptz,
  add column if not exists stock_released_at timestamptz;

create unique index if not exists orders_checkout_idempotency_key_uidx
  on public.orders (checkout_idempotency_key)
  where checkout_idempotency_key is not null;

create unique index if not exists orders_payment_provider_reference_uidx
  on public.orders (payment_provider_reference)
  where payment_provider_reference is not null;

create or replace function public.record_inventory_movement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_reason text;
begin
  if tg_op = 'INSERT' then
    if new.stock_quantity <> 0 then
      insert into public.inventory_movements(product_id,product_name,sku,quantity_before,quantity_change,quantity_after,reason,created_by)
      values(new.id,new.name,new.sku,0,new.stock_quantity,new.stock_quantity,'opening_balance',(select auth.uid()));
    end if;
    return new;
  end if;

  if new.stock_quantity is distinct from old.stock_quantity then
    v_reason := coalesce(nullif(current_setting('jam.inventory_reason', true), ''), 'stock_adjustment');
    insert into public.inventory_movements(product_id,product_name,sku,quantity_before,quantity_change,quantity_after,reason,created_by)
    values(new.id,new.name,new.sku,old.stock_quantity,new.stock_quantity-old.stock_quantity,new.stock_quantity,v_reason,(select auth.uid()));
  end if;

  return new;
end;
$function$;

create or replace function public.create_pending_order(
  p_idempotency_key text,
  p_customer jsonb,
  p_shipping_address jsonb,
  p_delivery_note text,
  p_items jsonb,
  p_delivery_fee_kobo bigint default 0
)
returns table(order_id uuid, order_number text, payment_reference text, total_kobo bigint)
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_order_id uuid;
  v_order_number text;
  v_payment_reference text;
  v_customer_name text;
  v_customer_email text;
  v_customer_phone text;
  v_subtotal bigint := 0;
  v_total bigint;
  v_requested_count integer;
  v_found_count integer;
  v_item record;
begin
  if p_idempotency_key is null or length(trim(p_idempotency_key)) < 16 or length(p_idempotency_key) > 128 then
    raise exception 'A valid checkout idempotency key is required';
  end if;

  select o.id, o.order_number, o.payment_reference, o.total_kobo
    into order_id, order_number, payment_reference, total_kobo
  from public.orders o
  where o.checkout_idempotency_key = p_idempotency_key;

  if found then
    return next;
    return;
  end if;

  v_customer_name := trim(coalesce(p_customer->>'name', ''));
  v_customer_email := lower(trim(coalesce(p_customer->>'email', '')));
  v_customer_phone := trim(coalesce(p_customer->>'phone', ''));

  if v_customer_name = '' or v_customer_phone = '' or v_customer_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Valid customer name, phone and email are required';
  end if;

  if coalesce(trim(p_shipping_address->>'address_line1'), '') = ''
     or coalesce(trim(p_shipping_address->>'city'), '') = ''
     or coalesce(trim(p_shipping_address->>'state'), '') = '' then
    raise exception 'A complete delivery address is required';
  end if;

  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 20 then
    raise exception 'Your bag contains an invalid number of items';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_items) as x(product_id uuid, quantity integer)
    where x.product_id is null or x.quantity is null or x.quantity < 1 or x.quantity > 20
  ) then
    raise exception 'One or more item quantities are invalid';
  end if;

  if exists (
    select 1
    from (
      select x.product_id, sum(x.quantity) as quantity
      from jsonb_to_recordset(p_items) as x(product_id uuid, quantity integer)
      group by x.product_id
    ) grouped
    where grouped.quantity > 20
  ) then
    raise exception 'A product quantity exceeds the checkout limit';
  end if;

  if p_delivery_fee_kobo is null or p_delivery_fee_kobo < 0 then
    raise exception 'Delivery fee is invalid';
  end if;

  -- Lock every requested product in deterministic order before validating stock.
  perform p.id
  from public.products p
  where p.id in (
    select distinct x.product_id
    from jsonb_to_recordset(p_items) as x(product_id uuid, quantity integer)
  )
  order by p.id
  for update;

  select count(*) into v_requested_count
  from (
    select distinct x.product_id
    from jsonb_to_recordset(p_items) as x(product_id uuid, quantity integer)
  ) requested;

  select count(*) into v_found_count
  from public.products p
  join (
    select x.product_id, sum(x.quantity)::integer as quantity
    from jsonb_to_recordset(p_items) as x(product_id uuid, quantity integer)
    group by x.product_id
  ) requested on requested.product_id = p.id
  where p.is_published = true and p.archived_at is null;

  if v_found_count <> v_requested_count then
    raise exception 'One or more products are no longer available';
  end if;

  for v_item in
    select p.id, p.name, p.sku, p.price_kobo, p.stock_quantity, requested.quantity
    from public.products p
    join (
      select x.product_id, sum(x.quantity)::integer as quantity
      from jsonb_to_recordset(p_items) as x(product_id uuid, quantity integer)
      group by x.product_id
    ) requested on requested.product_id = p.id
    order by p.id
  loop
    if v_item.stock_quantity < v_item.quantity then
      raise exception 'Insufficient stock for %', v_item.name;
    end if;
    v_subtotal := v_subtotal + (v_item.price_kobo * v_item.quantity);
  end loop;

  v_total := v_subtotal + p_delivery_fee_kobo;
  v_order_number := 'JAM-' || to_char(now(), 'YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
  v_payment_reference := 'JAM-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 24));

  insert into public.orders(
    order_number, customer_name, customer_phone, customer_email, shipping_address, delivery_note,
    subtotal_kobo, delivery_fee_kobo, discount_kobo, total_kobo, currency_code,
    status, payment_status, payment_reference, payment_provider, checkout_idempotency_key, checkout_expires_at
  )
  values(
    v_order_number, v_customer_name, v_customer_phone, v_customer_email, p_shipping_address,
    nullif(trim(coalesce(p_delivery_note, '')), ''),
    v_subtotal, p_delivery_fee_kobo, 0, v_total, 'NGN',
    'pending', 'pending', v_payment_reference, 'paystack', p_idempotency_key, now() + interval '30 minutes'
  )
  on conflict (checkout_idempotency_key) where checkout_idempotency_key is not null
  do nothing
  returning id into v_order_id;

  if v_order_id is null then
    select o.id, o.order_number, o.payment_reference, o.total_kobo
      into order_id, order_number, payment_reference, total_kobo
    from public.orders o
    where o.checkout_idempotency_key = p_idempotency_key;
    return next;
    return;
  end if;

  perform set_config('jam.inventory_reason', 'order_reservation', true);

  for v_item in
    select p.id, p.name, p.sku, p.price_kobo, requested.quantity
    from public.products p
    join (
      select x.product_id, sum(x.quantity)::integer as quantity
      from jsonb_to_recordset(p_items) as x(product_id uuid, quantity integer)
      group by x.product_id
    ) requested on requested.product_id = p.id
    order by p.id
  loop
    update public.products
      set stock_quantity = stock_quantity - v_item.quantity
    where id = v_item.id;

    insert into public.order_items(order_id, product_id, product_name, sku, quantity, unit_price_kobo, line_total_kobo)
    values(v_order_id, v_item.id, v_item.name, v_item.sku, v_item.quantity, v_item.price_kobo, v_item.price_kobo * v_item.quantity);
  end loop;

  return query
  select o.id, o.order_number, o.payment_reference, o.total_kobo
  from public.orders o
  where o.id = v_order_id;
end;
$function$;

create or replace function public.mark_paystack_paid(
  p_payment_reference text,
  p_provider_reference text,
  p_amount_kobo bigint,
  p_currency text
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_order public.orders%rowtype;
  v_next_status text;
begin
  select * into v_order
  from public.orders o
  where o.payment_reference = p_payment_reference
  for update;

  if not found then
    raise exception 'Order payment reference not found';
  end if;

  if v_order.payment_status = 'paid' then
    if v_order.total_kobo <> p_amount_kobo or upper(coalesce(p_currency, '')) <> 'NGN' then
      raise exception 'Payment amount or currency does not match the order';
    end if;
    return v_order.id;
  end if;

  if v_order.stock_released_at is not null then
    raise exception 'This checkout has expired and its stock has been released';
  end if;

  if v_order.total_kobo <> p_amount_kobo or upper(coalesce(p_currency, '')) <> 'NGN' then
    raise exception 'Payment amount or currency does not match the order';
  end if;

  v_next_status := case when v_order.status = 'pending' then 'confirmed' else v_order.status end;

  update public.orders
  set payment_status = 'paid',
      status = v_next_status,
      payment_provider_reference = p_provider_reference,
      payment_verified_at = now(),
      updated_at = now()
  where id = v_order.id;

  insert into public.order_status_events(order_id, status, title, message, visible_to_customer)
  values(v_order.id, v_next_status, 'Payment confirmed', 'Your payment has been verified securely.', true);

  return v_order.id;
end;
$function$;

create or replace function public.release_pending_checkout(
  p_payment_reference text,
  p_reason text
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_order public.orders%rowtype;
  v_item record;
  v_status_title text;
begin
  if p_reason not in ('payment_failed', 'checkout_expired') then
    raise exception 'Unsupported stock release reason';
  end if;

  select * into v_order
  from public.orders o
  where o.payment_reference = p_payment_reference
  for update;

  if not found then
    return false;
  end if;

  if v_order.payment_status = 'paid' then
    return false;
  end if;

  if v_order.stock_released_at is not null then
    return true;
  end if;

  perform set_config('jam.inventory_reason', p_reason, true);

  for v_item in
    select oi.product_id, oi.quantity
    from public.order_items oi
    where oi.order_id = v_order.id and oi.product_id is not null
  loop
    update public.products
    set stock_quantity = stock_quantity + v_item.quantity
    where id = v_item.product_id;
  end loop;

  v_status_title := case when p_reason = 'checkout_expired' then 'Checkout expired' else 'Payment not completed' end;

  update public.orders
  set status = 'cancelled',
      payment_status = 'failed',
      stock_released_at = now(),
      updated_at = now()
  where id = v_order.id;

  insert into public.order_status_events(order_id, status, title, message, visible_to_customer)
  values(v_order.id, 'cancelled', v_status_title, 'The reserved items have been returned to available stock.', true);

  return true;
end;
$function$;

create or replace function public.expire_stale_checkouts()
returns integer
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_reference text;
  v_count integer := 0;
begin
  for v_reference in
    select o.payment_reference
    from public.orders o
    where o.status = 'pending'
      and o.payment_status = 'pending'
      and o.checkout_expires_at < now()
      and o.stock_released_at is null
    order by o.checkout_expires_at
    for update skip locked
  loop
    if public.release_pending_checkout(v_reference, 'checkout_expired') then
      v_count := v_count + 1;
    end if;
  end loop;
  return v_count;
end;
$function$;

revoke all on function public.create_pending_order(text,jsonb,jsonb,text,jsonb,bigint) from public, anon, authenticated;
revoke all on function public.mark_paystack_paid(text,text,bigint,text) from public, anon, authenticated;
revoke all on function public.release_pending_checkout(text,text) from public, anon, authenticated;
revoke all on function public.expire_stale_checkouts() from public, anon, authenticated;

grant execute on function public.create_pending_order(text,jsonb,jsonb,text,jsonb,bigint) to service_role;
grant execute on function public.mark_paystack_paid(text,text,bigint,text) to service_role;
grant execute on function public.release_pending_checkout(text,text) to service_role;
grant execute on function public.expire_stale_checkouts() to service_role;
