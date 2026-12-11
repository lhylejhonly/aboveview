import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_SESSION_COOKIE, isValidAdminSession } from '@/lib/admin-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

function authorized(request: NextRequest) { return isValidAdminSession(request.cookies.get(ADMIN_SESSION_COOKIE)?.value); }

export async function GET(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  const { data, error } = await getSupabaseAdmin().from('vouchers').select('welcome_offer_enabled').eq('id', 'current').maybeSingle();
  if (error) return NextResponse.json({ error: 'Unable to load welcome offer.' }, { status: 500 });
  return NextResponse.json({ enabled: Boolean(data?.welcome_offer_enabled) });
}

export async function PUT(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  const body = await request.json().catch(() => ({})) as { enabled?: boolean };
  if (typeof body.enabled !== 'boolean') return NextResponse.json({ error: 'Enabled must be true or false.' }, { status: 400 });
  const { error } = await getSupabaseAdmin().from('vouchers').update({ welcome_offer_enabled: body.enabled }).eq('id', 'current');
  if (error) return NextResponse.json({ error: 'Unable to save welcome offer.' }, { status: 500 });
  return NextResponse.json({ enabled: body.enabled });
}
