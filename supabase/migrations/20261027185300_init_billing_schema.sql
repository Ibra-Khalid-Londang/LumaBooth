create table public.payment_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  order_id text not null unique,
  plan_code text not null check (plan_code = 'premium_30d'),
  amount_idr integer not null check (amount_idr > 0),
  status text not null default 'pending',
  provider_transaction_id text,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create index payment_orders_user_created_idx
  on public.payment_orders (user_id, created_at desc);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  plan_code text not null check (plan_code = 'premium_30d'),
  status text not null check (status in ('active', 'canceled', 'expired')),
  current_period_start timestamptz not null,
  current_period_end timestamptz not null,
  provider text not null check (provider = 'midtrans'),
  source_order_id text not null references public.payment_orders (order_id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.payment_orders enable row level security;
alter table public.subscriptions enable row level security;

revoke all on public.payment_orders from anon, authenticated;
revoke all on public.subscriptions from anon, authenticated;
grant select on public.payment_orders to authenticated;
grant select on public.subscriptions to authenticated;
grant all on public.payment_orders to service_role;
grant all on public.subscriptions to service_role;

create policy "Users can read their own payment orders"
  on public.payment_orders
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can read their own subscription"
  on public.subscriptions
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create function public.apply_midtrans_payment(
  p_order_id text,
  p_status text,
  p_provider_transaction_id text,
  p_paid_at timestamptz
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_order public.payment_orders%rowtype;
  v_paid_at timestamptz := coalesce(p_paid_at, pg_catalog.now());
begin
  if p_status not in ('settlement', 'capture') then
    raise exception 'Unsupported paid status';
  end if;

  select *
    into v_order
    from public.payment_orders
   where order_id = p_order_id
   for update;

  if not found then
    raise exception 'Payment order not found';
  end if;

  -- Midtrans may retry a notification. A settled order must extend access only once.
  if v_order.status in ('settlement', 'capture') then
    return false;
  end if;

  update public.payment_orders
     set status = p_status,
         provider_transaction_id = p_provider_transaction_id,
         paid_at = v_paid_at
   where id = v_order.id;

  insert into public.subscriptions (
    user_id,
    plan_code,
    status,
    current_period_start,
    current_period_end,
    provider,
    source_order_id,
    updated_at
  ) values (
    v_order.user_id,
    v_order.plan_code,
    'active',
    v_paid_at,
    v_paid_at + interval '30 days',
    'midtrans',
    v_order.order_id,
    pg_catalog.now()
  )
  on conflict (user_id) do update
    set plan_code = excluded.plan_code,
        status = 'active',
        current_period_start = case
          when public.subscriptions.status = 'active'
            and public.subscriptions.current_period_end > v_paid_at
          then public.subscriptions.current_period_start
          else v_paid_at
        end,
        current_period_end = greatest(
          case
            when public.subscriptions.status = 'active'
            then public.subscriptions.current_period_end
            else v_paid_at
          end,
          v_paid_at
        ) + interval '30 days',
        provider = 'midtrans',
        source_order_id = excluded.source_order_id,
        updated_at = pg_catalog.now();

  return true;
end;
$$;

revoke all on function public.apply_midtrans_payment(text, text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.apply_midtrans_payment(text, text, text, timestamptz) to service_role;
