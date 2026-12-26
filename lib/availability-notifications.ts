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

export async function emailRegisteredCustomersAboutProduct(product: { id: string; name: string; code?: string; price?: number; front_image?: string }) {
  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPassword = process.env.SMTP_PASSWORD?.trim().replace(/\s+/g, '');
  if (!smtpHost || !smtpUser || !smtpPassword) throw new Error('SMTP email is not configured.');

  const admin = getSupabaseAdmin();
  const emails: string[] = [];
  for (let page = 1; ; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    for (const user of data.users) if (user.email && user.email_confirmed_at) emails.push(user.email);
    if (data.users.length < 1000) break;
  }
  if (!emails.length) return 0;

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: { user: smtpUser, pass: smtpPassword },
  });
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || SITE_URL;
  const productUrl = `${siteUrl}/?product=${encodeURIComponent(product.id)}`;
  const safeName = escapeHtml(product.name);
  const safeCode = escapeHtml(product.code ?? '');
  const safeImage = product.front_image ? escapeHtml(product.front_image) : '';
  const image = safeImage ? `<img src="${safeImage}" alt="${safeName}" style="display:block;width:100%;max-width:360px;height:260px;object-fit:cover;margin:0 auto 26px">` : '';
  const html = `<div style="font-family:Arial,sans-serif;background:#f7f5f0;padding:32px;color:#2d2926"><div style="max-width:620px;margin:auto;background:#fff;border:1px solid #d9d1c7"><div style="padding:25px 34px;background:#2d2926;color:#f7f4ee;text-align:center"><img src="${siteUrl}/images/logo.png" alt="Above Apprl" style="display:block;width:58px;height:58px;object-fit:contain;margin:0 auto 12px"><div style="font-weight:900;letter-spacing:5px;font-size:21px">ABOVE APPRL</div><div style="margin-top:10px;color:#c8b79e;letter-spacing:2px;font-size:9px">APPRL / EVERYDAY ASCENT</div></div><div style="padding:36px 34px 32px;text-align:center"><div style="display:inline-block;padding:7px 11px;background:#e8efe4;color:#56704b;font-size:10px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase">New in the store</div><h1 style="margin:18px 0 10px;font-size:29px;line-height:1.15">${safeName}</h1>${image}<p style="margin:0;color:#8c806d;font-size:11px;letter-spacing:1px">${safeCode}${product.price !== undefined ? ` &nbsp;·&nbsp; PHP ${Number(product.price).toFixed(2)}` : ''}</p><p style="margin:20px 0 0;font-size:15px;line-height:1.8;color:#665f58">A new piece is ready from Above Apprl. Take a look and find your next everyday essential.</p><p style="margin:28px 0 0"><a href="${escapeHtml(productUrl)}" style="display:inline-block;background:#2d2926;color:#fff;padding:15px 24px;text-decoration:none;font-weight:bold;letter-spacing:2px;font-size:11px">SHOP NOW &nbsp;→</a></p></div><div style="border-top:1px solid #ded6cc;padding:22px 34px;text-align:center;font-size:10px;letter-spacing:1px;color:#8c806d">ABOVE APPRL · Designed for the everyday ascent.</div></div></div>`;
  const text = `A new Above Apprl product is available: ${product.name}${product.price !== undefined ? ` - PHP ${Number(product.price).toFixed(2)}` : ''}. Shop now: ${productUrl}`;
  const from = process.env.SMTP_FROM ?? smtpUser;
  let sent = 0;
  for (let index = 0; index < emails.length; index += 50) {
    const batch = emails.slice(index, index + 50);
    await transporter.sendMail({ from, to: smtpUser, bcc: batch, subject: `${product.name} is now available at Above Apprl`, text, html });
    sent += batch.length;
  }
  return sent;
}
