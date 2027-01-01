import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { consumeRateLimit, requestIp } from '@/lib/rate-limit';

const escapeHtml = (value: string) => value.replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[char] ?? char);

export async function POST(request: NextRequest) {
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim();
  if (!token) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });

  try {
    const supabase = getSupabaseAdmin();
    const { data: { user }, error: userError } = await supabase.auth.getUser(token);
    if (userError || !user?.email) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });

    const limit = consumeRateLimit(`order-notify:${user.id}:${requestIp(request)}`, 3, 10 * 60 * 1000);
    if (!limit.allowed) return NextResponse.json({ error: 'Too many notification requests.' }, { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } });

    const body = await request.json().catch(() => ({})) as { orderNumber?: string };
    const orderNumber = body.orderNumber?.trim();
    if (!orderNumber || orderNumber.length > 40) return NextResponse.json({ error: 'Order is required.' }, { status: 400 });

    // Load all email fields from the authenticated user's order. Browser-supplied
    // prices, recipient addresses, and product fields are never trusted.
    const { data: order, error: orderError } = await supabase.from('orders')
      .select('order_number, product_name, product_code, size, quantity, unit_price, discount_amount, shipping_fee, full_name, contact_number, destination, address, delivery_notes')
      .eq('order_number', orderNumber)
      .eq('user_id', user.id)
      .maybeSingle();
    if (orderError || !order) return NextResponse.json({ error: 'Order not found.' }, { status: 404 });

    const smtpHost = process.env.SMTP_HOST;
    const smtpUser = process.env.SMTP_USER;
    const smtpPassword = process.env.SMTP_PASSWORD;
    const storeEmail = process.env.STORE_EMAIL;
    if (!smtpHost || !smtpUser || !smtpPassword || !storeEmail) return NextResponse.json({ sent: false, reason: 'Email is not configured.' });

    const total = Number(order.unit_price) * Number(order.quantity) - Number(order.discount_amount ?? 0) + Number(order.shipping_fee ?? 0);
    const customerEmail = user.email;
    const details = `<table style="border-collapse:collapse;width:100%;max-width:560px;font-family:Arial,sans-serif;font-size:14px"><tr><td>Order</td><td><strong>${escapeHtml(order.order_number)}</strong></td></tr><tr><td>Product</td><td>${escapeHtml(order.product_name)} (${escapeHtml(order.product_code)})</td></tr><tr><td>Size / quantity</td><td>${escapeHtml(order.size)} / ${Number(order.quantity)}</td></tr><tr><td>Total</td><td><strong>PHP ${total.toFixed(2)}</strong></td></tr><tr><td>Customer</td><td>${escapeHtml(order.full_name)} · ${escapeHtml(order.contact_number)}</td></tr><tr><td>Destination</td><td>${escapeHtml(order.destination)}</td></tr><tr><td>Address</td><td>${escapeHtml(order.address)}</td></tr>${order.delivery_notes ? `<tr><td>Notes</td><td>${escapeHtml(order.delivery_notes)}</td></tr>` : ''}</table>`;
    const transporter = nodemailer.createTransport({ host: smtpHost, port: Number(process.env.SMTP_PORT ?? 587), secure: process.env.SMTP_SECURE === 'true', auth: { user: smtpUser, pass: smtpPassword }, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 10000 });
    const from = process.env.SMTP_FROM ?? smtpUser;
    await transporter.sendMail({ from, to: storeEmail, replyTo: customerEmail, subject: `New Above Apprl order ${order.order_number}`, html: `<h2>New order received</h2>${details}` });
    await transporter.sendMail({ from, to: customerEmail, subject: `Your Above Apprl order ${order.order_number} is received`, html: `<h2>Thank you, ${escapeHtml(order.full_name)}.</h2><p>Your Above Apprl order has been received.</p>${details}` });
    return NextResponse.json({ sent: true });
  } catch (error) {
    console.error('Order notification error:', error);
    return NextResponse.json({ error: 'Unable to send order notification.' }, { status: 502 });
  }
}
