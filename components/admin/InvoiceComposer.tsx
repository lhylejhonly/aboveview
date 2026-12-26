"use client";

import { useMemo, useState } from "react";
import { Download, FileText, ImageDown, Plus, Printer, Send, Trash2, X } from "lucide-react";
import { formatPrice } from "@/lib/currency";
import { useAdmin } from "@/context/AdminContext";
import type { Product } from "@/types";
import { jsPDF } from "jspdf";

type SourceOrder = {
  id: string;
  order_number: string;
  product_name: string;
  product_code: string;
  size: string;
  quantity: number;
  unit_price: number;
  full_name: string;
  contact_number: string;
  address: string;
  destination: string;
  province?: string;
  city_municipality?: string;
  barangay?: string;
  postal_code?: string;
};

type InvoiceItem = {
  name: string;
  code?: string;
  size?: string;
  quantity: number;
  unitPrice: number;
};

type Invoice = {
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

type DraftItem = InvoiceItem;

export function InvoiceComposer({ order, onClose }: { order?: SourceOrder | null; onClose: () => void }) {
  const { products, loading: productsLoading } = useAdmin();
  const initialAddress = order
    ? [order.address, order.barangay, order.city_municipality || order.destination, order.province, order.postal_code].filter(Boolean).join(", ")
    : "";
  const [orderType, setOrderType] = useState<"walk_in" | "direct_order">(order ? "direct_order" : "walk_in");
  const [customerName, setCustomerName] = useState(order?.full_name ?? "");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState(order?.contact_number ?? "");
  const [customerAddress, setCustomerAddress] = useState(initialAddress);
  const [items, setItems] = useState<DraftItem[]>(order ? [{ name: order.product_name, code: order.product_code, size: order.size, quantity: order.quantity, unitPrice: Number(order.unit_price) }] : [{ name: "", code: "", size: "", quantity: 1, unitPrice: 0 }]);
  const [shippingFee, setShippingFee] = useState(0);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [paymentStatus, setPaymentStatus] = useState("unpaid");
  const [notes, setNotes] = useState(order ? `For order ${order.order_number}` : "");
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [activeItemIndex, setActiveItemIndex] = useState(0);

  const subtotal = useMemo(() => items.reduce((sum, item) => sum + Number(item.quantity || 0) * Number(item.unitPrice || 0), 0), [items]);
  const total = Math.max(0, subtotal + Number(shippingFee || 0) - Number(discountAmount || 0));
  const updateItem = (index: number, key: keyof DraftItem, value: string) => {
    setItems((current) => current.map((item, itemIndex) => itemIndex === index ? {
      ...item,
      [key]: key === "quantity" ? Math.max(1, Number(value) || 1) : key === "unitPrice" ? Math.max(0, Number(value) || 0) : value,
    } : item));
  };

  const chooseProduct = (product: Product) => {
    setItems((current) => current.map((item, index) => index === activeItemIndex ? {
      ...item,
      name: product.name,
      code: product.code,
      size: product.sizes[0] ?? "",
      unitPrice: Number(product.price),
    } : item));
  };

  const visibleProducts = products.filter((product) => {
    const query = productSearch.trim().toLowerCase();
    return !query || product.name.toLowerCase().includes(query) || product.code.toLowerCase().includes(query);
  });

  const createInvoice = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(order ? { orderId: order.id } : { orderType, customerName, customerEmail, customerPhone, customerAddress, items, shippingFee, discountAmount, paymentMethod, paymentStatus, notes }),
      });
      const data = await response.json() as { invoice?: Invoice; error?: string };
      if (!response.ok || !data.invoice) throw new Error(data.error ?? "Unable to create invoice.");
      setInvoice(data.invoice);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create invoice.");
    } finally {
      setLoading(false);
    }
  };

  const sendInvoice = async () => {
    if (!invoice) return;
    setSending(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/invoices", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "send", invoiceId: invoice.id }) });
      const data = await response.json() as { invoice?: Invoice; error?: string };
      if (!response.ok) throw new Error(data.error ?? "Unable to send invoice.");
      setInvoice((current) => current ? { ...current, sent_at: data.invoice?.sent_at ?? new Date().toISOString() } : current);
      setMessage("Invoice sent successfully.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to send invoice.");
    } finally {
      setSending(false);
    }
  };

  return <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-[#11151a]/70 p-3 backdrop-blur-md sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="my-auto max-h-[calc(100dvh-1.5rem)] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#deded8] bg-[#fbfbf8] shadow-[0_24px_80px_rgba(18,22,27,.28)] sm:max-h-[calc(100dvh-2.5rem)]">
      <div className="flex items-center justify-between bg-[#20242b] px-5 py-4 text-white sm:px-7">
        <div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-white/60">Admin billing</p><h2 className="mt-1 text-lg font-semibold">{invoice ? invoice.invoice_number : order ? `Invoice for ${order.order_number}` : "New invoice"}</h2></div>
        <button type="button" onClick={onClose} className="rounded-lg p-2 text-white/60 hover:bg-white/10 hover:text-white" aria-label="Close invoice"><X className="h-5 w-5" /></button>
      </div>

      {!invoice ? <form onSubmit={createInvoice} className="space-y-5 p-5 sm:p-7">
        <div className="rounded-xl border border-[#dfe0da] bg-white p-4"><p className="text-xs font-semibold text-[#24272b]">Use this for walk-in customers or direct orders.</p><p className="mt-1 text-xs leading-5 text-[#85898a]">After creating it, you can print/save as PDF or send it by email.</p></div>
        {!order && <label className="block text-xs font-semibold text-[#555a5e]">Order type<select value={orderType} onChange={(event) => setOrderType(event.target.value as "walk_in" | "direct_order")} className={inputClass}><option value="walk_in">Walk-in</option><option value="direct_order">Direct order</option></select></label>}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-[#555a5e]">Customer name<input required value={customerName} onChange={(event) => setCustomerName(event.target.value)} className={inputClass} placeholder="Juan Dela Cruz" /></label>
          <label className="block text-xs font-semibold text-[#555a5e]">Email <span className="font-normal text-[#85898a]">(optional for print)</span><input type="email" value={customerEmail} onChange={(event) => setCustomerEmail(event.target.value)} className={inputClass} placeholder="customer@email.com" /></label>
          <label className="block text-xs font-semibold text-[#555a5e]">Contact number<input value={customerPhone} onChange={(event) => setCustomerPhone(event.target.value)} className={inputClass} placeholder="09xx xxx xxxx" /></label>
          <label className="block text-xs font-semibold text-[#555a5e]">Address<input value={customerAddress} onChange={(event) => setCustomerAddress(event.target.value)} className={inputClass} placeholder="Optional address" /></label>
        </div>

        <div><div className="mb-2 flex items-center justify-between"><div><p className="text-xs font-semibold text-[#555a5e]">Items</p><p className="mt-1 text-[11px] font-normal text-[#85898a]">Click a product to add it to item {activeItemIndex + 1}.</p></div><button type="button" onClick={() => { setItems((current) => [...current, { name: "", code: "", size: "", quantity: 1, unitPrice: 0 }]); setActiveItemIndex(items.length); }} className="inline-flex items-center gap-1 text-xs font-semibold text-[#626741] hover:text-[#20242b]"><Plus className="h-3.5 w-3.5" />Add item</button></div><div className="rounded-xl border border-[#dfe0da] bg-[#f7f8f3] p-3"><div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><p className="text-[11px] font-bold uppercase tracking-wider text-[#626741]">Product catalog</p><input value={productSearch} onChange={(event) => setProductSearch(event.target.value)} className="w-full rounded-lg border border-[#dfe0da] bg-white px-3 py-2 text-xs outline-none focus:border-[#74784f] sm:w-56" placeholder="Search product or code" /></div>{productsLoading ? <p className="mt-3 text-xs text-[#85898a]">Loading products...</p> : visibleProducts.length === 0 ? <p className="mt-3 text-xs text-[#85898a]">No products found. Add products first in Admin → Products.</p> : <div className="mt-3 grid max-h-56 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">{visibleProducts.map((product) => <button type="button" key={product.id} onClick={() => chooseProduct(product)} className="flex items-center gap-2 rounded-lg border border-[#e1e2dc] bg-white p-2 text-left transition hover:border-[#74784f] hover:bg-[#f2f3ed]"><img src={product.frontImage} alt="" className="h-11 w-9 shrink-0 rounded object-cover" /><span className="min-w-0"><span className="block truncate text-[11px] font-semibold text-[#24272b]">{product.name}</span><span className="mt-1 block text-[10px] text-[#85898a]">{product.code}</span><span className="mt-1 block text-[11px] font-semibold text-[#626741]">{formatPrice(Number(product.price))}</span></span></button>)}</div>}</div><div className="mt-3 space-y-3">{items.map((item, index) => <div key={index} onClick={() => setActiveItemIndex(index)} className={`rounded-xl border bg-white p-3 ${activeItemIndex === index ? "border-[#74784f] ring-1 ring-[#74784f]/20" : "border-[#e2e3dd]"}`}><div className="mb-2 flex items-center justify-between"><p className="text-[10px] font-bold uppercase tracking-wider text-[#626741]">Item {index + 1}{activeItemIndex === index ? " · selected" : ""}</p>{items.length > 1 && <button type="button" onClick={() => { setItems((current) => current.filter((_, itemIndex) => itemIndex !== index)); setActiveItemIndex((current) => Math.max(0, Math.min(current, items.length - 2))); }} className="rounded-lg p-1.5 text-[#ad6250] hover:bg-[#f7e9e4]" aria-label="Remove item"><Trash2 className="h-4 w-4" /></button>}</div><div className="grid gap-2 sm:grid-cols-[1.6fr_.7fr_.7fr_.5fr_.8fr]"><input required value={item.name} onFocus={() => setActiveItemIndex(index)} onChange={(event) => updateItem(index, "name", event.target.value)} className={inputClass} placeholder="Product name" /><input value={item.code} onFocus={() => setActiveItemIndex(index)} onChange={(event) => updateItem(index, "code", event.target.value)} className={inputClass} placeholder="Code" /><select value={item.size} onFocus={() => setActiveItemIndex(index)} onChange={(event) => updateItem(index, "size", event.target.value)} className={inputClass}><option value="">Size</option>{(products.find((product) => product.code === item.code)?.sizes ?? []).map((size) => <option key={size} value={size}>{size}</option>)}{item.size && !(products.find((product) => product.code === item.code)?.sizes ?? []).includes(item.size) && <option value={item.size}>{item.size}</option>}</select><input required type="number" min="1" value={item.quantity} onFocus={() => setActiveItemIndex(index)} onChange={(event) => updateItem(index, "quantity", event.target.value)} className={inputClass} placeholder="Qty" /><input required type="number" min="0" step="0.01" value={item.unitPrice} onFocus={() => setActiveItemIndex(index)} onChange={(event) => updateItem(index, "unitPrice", event.target.value)} className={inputClass} placeholder="Price" /></div></div>)}</div></div>
        <div className="grid gap-3 sm:grid-cols-4"><label className="block text-xs font-semibold text-[#555a5e]">Shipping<input type="number" min="0" step="0.01" value={shippingFee} onChange={(event) => setShippingFee(Number(event.target.value) || 0)} className={inputClass} /></label><label className="block text-xs font-semibold text-[#555a5e]">Discount<input type="number" min="0" step="0.01" value={discountAmount} onChange={(event) => setDiscountAmount(Number(event.target.value) || 0)} className={inputClass} /></label><label className="block text-xs font-semibold text-[#555a5e]">Payment method<select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)} className={inputClass}><option value="cash">Cash</option><option value="gcash">GCash</option><option value="bank_transfer">Bank transfer</option><option value="qr">QR payment</option><option value="cod">COD</option></select></label><label className="block text-xs font-semibold text-[#555a5e]">Payment status<select value={paymentStatus} onChange={(event) => setPaymentStatus(event.target.value)} className={inputClass}><option value="unpaid">Unpaid</option><option value="paid">Paid</option><option value="partial">Partial</option></select></label></div>
        <label className="block text-xs font-semibold text-[#555a5e]">Notes<textarea rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} className={inputClass} placeholder="Optional notes" /></label>
        <div className="flex items-center justify-between border-t border-[#e4e5df] pt-4"><div><p className="text-xs text-[#85898a]">Invoice total</p><p className="mt-1 text-xl font-semibold text-[#20242b]">{formatPrice(total)}</p></div><button disabled={loading} className="rounded-lg bg-[#74784f] px-5 py-3 text-xs font-bold uppercase tracking-[.1em] text-white hover:bg-[#626741] disabled:cursor-wait disabled:opacity-60">{loading ? "Creating..." : "Create invoice"}</button></div>
        {message && <p className="rounded-lg border border-[#f0c9bd] bg-[#fff6f2] p-3 text-xs text-[#a5523b]">{message}</p>}
      </form> : <InvoicePreview invoice={invoice} sending={sending} message={message} onPrint={() => printInvoice(invoice)} onSend={() => void sendInvoice()} />}
    </div>
  </div>;
}

function InvoicePreview({ invoice, sending, message, onPrint, onSend }: { invoice: Invoice; sending: boolean; message: string; onPrint: () => void; onSend: () => void }) {
  return <div className="p-5 sm:p-7"><div className="rounded-xl border border-[#deded8] bg-white p-5 sm:p-7"><div className="flex flex-col justify-between gap-5 sm:flex-row"><div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#85898a]">Bill to</p><p className="mt-2 text-lg font-semibold text-[#20242b]">{invoice.customer_name}</p><p className="mt-1 text-xs text-[#777b80]">{invoice.customer_email || invoice.customer_phone || "No email or phone added"}</p><p className="mt-1 text-xs text-[#777b80]">{invoice.customer_address || "No address added"}</p></div><div className="sm:text-right"><p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#85898a]">Invoice</p><p className="mt-2 text-lg font-semibold text-[#20242b]">{invoice.invoice_number}</p><p className="mt-1 text-xs text-[#777b80]">{new Date(invoice.created_at).toLocaleDateString("en-PH")}</p></div></div><div className="mt-6 divide-y divide-[#ecece6] border-y border-[#ecece6]">{invoice.items.map((item, index) => <div key={index} className="flex items-center justify-between gap-3 py-3 text-sm"><div><p className="font-medium">{item.name}{item.size ? ` · ${item.size}` : ""}</p><p className="mt-1 text-xs text-[#85898a]">Qty {item.quantity} · {formatPrice(Number(item.unitPrice))} each</p></div><p className="font-semibold">{formatPrice(Number(item.quantity) * Number(item.unitPrice))}</p></div>)}</div><div className="ml-auto mt-5 max-w-xs space-y-2 text-sm"><div className="flex justify-between"><span className="text-[#777b80]">Subtotal</span><span>{formatPrice(Number(invoice.subtotal))}</span></div><div className="flex justify-between"><span className="text-[#777b80]">Shipping</span><span>{formatPrice(Number(invoice.shipping_fee))}</span></div><div className="flex justify-between"><span className="text-[#777b80]">Discount</span><span>- {formatPrice(Number(invoice.discount_amount))}</span></div><div className="flex justify-between border-t border-[#20242b] pt-3 text-base font-bold"><span>Total</span><span>{formatPrice(Number(invoice.total))}</span></div></div><div className="mt-5 rounded-lg bg-[#f2f3ed] p-3 text-xs text-[#62676a]">{invoice.payment_status} via {invoice.payment_method}{invoice.notes ? ` · ${invoice.notes}` : ""}</div></div><div className="mt-5 flex flex-wrap justify-end gap-2"><button type="button" onClick={() => void downloadInvoiceImage(invoice)} className="inline-flex items-center gap-2 rounded-lg border border-[#dfe0da] px-4 py-2.5 text-xs font-semibold text-[#626741] hover:bg-[#f2f3ed]"><ImageDown className="h-3.5 w-3.5" />Download Image</button><button type="button" onClick={() => void downloadInvoice(invoice)} className="inline-flex items-center gap-2 rounded-lg border border-[#dfe0da] px-4 py-2.5 text-xs font-semibold text-[#626741] hover:bg-[#f2f3ed]"><Download className="h-3.5 w-3.5" />Download PDF</button><button type="button" onClick={onPrint} className="inline-flex items-center gap-2 rounded-lg border border-[#dfe0da] px-4 py-2.5 text-xs font-semibold text-[#626741] hover:bg-[#f2f3ed]"><Printer className="h-3.5 w-3.5" />Print</button><button type="button" disabled={sending || !invoice.customer_email} onClick={onSend} title={invoice.customer_email ? "Send invoice by email" : "Add an email to send the invoice"} className="inline-flex items-center gap-2 rounded-lg bg-[#74784f] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#626741] disabled:cursor-not-allowed disabled:opacity-50"><Send className="h-3.5 w-3.5" />{sending ? "Sending..." : invoice.sent_at ? "Send again" : "Send invoice"}</button></div>{message && <p className={`mt-3 rounded-lg border p-3 text-xs ${message.includes("successfully") ? "border-[#cfdcc8] bg-[#f0f5ed] text-[#4d633e]" : "border-[#f0c9bd] bg-[#fff6f2] text-[#a5523b]"}`}>{message}</p>}</div>;
}

function printInvoice(invoice: Invoice) {
  const popup = window.open("", "_blank", "noopener,noreferrer,width=820,height=900");
  if (!popup) return;
  const rows = invoice.items.map((item) => `<tr><td>${escapePrint(item.name)}${item.size ? ` (${escapePrint(item.size)})` : ""}</td><td class="center">${item.quantity}</td><td class="right">PHP ${(Number(item.quantity) * Number(item.unitPrice)).toFixed(2)}</td></tr>`).join("");
  popup.document.write(`<!doctype html><html><head><title>${escapePrint(invoice.invoice_number)}</title><style>body{font-family:Arial,sans-serif;color:#292727;margin:0;padding:42px;background:#fff}main{max-width:700px;margin:0 auto}.logo{width:48px;height:48px;object-fit:contain;vertical-align:middle;margin-right:12px}.brand{font-size:25px;font-weight:900;letter-spacing:5px;display:inline-block;vertical-align:middle}.muted{color:#777;margin-top:6px;font-size:12px}.top{display:flex;justify-content:space-between;gap:30px;border-bottom:2px solid #292727;padding-bottom:28px}.label{font-size:10px;text-transform:uppercase;letter-spacing:2px;color:#777;margin-top:30px}h1{font-size:28px;margin:7px 0 0}table{width:100%;border-collapse:collapse;margin-top:28px}th{font-size:10px;text-align:left;text-transform:uppercase;letter-spacing:1px;color:#777;padding:10px 0;border-bottom:1px solid #ddd}td{padding:13px 0;border-bottom:1px solid #eee}.center{text-align:center}.right{text-align:right}.totals{margin:24px 0 0 auto;width:260px}.line{display:flex;justify-content:space-between;padding:5px 0}.grand{border-top:2px solid #292727;margin-top:8px;padding-top:12px;font-size:18px;font-weight:700}.note{margin-top:28px;background:#f3f2ed;padding:14px;font-size:12px;color:#555}@media print{body{padding:0}.no-print{display:none}}</style></head><body><main><div class="top"><div><img class="logo" src="/images/logo.png" alt="Above Apprl logo"><div class="brand">ABOVE APPRL<div class="muted">APPRL / INVOICE</div></div></div><div style="text-align:right"><div class="label" style="margin-top:0">Invoice</div><h1>${escapePrint(invoice.invoice_number)}</h1><div class="muted">${new Date(invoice.created_at).toLocaleDateString("en-PH")}</div></div></div><div style="display:flex;justify-content:space-between;gap:30px"><div><div class="label">Bill to</div><strong style="display:block;margin-top:8px">${escapePrint(invoice.customer_name)}</strong><div class="muted">${escapePrint(invoice.customer_email || invoice.customer_phone || "")}</div><div class="muted">${escapePrint(invoice.customer_address)}</div></div></div><table><thead><tr><th>Item</th><th class="center">Qty</th><th class="right">Amount</th></tr></thead><tbody>${rows}</tbody></table><div class="totals"><div class="line"><span>Subtotal</span><span>PHP ${Number(invoice.subtotal).toFixed(2)}</span></div><div class="line"><span>Shipping</span><span>PHP ${Number(invoice.shipping_fee).toFixed(2)}</span></div><div class="line"><span>Discount</span><span>- PHP ${Number(invoice.discount_amount).toFixed(2)}</span></div><div class="line grand"><span>Total</span><span>PHP ${Number(invoice.total).toFixed(2)}</span></div></div><div class="note">Payment: ${escapePrint(invoice.payment_status)} via ${escapePrint(invoice.payment_method)}${invoice.notes ? `<br>${escapePrint(invoice.notes)}` : ""}</div></main><script>window.onload=function(){window.focus();window.print()}</script></body></html>`);
  popup.document.close();
}

async function downloadInvoice(invoice: Invoice) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const right = pageWidth - 18;
  let logoData: string | null = null;
  try {
    logoData = await loadImageData("/images/logo.png");
  } catch {
    // The text brand below is still a valid fallback if the logo asset fails.
  }
  let y = 20;
  if (logoData) doc.addImage(logoData, "PNG", 18, 8, 25, 25);
  doc.setTextColor(45, 41, 38);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.text("ABOVE APPRL", logoData ? 48 : 18, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(140, 128, 109);
  doc.text("APPRL / INVOICE", logoData ? 48 : 18, y + 7);
  doc.setTextColor(45, 41, 38);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(invoice.invoice_number, right, y, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(119, 119, 119);
  doc.text(new Date(invoice.created_at).toLocaleDateString("en-PH"), right, y + 7, { align: "right" });
  y = 38;
  doc.setDrawColor(45, 41, 38);
  doc.setLineWidth(0.6);
  doc.line(18, y, right, y);
  y += 14;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(140, 128, 109);
  doc.text("BILL TO", 18, y);
  y += 7;
  doc.setFontSize(12);
  doc.setTextColor(45, 41, 38);
  doc.text(invoice.customer_name, 18, y);
  y += 6;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(102, 95, 88);
  const customerLines = doc.splitTextToSize([invoice.customer_email || invoice.customer_phone || "", invoice.customer_address || ""].filter(Boolean).join("\n"), 90);
  doc.text(customerLines, 18, y);
  y += Math.max(12, customerLines.length * 5 + 8);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(140, 128, 109);
  doc.text("ITEM", 18, y);
  doc.text("QTY", 135, y, { align: "right" });
  doc.text("AMOUNT", right, y, { align: "right" });
  y += 4;
  doc.setDrawColor(225, 221, 214);
  doc.line(18, y, right, y);
  y += 8;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  for (const item of invoice.items) {
    if (y > 260) {
      doc.addPage();
      y = 20;
    }
    const itemLabel = `${item.name}${item.size ? ` (${item.size})` : ""}`;
    const itemLines = doc.splitTextToSize(itemLabel, 100);
    doc.setTextColor(45, 41, 38);
    doc.text(itemLines, 18, y);
    doc.setTextColor(80, 75, 70);
    doc.text(String(item.quantity), 135, y, { align: "right" });
    doc.text(`PHP ${(Number(item.quantity) * Number(item.unitPrice)).toFixed(2)}`, right, y, { align: "right" });
    y += Math.max(8, itemLines.length * 5 + 3);
    doc.setDrawColor(238, 235, 230);
    doc.line(18, y - 3, right, y - 3);
  }
  y += 8;
  const totalRows = [
    ["Subtotal", `PHP ${Number(invoice.subtotal).toFixed(2)}`],
    ["Shipping", `PHP ${Number(invoice.shipping_fee).toFixed(2)}`],
    ["Discount", `- PHP ${Number(invoice.discount_amount).toFixed(2)}`],
  ];
  doc.setFontSize(9);
  doc.setTextColor(102, 95, 88);
  for (const [label, value] of totalRows) {
    doc.text(label, 125, y, { align: "right" });
    doc.text(value, right, y, { align: "right" });
    y += 6;
  }
  doc.setDrawColor(45, 41, 38);
  doc.setLineWidth(0.5);
  doc.line(125, y, right, y);
  y += 8;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(45, 41, 38);
  doc.text("Total", 125, y, { align: "right" });
  doc.text(`PHP ${Number(invoice.total).toFixed(2)}`, right, y, { align: "right" });
  y += 14;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(102, 95, 88);
  const payment = `Payment: ${invoice.payment_status} via ${invoice.payment_method}${invoice.notes ? `\n${invoice.notes}` : ""}`;
  const paymentLines = doc.splitTextToSize(payment, pageWidth - 36);
  doc.setFillColor(241, 237, 231);
  doc.rect(18, y - 5, pageWidth - 36, paymentLines.length * 5 + 10, "F");
  doc.text(paymentLines, 23, y + 2);
  doc.save(`${invoice.invoice_number}.pdf`);
}

async function downloadInvoiceImage(invoice: Invoice) {
  const logoData = await loadImageData("/images/logo.png").catch(() => "");
  const width = 1200;
  const height = Math.max(1250, 850 + invoice.items.length * 86);
  const itemRows = invoice.items.map((item, index) => {
    const y = 470 + index * 78;
    return `<line x1="70" y1="${y + 35}" x2="1130" y2="${y + 35}" stroke="#e6e1da"/><text x="70" y="${y}" class="item">${escapePrint(`${item.name}${item.size ? ` · ${item.size}` : ""}`)}</text><text x="840" y="${y}" class="item center">${item.quantity}</text><text x="1130" y="${y}" class="item right">PHP ${(Number(item.quantity) * Number(item.unitPrice)).toFixed(2)}</text>`;
  }).join("");
  const totalsY = 510 + invoice.items.length * 78;
  const logo = logoData ? `<image href="${logoData}" x="70" y="58" width="90" height="90" preserveAspectRatio="xMidYMid meet"/>` : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="#ffffff"/><style>.brand{font:900 38px Arial,sans-serif;letter-spacing:6px;fill:#2d2926}.small{font:16px Arial,sans-serif;letter-spacing:2px;fill:#8c806d}.label{font:700 14px Arial,sans-serif;letter-spacing:2px;fill:#8c806d}.value{font:700 22px Arial,sans-serif;fill:#2d2926}.muted{font:16px Arial,sans-serif;fill:#665f58}.item{font:18px Arial,sans-serif;fill:#2d2926}.center{text-anchor:middle}.right{text-anchor:end}.total{font:700 26px Arial,sans-serif;fill:#2d2926}</style>${logo}<text x="185" y="105" class="brand">ABOVE APPRL</text><text x="185" y="135" class="small">APPRL / INVOICE</text><text x="1130" y="95" class="label" text-anchor="end">INVOICE</text><text x="1130" y="130" class="value" text-anchor="end">${escapePrint(invoice.invoice_number)}</text><text x="1130" y="158" class="muted" text-anchor="end">${escapePrint(new Date(invoice.created_at).toLocaleDateString("en-PH"))}</text><line x1="70" y1="190" x2="1130" y2="190" stroke="#2d2926" stroke-width="3"/><text x="70" y="245" class="label">BILL TO</text><text x="70" y="282" class="value">${escapePrint(invoice.customer_name)}</text><text x="70" y="312" class="muted">${escapePrint(invoice.customer_email || invoice.customer_phone || "")}</text><text x="70" y="340" class="muted">${escapePrint(invoice.customer_address || "")}</text><text x="70" y="420" class="label">ITEM</text><text x="840" y="420" class="label center">QTY</text><text x="1130" y="420" class="label right">AMOUNT</text>${itemRows}<line x1="750" y1="${totalsY + 12}" x2="1130" y2="${totalsY + 12}" stroke="#2d2926" stroke-width="2"/><text x="900" y="${totalsY + 48}" class="muted" text-anchor="end">Subtotal</text><text x="1130" y="${totalsY + 48}" class="muted right">PHP ${Number(invoice.subtotal).toFixed(2)}</text><text x="900" y="${totalsY + 78}" class="muted" text-anchor="end">Shipping</text><text x="1130" y="${totalsY + 78}" class="muted right">PHP ${Number(invoice.shipping_fee).toFixed(2)}</text><text x="900" y="${totalsY + 108}" class="muted" text-anchor="end">Discount</text><text x="1130" y="${totalsY + 108}" class="muted right">- PHP ${Number(invoice.discount_amount).toFixed(2)}</text><line x1="750" y1="${totalsY + 132}" x2="1130" y2="${totalsY + 132}" stroke="#2d2926" stroke-width="3"/><text x="900" y="${totalsY + 176}" class="total" text-anchor="end">TOTAL</text><text x="1130" y="${totalsY + 176}" class="total right">PHP ${Number(invoice.total).toFixed(2)}</text><rect x="70" y="${totalsY + 225}" width="1060" height="82" rx="10" fill="#f1ede7"/><text x="95" y="${totalsY + 260}" class="muted">Payment: ${escapePrint(invoice.payment_status)} via ${escapePrint(invoice.payment_method)}</text>${invoice.notes ? `<text x="95" y="${totalsY + 288}" class="muted">${escapePrint(invoice.notes)}</text>` : ""}<text x="600" y="${height - 42}" class="small" text-anchor="middle">ABOVE APPRL · DESIGNED FOR THE EVERYDAY ASCENT</text></svg>`;
  const imageUrl = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const image = new Image();
    image.src = imageUrl;
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("Unable to render invoice image."));
    });
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Unable to create invoice image.");
    context.drawImage(image, 0, 0);
    const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!png) throw new Error("Unable to download invoice image.");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(png);
    link.download = `${invoice.invoice_number}.png`;
    link.click();
    URL.revokeObjectURL(link.href);
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

function loadImageData(url: string) {
  return fetch(url).then((response) => {
    if (!response.ok) throw new Error("Unable to load image.");
    return response.blob();
  }).then((blob) => new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Unable to read image."));
    reader.onerror = () => reject(reader.error ?? new Error("Unable to read image."));
    reader.readAsDataURL(blob);
  }));
}

function escapePrint(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);
}

const inputClass = "mt-1 w-full rounded-lg border border-[#dfe0da] bg-white px-3 py-2.5 text-sm font-normal outline-none focus:border-[#74784f]";
