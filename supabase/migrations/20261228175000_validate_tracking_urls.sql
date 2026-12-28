alter table public.orders
  add constraint orders_tracking_url_http_check
  check (tracking_url is null or tracking_url ~* '^https?://');