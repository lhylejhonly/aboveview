create table if not exists public.product_availability_subscriptions (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.products(id) on delete cascade,
  email text not null,
  notified_at timestamptz,
  created_at timestamptz not null default now(),
  constraint product_availability_subscriptions_email_check check (position('@' in email) > 1),
  constraint product_availability_subscriptions_unique_email unique (product_id, email)
);

create index if not exists product_availability_subscriptions_product_idx
  on public.product_availability_subscriptions(product_id, notified_at);

alter table public.product_availability_subscriptions enable row level security;
drop policy if exists "anyone can subscribe to product availability" on public.product_availability_subscriptions;
create policy "anyone can subscribe to product availability"
  on public.product_availability_subscriptions for insert to anon, authenticated
  with check (position('@' in email) > 1);
