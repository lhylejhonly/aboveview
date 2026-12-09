import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { ADMIN_SESSION_COOKIE, isValidAdminSession } from '@/lib/admin-auth';

const authorized = (request: NextRequest) => isValidAdminSession(request.cookies.get(ADMIN_SESSION_COOKIE)?.value);
const clean = (value: unknown) => String(value ?? '').trim();

export async function GET(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  const { data, error } = await getSupabaseAdmin().from('shipping_rates').select('*').order('region').order('province').order('city_municipality').order('barangay');
  if (error) return NextResponse.json({ error: 'Unable to load shipping rates.' }, { status: 500 });
  return NextResponse.json({ rates: data ?? [] });
}

export async function POST(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  try {
    const body = await request.json() as Record<string, unknown>;
    const rate = {
      region: clean(body.region), province: clean(body.province), city_municipality: clean(body.city_municipality),
      barangay: clean(body.barangay) || null, delivery_zone: clean(body.delivery_zone), shipping_fee: Number(body.shipping_fee),
      estimated_min_days: Number(body.estimated_min_days), estimated_max_days: Number(body.estimated_max_days), is_active: body.is_active !== false,
    };
    if (!rate.region || !rate.province || !rate.city_municipality || !rate.delivery_zone || !Number.isFinite(rate.shipping_fee) || rate.shipping_fee < 0 || !Number.isInteger(rate.estimated_min_days) || !Number.isInteger(rate.estimated_max_days) || rate.estimated_max_days < rate.estimated_min_days) {
      return NextResponse.json({ error: 'Enter a valid location, fee, and delivery estimate.' }, { status: 400 });
    }
    const { data, error } = await getSupabaseAdmin().from('shipping_rates').insert(rate).select('*').single();
    if (error) return NextResponse.json({ error: error.code === '23505' ? 'A rate already exists for this location and zone.' : 'Unable to save shipping rate.' }, { status: 400 });
    return NextResponse.json({ rate }, { status: 201 });
  } catch { return NextResponse.json({ error: 'Invalid request.' }, { status: 400 }); }
}

export async function PATCH(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  const body = await request.json() as Record<string, unknown>;
  const id = clean(body.id);
  if (!id) return NextResponse.json({ error: 'Rate is required.' }, { status: 400 });
  const updates = { is_active: body.is_active === true };
  const { error } = await getSupabaseAdmin().from('shipping_rates').update(updates).eq('id', id);
  if (error) return NextResponse.json({ error: 'Unable to update shipping rate.' }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  const id = clean((await request.json() as { id?: string }).id);
  if (!id) return NextResponse.json({ error: 'Rate is required.' }, { status: 400 });
  const { error } = await getSupabaseAdmin().from('shipping_rates').delete().eq('id', id);
  if (error) return NextResponse.json({ error: 'Unable to delete shipping rate.' }, { status: 500 });
  return NextResponse.json({ ok: true });
}
