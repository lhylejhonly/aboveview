import nodemailer from 'nodemailer';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { SITE_URL } from '@/lib/site';

const escapeHtml = (value: string) => value.replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[char] ?? char);

export async function notifyProductSubscribers(product: { id: string; name: string; front_image?: string }) {
  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPassword = process.env.SMTP_PASSWORD?.trim().replace(/\s+/g, '');
  if (!smtpHost || !smtpUser || !smtpPassword) throw new Error('SMTP email is not configured.');

  const admin = getSupabaseAdmin();
  const { data: subscribers, error } = await admin
    .from('product_availability_subscriptions')
    .select('id, email')
    .eq('product_id', product.id)
    .is('notified_at', null);
  if (error) throw error;
  if (!subscribers?.length) return 0;

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: { user: smtpUser, pass: smtpPassword },
  });
  const productUrl = `${process.env.NEXT_PUBLIC_SITE_URL || SITE_URL}/?product=${encodeURIComponent(product.id)}`;
  const safeName = escapeHtml(product.name);
  const html = `<div style="font-family:Arial,sans-serif;background:#f7f5f0;padding:32px;color:#2d2926"><div style="max-width:560px;margin:auto;background:#fff;padding:32px;text-align:center"><div style="font-weight:900;letter-spacing:5px;font-size:22px">ABOVE</div><p style="color:#8c806d;letter-spacing:2px;font-size:11px">APPRL / EVERYDAY ASCENT</p><h1 style="font-size:28px">${safeName} is now available</h1><p style="line-height:1.7;color:#665f58">Good news — the product you were waiting for is back in stock.</p><a href="${productUrl}" style="display:inline-block;background:#2d2926;color:#fff;padding:14px 24px;text-decoration:none;font-weight:bold;letter-spacing:1px">SHOP NOW</a><p style="font-size:11px;color:#8c806d;margin-top:28px">You received this because you requested an availability alert.</p></div></div>`;
  const from = process.env.SMTP_FROM ?? smtpUser;
  let sent = 0;
  for (const subscriber of subscribers) {
    try {
      await transporter.sendMail({ from, to: subscriber.email, subject: `${product.name} is now available`, html });
      await admin.from('product_availability_subscriptions').update({ notified_at: new Date().toISOString() }).eq('id', subscriber.id);
      sent += 1;
    } catch (sendError) {
      console.error(`Availability email failed for ${subscriber.email}`, sendError);
    }
  }
  return sent;
}
