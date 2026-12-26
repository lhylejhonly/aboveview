-- Admin-created invoices for walk-in, direct, and online orders.
-- Invoices are intentionally separate from orders so a walk-in customer does
-- not need a Supabase auth account before the admin can issue a receipt.
create table if not exists public.admin_invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number text not null unique default (
    'INV-' || to_char(now(), 'YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))
  ),
  order_id uuid references public.orders(id) on delete set null,
  order_type text not null default 'direct_order' check (order_type in ('walk_in', 'direct_order', 'online_order')),
  customer_name text not null,
  customer_email text,
  customer_phone text,
  customer_address text not null default '',
  items jsonb not null default '[]'::jsonb,
  subtotal numeric(12, 2) not null default 0 check (subtotal >= 0),
  shipping_fee numeric(12, 2) not null default 0 check (shipping_fee >= 0),
  discount_amount numeric(12, 2) not null default 0 check (discount_amount >= 0),
  total numeric(12, 2) not null default 0 check (total >= 0),
  payment_method text not null default 'cash',
  payment_status text not null default 'unpaid',
  notes text not null default '',
  sent_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists admin_invoices_order_id_unique
  on public.admin_invoices(order_id)
  where order_id is not null;

alter table public.admin_invoices enable row level security;

notify pgrst, 'reload schema';
