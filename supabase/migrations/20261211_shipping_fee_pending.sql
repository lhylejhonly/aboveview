-- Allow checkout to accept an order while shipping is still being confirmed.
alter table public.orders add column if not exists shipping_fee_pending boolean not null default false;
notify pgrst, 'reload schema';
