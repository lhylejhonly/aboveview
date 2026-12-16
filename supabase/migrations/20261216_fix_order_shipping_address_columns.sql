-- Checkout stores the complete Philippine delivery address on each order.
-- These columns are required by the checkout insert and are safe to add to
-- existing installations that already have orders.
alter table public.orders add column if not exists region text not null default '';
alter table public.orders add column if not exists province text not null default '';
alter table public.orders add column if not exists city_municipality text not null default '';
alter table public.orders add column if not exists barangay text not null default '';
alter table public.orders add column if not exists postal_code text not null default '';

notify pgrst, 'reload schema';
