grant update on public.orders to authenticated;
grant insert on public.order_status_events to authenticated;
grant insert on public.admin_audit_logs to authenticated;

create or replace function public.admin_update_order_tracking(
  p_order_id uuid,
  p_status text,
  p_title text,
  p_message text default null,
  p_location text default null,
  p_estimated_delivery_at date default null,
  p_tracking_carrier text default null,
  p_tracking_number text default null,
  p_tracking_url text default null,
  p_visible_to_customer boolean default true,
  p_payment_status text default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_event_id uuid;
begin
  if not private.is_jam_admin() then
    raise exception 'JAM admin access required';
  end if;

  if p_status not in ('pending','confirmed','processing','ready_for_dispatch','shipped','out_for_delivery','delivered','cancelled','refunded') then
    raise exception 'Unsupported order status';
  end if;

  if p_payment_status is not null and p_payment_status not in ('unpaid','pending','paid','failed','refunded') then
    raise exception 'Unsupported payment status';
  end if;

  update public.orders
    set status = p_status,
        payment_status = coalesce(p_payment_status, payment_status),
        fulfillment_location = nullif(trim(p_location), ''),
        estimated_delivery_at = p_estimated_delivery_at,
        tracking_carrier = nullif(trim(p_tracking_carrier), ''),
        tracking_number = nullif(trim(p_tracking_number), ''),
        tracking_url = nullif(trim(p_tracking_url), '')
    where id = p_order_id;

  if not found then raise exception 'Order not found'; end if;

  insert into public.order_status_events(order_id,status,title,message,location,estimated_delivery_at,visible_to_customer,created_by)
  values(p_order_id,p_status,trim(p_title),nullif(trim(p_message),''),nullif(trim(p_location),''),p_estimated_delivery_at,p_visible_to_customer,(select auth.uid()))
  returning id into v_event_id;

  insert into public.admin_audit_logs(actor_id,action,entity_type,entity_id,details)
  values((select auth.uid()),'order_tracking_updated','order',p_order_id::text,jsonb_build_object('status',p_status,'visible_to_customer',p_visible_to_customer));

  return v_event_id;
end;
$function$;
