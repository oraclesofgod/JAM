alter table public.orders
  add column if not exists requires_manual_review boolean not null default false;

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
  v_review boolean;
begin
  select * into v_order
  from public.orders o
  where o.payment_reference = p_payment_reference
  for update;

  if not found then raise exception 'Order payment reference not found'; end if;

  if v_order.payment_status = 'paid' then
    if v_order.total_kobo <> p_amount_kobo or upper(coalesce(p_currency, '')) <> 'NGN' then
      raise exception 'Payment amount or currency does not match the order';
    end if;
    return v_order.id;
  end if;

  if v_order.total_kobo <> p_amount_kobo or upper(coalesce(p_currency, '')) <> 'NGN' then
    raise exception 'Payment amount or currency does not match the order';
  end if;

  v_review := v_order.stock_released_at is not null;
  v_next_status := case when v_order.status = 'pending' then 'confirmed' else v_order.status end;

  update public.orders
  set payment_status = 'paid',
      status = v_next_status,
      payment_provider_reference = p_provider_reference,
      payment_verified_at = now(),
      requires_manual_review = v_review,
      updated_at = now()
  where id = v_order.id;

  insert into public.order_status_events(order_id,status,title,message,visible_to_customer)
  values(
    v_order.id,
    v_next_status,
    case when v_review then 'Payment received — fulfilment review' else 'Payment confirmed' end,
    case when v_review
      then 'Your payment has been verified. The original stock reservation expired before confirmation, so JAM will check availability and contact you before dispatch. If an item cannot be fulfilled, JAM will arrange a refund.'
      else 'Your payment has been verified securely.'
    end,
    true
  );

  return v_order.id;
end;
$function$;

revoke all on function public.mark_paystack_paid(text,text,bigint,text) from public,anon,authenticated;
grant execute on function public.mark_paystack_paid(text,text,bigint,text) to service_role;
