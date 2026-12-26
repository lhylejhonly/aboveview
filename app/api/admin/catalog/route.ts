import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_SESSION_COOKIE, isValidAdminSession } from '@/lib/admin-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

function productToDb(p: any) {
  return { id: p.id, name: p.name, code: p.code, category: p.category, price: p.price, original_price: p.originalPrice ?? null, currency: p.currency, description: p.description, front_image: p.frontImage, back_image: p.backImage, front_feature_highlight: p.frontFeatureHighlight ?? null, back_feature_highlight: p.backFeatureHighlight ?? null, fabric_details: p.fabricDetails, gsm: p.gsm, fit_type: p.fitType, colors: p.colors, sizes: p.sizes, size_stock: p.sizeStock ?? {}, tags: p.tags, tiktok_shop_url: p.tiktokShopUrl, stock_count: p.stockCount, rating: p.rating, review_count: p.reviewCount, is_new: p.isNew ?? false, is_bestseller: p.isBestseller ?? false, is_coming_soon: p.isComingSoon ?? false };
}

export async function POST(request: NextRequest) {
  if (!isValidAdminSession(request.cookies.get(ADMIN_SESSION_COOKIE)?.value)) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  try {
    const { action, value } = await request.json();
    const supabase = getSupabaseAdmin();
    let result;
    if (action === 'insert-product' || action === 'upsert-product') {
      const nextProduct = productToDb(value);
      result = await supabase.from('products').upsert(nextProduct);
    }
    else if (action === 'notify-product') {
      const { data: product, error: productError } = await supabase.from('products').select('id, name, front_image, stock_count').eq('id', value.id).maybeSingle();
      if (productError || !product) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
      if (product.stock_count <= 0) return NextResponse.json({ error: 'Set the product stock above zero before notifying customers.' }, { status: 400 });
      const { notifyProductSubscribers } = await import('@/lib/availability-notifications');
      const sent = await notifyProductSubscribers(product);
      return NextResponse.json({ ok: true, sent });
    }
    else if (action === 'announce-product') {
      const { data: product, error: productError } = await supabase.from('products').select('id, name, code, price, front_image, stock_count').eq('id', value.id).maybeSingle();
      if (productError || !product) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
      if (product.stock_count <= 0) return NextResponse.json({ error: 'Set the product stock above zero before announcing it.' }, { status: 400 });
      const { emailRegisteredCustomersAboutProduct } = await import('@/lib/availability-notifications');
      const sent = await emailRegisteredCustomersAboutProduct(product);
      return NextResponse.json({ ok: true, sent });
    }
    else if (action === 'delete-product') result = await supabase.from('products').delete().eq('id', value.id);
    else if (action === 'insert-category' || action === 'upsert-category') result = await supabase.from('categories').upsert(value);
    else if (action === 'delete-category') result = await supabase.from('categories').delete().eq('id', value.id);
    else return NextResponse.json({ error: 'Unknown catalog action.' }, { status: 400 });
    if (result.error) throw result.error;
    return NextResponse.json({ ok: true });
  } catch (reason) {
    return NextResponse.json({ error: reason instanceof Error ? reason.message : 'Catalog operation failed.' }, { status: 500 });
  }
}
