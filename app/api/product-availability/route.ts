import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

export async function POST(request: Request) {
  try {
    const body = await request.json() as { productId?: string; email?: string };
    const productId = body.productId?.trim();
    const email = body.email?.trim().toLowerCase();
    if (!productId || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
    }
    const supabase = getSupabaseAdmin();
    const { data: product, error: productError } = await supabase.from('products').select('id, stock_count, is_coming_soon').eq('id', productId).maybeSingle();
    if (productError || !product) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    if (product.stock_count > 0 || product.is_coming_soon) return NextResponse.json({ error: 'This product is already available.' }, { status: 400 });
    const { error } = await supabase.from('product_availability_subscriptions').upsert({ product_id: productId, email, notified_at: null }, { onConflict: 'product_id,email' });
    if (error) throw error;
    return NextResponse.json({ subscribed: true });
  } catch (error) {
    console.error('Product availability subscription error', error);
    return NextResponse.json({ error: 'Unable to save your notification request.' }, { status: 500 });
  }
}
