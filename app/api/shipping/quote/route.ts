import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { resolveManualRate } from '@/lib/manual-shipping';
import { validateShippingAddress } from '@/lib/shipping-validator';
import { consumeRateLimit, requestIp } from '@/lib/rate-limit';

export async function POST(request: NextRequest) {
  const limit = consumeRateLimit(`shipping-quote:${requestIp(request)}`, 30, 10 * 60 * 1000);
  if (!limit.allowed) return NextResponse.json({ error: 'Too many quote requests.' }, { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } });
  try {
    const body = await request.json() as { address?: Record<string, string>; provider?: string };
    const address = validateShippingAddress(body.address ?? {});
    const supabase = getSupabaseAdmin();
    const [{ data: settings, error: settingsError }, { data: rates, error: ratesError }] = await Promise.all([
      supabase.from('shipping_settings').select('*').eq('id', 'default').single(),
      supabase.from('shipping_rates').select('*').eq('is_active', true),
    ]);
    if (settingsError || ratesError) throw new Error('Shipping configuration is unavailable.');
    if (!settings.manual_enabled || (body.provider && body.provider !== 'manual')) {
      return NextResponse.json({ error: 'J&T quotations are not configured. Manual shipping is unavailable for this request.' }, { status: 503 });
    }
    const matchedRate = resolveManualRate(rates ?? [], address);
    const quote = matchedRate ?? {
      provider: 'manual' as const,
      amount: 0,
      quoteReference: '',
      estimatedMinDays: 0,
      estimatedMaxDays: 0,
      deliveryZone: 'To be confirmed',
      label: 'Shipping fee to be confirmed',
    };
    const quoteReference = `manual_${crypto.randomUUID()}`;
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    const { error } = await supabase.from('shipping_quotes').insert({
      provider: 'manual', destination: address, quoted_amount: quote.amount, quote_reference: quoteReference, expires_at: expiresAt,
    });
    if (error) throw error;
    return NextResponse.json({ ...quote, shippingFeePending: !matchedRate, quoteReference, expiresAt });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to calculate shipping.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
