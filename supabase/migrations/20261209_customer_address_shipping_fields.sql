-- Keep the saved customer address as the single source for checkout shipping.
alter table public.customer_addresses add column if not exists region text not null default '';
alter table public.customer_addresses add column if not exists province text not null default '';
alter table public.customer_addresses add column if not exists city_municipality text not null default '';
alter table public.customer_addresses add column if not exists barangay text not null default '';
alter table public.customer_addresses add column if not exists postal_code text not null default '';
notify pgrst, 'reload schema';
