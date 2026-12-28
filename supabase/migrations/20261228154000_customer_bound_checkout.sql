-- Preserve account identity on guest-capable checkout and seed the profile display name correctly.
create or replace function public.handle_new_customer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  insert into public.customer_profiles(id,display_name,phone,email)
  values(
    new.id,
    nullif(trim(coalesce(new.raw_user_meta_data->>'display_name',new.raw_user_meta_data->>'full_name','')),''),
    nullif(trim(coalesce(new.phone,'')),''),
    new.email
  )
  on conflict(id) do update
    set email=excluded.email,
        display_name=coalesce(public.customer_profiles.display_name,excluded.display_name),
        phone=coalesce(public.customer_profiles.phone,excluded.phone);
  return new;
end;
$function$;

drop function if exists public.create_pending_order(text,jsonb,jsonb,text,jsonb,bigint);

create function public.create_pending_order(
  p_idempotency_key text,
  p_customer jsonb,
  p_shipping_address jsonb,
  p_delivery_note text,
  p_items jsonb,
  p_delivery_fee_kobo bigint default 0,
  p_customer_id uuid default null
)
returns table(order_id uuid,order_number text,payment_reference text,total_kobo bigint)
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_order_id uuid; v_customer_name text; v_customer_email text; v_customer_phone text;
  v_subtotal bigint:=0; v_total bigint; v_requested_count integer; v_found_count integer; v_item record;
begin
  if p_idempotency_key is null or length(trim(p_idempotency_key))<16 or length(p_idempotency_key)>128 then
    raise exception 'A valid checkout idempotency key is required';
  end if;
  select o.id,o.order_number,o.payment_reference,o.total_kobo
    into order_id,order_number,payment_reference,total_kobo
  from public.orders o where o.checkout_idempotency_key=p_idempotency_key;
  if found then
    if exists(select 1 from public.orders o where o.id=order_id and
      (o.stock_released_at is not null or o.checkout_expires_at<now())) then
      raise exception 'This checkout session has expired. Start checkout again.';
    end if;
    return next; return;
  end if;

  v_customer_name:=trim(coalesce(p_customer->>'name',''));
  v_customer_email:=lower(trim(coalesce(p_customer->>'email','')));
  v_customer_phone:=trim(coalesce(p_customer->>'phone',''));
  if v_customer_name='' or v_customer_phone='' or v_customer_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Valid customer name, phone and email are required';
  end if;
  if coalesce(trim(p_shipping_address->>'address_line1'),'')='' or
     coalesce(trim(p_shipping_address->>'city'),'')='' or
     coalesce(trim(p_shipping_address->>'state'),'')='' then
    raise exception 'A complete delivery address is required';
  end if;
  if jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)<1 or jsonb_array_length(p_items)>20 then
    raise exception 'Your bag contains an invalid number of items';
  end if;
  if exists(select 1 from jsonb_to_recordset(p_items) as x(product_id uuid,quantity integer)
    where x.product_id is null or x.quantity is null or x.quantity<1 or x.quantity>20) then
    raise exception 'One or more item quantities are invalid';
  end if;
  if exists(select 1 from (select x.product_id,sum(x.quantity) as quantity
    from jsonb_to_recordset(p_items) as x(product_id uuid,quantity integer) group by x.product_id) grouped
    where grouped.quantity>20) then
    raise exception 'A product quantity exceeds the checkout limit';
  end if;
  if p_delivery_fee_kobo is null or p_delivery_fee_kobo<0 then raise exception 'Delivery fee is invalid'; end if;
  if p_customer_id is not null and not exists(select 1 from public.customer_profiles cp where cp.id=p_customer_id) then
    raise exception 'Customer profile was not found';
  end if;

  perform p.id from public.products p
  where p.id in(select distinct x.product_id from jsonb_to_recordset(p_items) as x(product_id uuid,quantity integer))
  order by p.id for update;

  -- Re-check after product locks so concurrent retries reuse the original order.
  select o.id,o.order_number,o.payment_reference,o.total_kobo
    into order_id,order_number,payment_reference,total_kobo
  from public.orders o where o.checkout_idempotency_key=p_idempotency_key;
  if found then
    if exists(select 1 from public.orders o where o.id=order_id and
      (o.stock_released_at is not null or o.checkout_expires_at<now())) then
      raise exception 'This checkout session has expired. Start checkout again.';
    end if;
    return next; return;
  end if;

  select count(*) into v_requested_count from (
    select distinct x.product_id from jsonb_to_recordset(p_items) as x(product_id uuid,quantity integer)
  ) requested;
  select count(*) into v_found_count
  from public.products p
  join(select x.product_id,sum(x.quantity)::integer as quantity
    from jsonb_to_recordset(p_items) as x(product_id uuid,quantity integer) group by x.product_id) requested
    on requested.product_id=p.id
  where p.is_published=true and p.archived_at is null;
  if v_found_count<>v_requested_count then raise exception 'One or more products are no longer available'; end if;

  for v_item in
    select p.id,p.name,p.sku,p.price_kobo,p.stock_quantity,requested.quantity
    from public.products p
    join(select x.product_id,sum(x.quantity)::integer as quantity
      from jsonb_to_recordset(p_items) as x(product_id uuid,quantity integer) group by x.product_id) requested
      on requested.product_id=p.id
    order by p.id
  loop
    if v_item.stock_quantity<v_item.quantity then raise exception 'Insufficient stock for %',v_item.name; end if;
    v_subtotal:=v_subtotal+(v_item.price_kobo*v_item.quantity);
  end loop;

  v_total:=v_subtotal+p_delivery_fee_kobo;
  insert into public.orders(order_number,customer_id,customer_name,customer_phone,customer_email,shipping_address,delivery_note,
    subtotal_kobo,delivery_fee_kobo,discount_kobo,total_kobo,currency_code,status,payment_status,payment_reference,
    payment_provider,checkout_idempotency_key,checkout_expires_at)
  values(
    'JAM-'||to_char(now(),'YYMMDD')||'-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,6)),
    p_customer_id,v_customer_name,v_customer_phone,v_customer_email,p_shipping_address,nullif(trim(coalesce(p_delivery_note,'')),''),
    v_subtotal,p_delivery_fee_kobo,0,v_total,'NGN','pending','pending',
    'JAM-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,24)),
    'paystack',p_idempotency_key,now()+interval '30 minutes'
  )
  on conflict(checkout_idempotency_key) where checkout_idempotency_key is not null do nothing
  returning id into v_order_id;

  if v_order_id is null then
    select o.id,o.order_number,o.payment_reference,o.total_kobo into order_id,order_number,payment_reference,total_kobo
    from public.orders o where o.checkout_idempotency_key=p_idempotency_key;
    return next; return;
  end if;

  perform set_config('jam.inventory_reason','order_reservation',true);
  for v_item in
    select p.id,p.name,p.sku,p.price_kobo,requested.quantity
    from public.products p
    join(select x.product_id,sum(x.quantity)::integer as quantity
      from jsonb_to_recordset(p_items) as x(product_id uuid,quantity integer) group by x.product_id) requested
      on requested.product_id=p.id
    order by p.id
  loop
    update public.products set stock_quantity=stock_quantity-v_item.quantity where id=v_item.id;
    insert into public.order_items(order_id,product_id,product_name,sku,quantity,unit_price_kobo,line_total_kobo)
    values(v_order_id,v_item.id,v_item.name,v_item.sku,v_item.quantity,v_item.price_kobo,v_item.price_kobo*v_item.quantity);
  end loop;

  return query select o.id,o.order_number,o.payment_reference,o.total_kobo from public.orders o where o.id=v_order_id;
end;
$function$;

revoke all on function public.create_pending_order(text,jsonb,jsonb,text,jsonb,bigint,uuid) from public,anon,authenticated;
grant execute on function public.create_pending_order(text,jsonb,jsonb,text,jsonb,bigint,uuid) to service_role;
