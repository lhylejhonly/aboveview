-- Hybrid shipping foundation. This extends the existing orders/shipments flow
-- without replacing historical shipping data or inventing a J&T API contract.

create table if not exists public.shipping_settings (
  id text primary key default 'default',
  default_shipping_mode text not null default 'manual' check (default_shipping_mode in ('manual', 'jnt', 'both')),
  manual_enabled boolean not null default true,
  jnt_enabled boolean not null default false,
  allow_manual_fallback boolean not null default true,
  fallback_on_jnt_error boolean not null default true,
  warehouse_address text not null default '',
  warehouse_postal_code text not null default '',
  warehouse_city text not null default '',
  warehouse_province text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.shipping_settings (id) values ('default') on conflict (id) do nothing;

create table if not exists public.shipping_rates (
  id uuid primary key default gen_random_uuid(),
  region text not null default '',
  province text not null default '',
  city_municipality text not null default '',
  barangay text,
  delivery_zone text not null default '',
  shipping_fee numeric(12, 2) not null check (shipping_fee >= 0),
  estimated_min_days integer not null check (estimated_min_days >= 0),
  estimated_max_days integer not null check (estimated_max_days >= estimated_min_days),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists shipping_rates_location_unique on public.shipping_rates (
  lower(trim(region)), lower(trim(province)), lower(trim(city_municipality)),
  lower(trim(coalesce(barangay, ''))), lower(trim(delivery_zone))
);
create index if not exists shipping_rates_lookup_idx on public.shipping_rates
  (is_active, lower(trim(region)), lower(trim(province)), lower(trim(city_municipality)));

create table if not exists public.shipping_quotes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders(id) on delete set null,
  provider text not null check (provider in ('manual', 'jnt')),
  destination jsonb not null,
  quoted_amount numeric(12, 2) not null check (quoted_amount >= 0),
  quote_reference text not null unique,
  quote_status text not null default 'valid' check (quote_status in ('valid', 'expired', 'used', 'failed')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists shipping_quotes_order_idx on public.shipping_quotes(order_id);
create index if not exists shipping_quotes_expiry_idx on public.shipping_quotes(expires_at, quote_status);

alter table public.orders add column if not exists shipping_provider text not null default 'manual';
alter table public.orders add column if not exists shipping_quote_reference text;
alter table public.orders add column if not exists delivery_zone text not null default '';
alter table public.orders add column if not exists estimated_min_days integer;
alter table public.orders add column if not exists estimated_max_days integer;
alter table public.orders add column if not exists package_length_cm numeric(8, 2);
alter table public.orders add column if not exists package_width_cm numeric(8, 2);
alter table public.orders add column if not exists package_height_cm numeric(8, 2);
alter table public.orders add column if not exists shipping_address_snapshot jsonb;

alter table public.shipments add column if not exists provider text not null default 'jnt';
alter table public.shipments add column if not exists external_shipment_id text;
alter table public.shipments add column if not exists package_length_cm numeric(8, 2);
alter table public.shipments add column if not exists package_width_cm numeric(8, 2);
alter table public.shipments add column if not exists package_height_cm numeric(8, 2);

create table if not exists public.shipping_tracking_events (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references public.shipments(id) on delete cascade,
  status text not null,
  description text not null default '',
  location text not null default '',
  event_timestamp timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists shipping_tracking_events_shipment_idx on public.shipping_tracking_events(shipment_id, event_timestamp desc);

alter table public.shipping_settings enable row level security;
alter table public.shipping_rates enable row level security;
alter table public.shipping_quotes enable row level security;
alter table public.shipping_tracking_events enable row level security;

drop policy if exists "public can read active shipping rates" on public.shipping_rates;
create policy "public can read active shipping rates" on public.shipping_rates for select to anon, authenticated using (is_active = true);
drop policy if exists "customers can read own quotes" on public.shipping_quotes;
create policy "customers can read own quotes" on public.shipping_quotes for select to authenticated using (
  exists (select 1 from public.orders where orders.id = shipping_quotes.order_id and orders.user_id = auth.uid())
);
drop policy if exists "customers can read own tracking events" on public.shipping_tracking_events;
create policy "customers can read own tracking events" on public.shipping_tracking_events for select to authenticated using (
  exists (select 1 from public.shipments join public.orders on orders.id = shipments.order_id where shipments.id = shipping_tracking_events.shipment_id and orders.user_id = auth.uid())
);

drop trigger if exists shipping_settings_set_updated_at on public.shipping_settings;
create trigger shipping_settings_set_updated_at before update on public.shipping_settings for each row execute function public.set_updated_at();
drop trigger if exists shipping_rates_set_updated_at on public.shipping_rates;
create trigger shipping_rates_set_updated_at before update on public.shipping_rates for each row execute function public.set_updated_at();

notify pgrst, 'reload schema';
