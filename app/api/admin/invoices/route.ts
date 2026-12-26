import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { ADMIN_SESSION_COOKIE, isValidAdminSession } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { SITE_URL } from "@/lib/site";

type InvoiceItem = {
  name: string;
  code?: string;
  size?: string;
  quantity: number;
  unitPrice: number;
};

type InvoiceRow = {
  id: string;
  invoice_number: string;
  order_type: string;
  customer_name: string;
  customer_email: string | null;
  customer_phone: string | null;
  customer_address: string;
  items: InvoiceItem[];
  subtotal: number;
  shipping_fee: number;
  discount_amount: number;
  total: number;
  payment_method: string;
  payment_status: string;
  notes: string;
  sent_at: string | null;
  created_at: string;
};

function authorized(request: NextRequest) {
  return isValidAdminSession(request.cookies.get(ADMIN_SESSION_COOKIE)?.value);
}

function clean(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function amount(value: unknown) {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed * 100) / 100 : 0;
}

function escapeHtml(value: unknown) {
  return String(value ?? "").replace(/[&<>'"]/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "'": "&#39;",
    '"': "&quot;",
  })[char] ?? char);
}

function normalizeItems(value: unknown): InvoiceItem[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => {
    const source = (item ?? {}) as Record<string, unknown>;
    return {
      name: clean(source.name),
      code: clean(source.code),
      size: clean(source.size),
      quantity: Math.max(1, Math.floor(Number(source.quantity) || 1)),
      unitPrice: amount(source.unitPrice),
    };
  }).filter((item) => item.name);
}

function invoiceText(invoice: InvoiceRow) {
  const items = invoice.items.map((item) =>
    `${item.name}${item.size ? ` (${item.size})` : ""} x${item.quantity} - PHP ${(item.quantity * item.unitPrice).toFixed(2)}`,
  ).join("\n");
  return [
    `Above Apprl invoice ${invoice.invoice_number}`,
    `Customer: ${invoice.customer_name}`,
    items,
    `Subtotal: PHP ${Number(invoice.subtotal).toFixed(2)}`,
    `Shipping: PHP ${Number(invoice.shipping_fee).toFixed(2)}`,
    `Discount: PHP ${Number(invoice.discount_amount).toFixed(2)}`,
    `Total: PHP ${Number(invoice.total).toFixed(2)}`,
    `Payment: ${invoice.payment_status} via ${invoice.payment_method}`,
    invoice.notes ? `Notes: ${invoice.notes}` : "",
  ].filter(Boolean).join("\n");
}

function invoiceEmailHtml(invoice: InvoiceRow) {
  const rows = invoice.items.map((item) => `<tr>
    <td style="padding:12px 0;border-bottom:1px solid #e4ddd4">${escapeHtml(item.name)}${item.size ? ` <span style="color:#8c806d">(${escapeHtml(item.size)})</span>` : ""}</td>
    <td style="padding:12px 0;border-bottom:1px solid #e4ddd4;text-align:center">${item.quantity}</td>
    <td style="padding:12px 0;border-bottom:1px solid #e4ddd4;text-align:right">PHP ${(item.quantity * item.unitPrice).toFixed(2)}</td>
  </tr>`).join("");
  return `<!doctype html><html><body style="margin:0;padding:32px 12px;background:#e9e5df;font-family:Arial,Helvetica,sans-serif;color:#2d2926"><div style="max-width:650px;margin:0 auto;background:#fbfaf7;border:1px solid #d9d1c7"><div style="padding:24px 34px;background:#2d2926;color:#f7f4ee"><img src="${SITE_URL}/images/logo.png" alt="Above Apprl" style="display:block;width:58px;height:58px;object-fit:contain;margin-bottom:12px"><div style="font-size:22px;line-height:1;letter-spacing:5px;font-weight:900">ABOVE APPRL</div><div style="margin-top:10px;font-size:9px;letter-spacing:3px;color:#c8b79e">APPRL / INVOICE</div></div><div style="padding:34px"><div style="display:flex;justify-content:space-between;gap:20px"><div><div style="font-size:10px;letter-spacing:2px;color:#8c806d;text-transform:uppercase">Bill to</div><div style="margin-top:8px;font-size:17px;font-weight:bold">${escapeHtml(invoice.customer_name)}</div><div style="margin-top:5px;color:#665f58">${escapeHtml(invoice.customer_email || invoice.customer_phone || "")}</div><div style="margin-top:5px;color:#665f58">${escapeHtml(invoice.customer_address)}</div></div><div style="text-align:right"><div style="font-size:10px;letter-spacing:2px;color:#8c806d;text-transform:uppercase">Invoice</div><div style="margin-top:8px;font-size:17px;font-weight:bold">${escapeHtml(invoice.invoice_number)}</div><div style="margin-top:5px;color:#665f58">${new Date(invoice.created_at).toLocaleDateString("en-PH")}</div></div></div><table style="width:100%;margin-top:30px;border-collapse:collapse;font-size:13px"><thead><tr><th style="padding-bottom:9px;text-align:left;color:#8c806d;font-size:10px;letter-spacing:1px;text-transform:uppercase">Item</th><th style="padding-bottom:9px;text-align:center;color:#8c806d;font-size:10px;letter-spacing:1px;text-transform:uppercase">Qty</th><th style="padding-bottom:9px;text-align:right;color:#8c806d;font-size:10px;letter-spacing:1px;text-transform:uppercase">Amount</th></tr></thead><tbody>${rows}</tbody></table><div style="margin-top:22px;margin-left:auto;max-width:280px;font-size:13px"><div style="display:flex;justify-content:space-between;padding:5px 0"><span>Subtotal</span><strong>PHP ${Number(invoice.subtotal).toFixed(2)}</strong></div><div style="display:flex;justify-content:space-between;padding:5px 0"><span>Shipping</span><strong>PHP ${Number(invoice.shipping_fee).toFixed(2)}</strong></div><div style="display:flex;justify-content:space-between;padding:5px 0;color:#8c806d"><span>Discount</span><strong>- PHP ${Number(invoice.discount_amount).toFixed(2)}</strong></div><div style="display:flex;justify-content:space-between;margin-top:8px;padding-top:12px;border-top:2px solid #2d2926;font-size:17px"><strong>Total</strong><strong>PHP ${Number(invoice.total).toFixed(2)}</strong></div></div><div style="margin-top:25px;padding:13px 15px;background:#f1ede7;color:#665f58;font-size:12px;line-height:1.6">Payment: <strong>${escapeHtml(invoice.payment_status)}</strong> via ${escapeHtml(invoice.payment_method)}${invoice.notes ? `<br/>${escapeHtml(invoice.notes)}` : ""}</div></div><div style="border-top:1px solid #ded6cc;padding:22px 34px;text-align:center"><div style="font-size:12px;font-weight:900;letter-spacing:3px;color:#2d2926">ABOVE APPRL</div><p style="margin:9px 0 0;font-size:10px;letter-spacing:1px;color:#8c806d">Designed for the everyday ascent.</p></div></div></body></html>`;
}

export async function GET(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.from("admin_invoices").select("*").order("created_at", { ascending: false }).limit(100);
  if (error) return NextResponse.json({ error: "Unable to load invoices." }, { status: 500 });
  return NextResponse.json({ invoices: data ?? [] });
}

export async function POST(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  try {
    const body = await request.json() as Record<string, unknown>;
    const supabase = getSupabaseAdmin();

    if (body.action === "send") {
      const invoiceId = clean(body.invoiceId);
      if (!invoiceId) return NextResponse.json({ error: "Invoice is required." }, { status: 400 });
      const { data: invoice, error: invoiceError } = await supabase.from("admin_invoices").select("*").eq("id", invoiceId).single();
      if (invoiceError || !invoice) return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
      const recipient = clean(invoice.customer_email);
      if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) return NextResponse.json({ error: "Add a valid customer email before sending." }, { status: 400 });
      const smtpHost = process.env.SMTP_HOST;
      const smtpUser = process.env.SMTP_USER;
      const smtpPassword = process.env.SMTP_PASSWORD;
      if (!smtpHost || !smtpUser || !smtpPassword) return NextResponse.json({ error: "Email is not configured. You can still print or save the invoice as PDF." }, { status: 503 });
      const transporter = nodemailer.createTransport({ host: smtpHost, port: Number(process.env.SMTP_PORT ?? 587), secure: process.env.SMTP_SECURE === "true", auth: { user: smtpUser, pass: smtpPassword } });
      const from = process.env.SMTP_FROM ?? smtpUser;
      await transporter.sendMail({ from, to: recipient, replyTo: process.env.STORE_EMAIL ?? smtpUser, subject: `Above Apprl invoice ${invoice.invoice_number}`, text: invoiceText(invoice as InvoiceRow), html: invoiceEmailHtml(invoice as InvoiceRow) });
      const { data: updated, error: updateError } = await supabase.from("admin_invoices").update({ sent_at: new Date().toISOString() }).eq("id", invoiceId).select("*").single();
      if (updateError) throw updateError;
      return NextResponse.json({ ok: true, invoice: updated });
    }

    const orderId = clean(body.orderId);
    let values: Record<string, unknown>;
    if (orderId) {
      const { data: order, error: orderError } = await supabase.from("orders").select("*").eq("id", orderId).single();
      if (orderError || !order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
      const { data: existing } = await supabase.from("admin_invoices").select("*").eq("order_id", orderId).maybeSingle();
      if (existing) return NextResponse.json({ invoice: existing, existing: true });
      let customerEmail = "";
      if (order.user_id) {
        const user = await supabase.auth.admin.getUserById(order.user_id);
        customerEmail = user.data.user?.email ?? "";
      }
      const item: InvoiceItem = { name: order.product_name, code: order.product_code, size: order.size, quantity: Number(order.quantity), unitPrice: amount(order.unit_price) };
      const subtotal = amount(item.quantity * item.unitPrice);
      const shippingFee = amount(order.shipping_fee);
      const discount = amount(order.discount_amount);
      values = {
        order_id: order.id,
        order_type: "online_order",
        customer_name: order.full_name,
        customer_email: customerEmail || null,
        customer_phone: order.contact_number,
        customer_address: [order.address, order.barangay, order.city_municipality || order.destination, order.province, order.postal_code].filter(Boolean).join(", "),
        items: [item],
        subtotal,
        shipping_fee: shippingFee,
        discount_amount: discount,
        total: Math.max(0, subtotal + shippingFee - discount),
        payment_method: order.payment_method === "qr" ? "QR payment" : "Cash on Delivery",
        payment_status: order.payment_status ?? "unpaid",
        notes: order.delivery_notes ?? "",
      };
    } else {
      const customerName = clean(body.customerName);
      const items = normalizeItems(body.items);
      if (!customerName || !items.length) return NextResponse.json({ error: "Customer name and at least one item are required." }, { status: 400 });
      const subtotal = amount(items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0));
      const shippingFee = amount(body.shippingFee);
      const discount = Math.min(amount(body.discountAmount), subtotal + shippingFee);
      values = {
        order_type: body.orderType === "walk_in" ? "walk_in" : "direct_order",
        customer_name: customerName,
        customer_email: clean(body.customerEmail) || null,
        customer_phone: clean(body.customerPhone) || null,
        customer_address: clean(body.customerAddress),
        items,
        subtotal,
        shipping_fee: shippingFee,
        discount_amount: discount,
        total: Math.max(0, subtotal + shippingFee - discount),
        payment_method: clean(body.paymentMethod) || "cash",
        payment_status: clean(body.paymentStatus) || "unpaid",
        notes: clean(body.notes),
      };
    }

    const { data: invoice, error } = await supabase.from("admin_invoices").insert(values).select("*").single();
    if (error) throw error;
    return NextResponse.json({ invoice }, { status: 201 });
  } catch (error) {
    console.error("Admin invoice error", error);
    return NextResponse.json({ error: "Unable to create invoice." }, { status: 500 });
  }
}
