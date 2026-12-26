"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  Clock3,
  Download,
  Eye,
  FileText,
  AlertTriangle,
  PackageCheck,
  RefreshCw,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from "lucide-react";
import { formatPrice } from "@/lib/currency";
import { motion } from "motion/react";
import { InvoiceComposer } from "@/components/admin/InvoiceComposer";

type Order = {
  id: string;
  order_number: string;
  product_name: string;
  product_code: string;
  size: string;
  quantity: number;
  unit_price: number;
  full_name: string;
  contact_number: string;
  destination: string;
  address: string;
  delivery_notes: string;
  status: string;
  is_preorder?: boolean;
  payment_status?: string;
  payment_method?: "cod" | "qr" | string;
  deposit_amount?: number;
  deposit_status?: "not_required" | "pending" | "verified" | "rejected" | string;
  deposit_verified_at?: string | null;
  receipt_url?: string | null;
  payment_provider?: string | null;
  province?: string;
  city_municipality?: string;
  barangay?: string;
  postal_code?: string;
  package_weight_kg?: number;
  cod_amount?: number;
  shipping_fee?: number;
  shipping_fee_pending?: boolean;
  shipment?: {
    id: string;
    tracking_number?: string | null;
    waybill_url?: string | null;
    shipment_status: string;
    waybill_status?: string | null;
    error_message?: string | null;
  } | null;
  created_at: string;
};

const statuses = [
  "pending",
  "confirmed",
  "preparing",
  "shipped",
  "delivered",
  "cancelled",
  "returned",
];

export function AdminOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [deletingOrder, setDeletingOrder] = useState<Order | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/orders", { cache: "no-store" });
      if (!response.ok) throw new Error("Unable to load orders.");
      setOrders((await response.json()).orders ?? []);
      setError("");
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Unable to load orders.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
    const timer = window.setInterval(loadOrders, 30000);
    return () => window.clearInterval(timer);
  }, [loadOrders]);

  const visibleOrders = useMemo(
    () =>
      orders.filter((order) => {
        const matchesFilter = filter === "all" || order.status === filter;
        const query = search.trim().toLowerCase();
        return (
          matchesFilter &&
          (!query ||
            [
              order.order_number,
              order.full_name,
              order.product_name,
              order.contact_number,
            ].some((value) => value.toLowerCase().includes(query)))
        );
      }),
    [filter, orders, search],
  );

  const pending = orders.filter((order) => order.status === "pending").length;
  const total = orders.reduce(
    (sum, order) => sum + Number(order.unit_price) * order.quantity + Number(order.shipping_fee ?? 0),
    0,
  );

  const updateStatus = async (id: string, status: string) => {
    const response = await fetch("/api/admin/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    const data = await response.json().catch(() => null) as { error?: string; emailSent?: boolean; emailError?: string } | null;
    if (response.ok) {
      setOrders((current) =>
        current.map((order) =>
          order.id === id ? { ...order, status } : order,
        ),
      );
      if (status !== "pending" && data?.emailSent === false) setError(`Order updated, but customer email was not sent: ${data.emailError ?? "check SMTP settings."}`);
      else setError("");
    } else {
      setError(data?.error ?? "Unable to update order.");
    }
  };

  const deleteOrder = async (order: Order) => {
    setDeleteLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/orders", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: order.id }),
      });
      const data = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) throw new Error(data?.error ?? "Unable to delete order.");
      setOrders((current) => current.filter((item) => item.id !== order.id));
      if (selectedOrder?.id === order.id) setSelectedOrder(null);
      setDeletingOrder(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to delete order.");
    } finally {
      setDeleteLoading(false);
    }
  };

  const openInvoice = (order?: Order) => {
    setInvoiceOrder(order ?? null);
    setInvoiceOpen(true);
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <Summary
          label="Total orders"
          value={orders.length}
          icon={ShoppingBag}
        />
        <Summary label="Awaiting review" value={pending} icon={Clock3} accent />
        <Summary
          label="Order value"
          value={formatPrice(total)}
          icon={PackageCheck}
        />
      </div>

      <section className="overflow-hidden rounded-2xl border border-[#deded8] bg-white shadow-[0_12px_35px_rgba(32,36,43,0.05)]">
        <div className="flex flex-col gap-4 border-b border-[#e8e9e4] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <h2 className="text-lg font-semibold">Order management</h2>
            <p className="mt-1 text-xs text-[#85898a]">
              Track every Above Apprl order from checkout to delivery.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => openInvoice()}
              className="flex items-center justify-center gap-2 rounded-lg bg-[#74784f] px-3 py-2 text-xs font-semibold text-white hover:bg-[#626741]"
            >
              <FileText className="h-3.5 w-3.5" /> New invoice
            </button>
            <button
              onClick={() => downloadCsv("orders.csv", orders)}
              className="flex items-center justify-center gap-2 rounded-lg border border-[#dfe0da] px-3 py-2 text-xs font-semibold text-[#626741] hover:bg-[#f2f3ed]"
            >
              <Download className="h-3.5 w-3.5" /> Export
            </button>
            <button
              onClick={() => void loadOrders()}
              className="flex items-center justify-center gap-2 rounded-lg border border-[#dfe0da] px-3 py-2 text-xs font-semibold text-[#626741] hover:bg-[#f2f3ed]"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-b border-[#edede8] bg-[#fbfbf8] p-4 sm:flex-row">
          <label className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9a9d98]" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search order, customer, or product"
              className="w-full rounded-lg border border-[#dfe0da] bg-white py-2.5 pl-9 pr-3 text-xs outline-none focus:border-[#74784f]"
            />
          </label>
          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            className="rounded-lg border border-[#dfe0da] bg-white px-3 py-2.5 text-xs font-semibold capitalize outline-none focus:border-[#74784f]"
          >
            <option value="all">All statuses</option>
            {statuses.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <p className="m-5 rounded-lg border border-[#f0c9bd] bg-[#fff6f2] p-3 text-xs text-[#a5523b]">
            {error}
          </p>
        )}
        {loading ? (
          <div className="p-12 text-center text-sm text-[#85898a]">
            Loading orders...
          </div>
        ) : visibleOrders.length === 0 ? (
          <div className="p-12 text-center">
            <ShoppingBag className="mx-auto h-8 w-8 text-[#b5b8b1]" />
            <p className="mt-3 text-sm font-semibold">No orders found</p>
            <p className="mt-1 text-xs text-[#85898a]">
              New customer orders will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left">
              <thead className="border-b border-[#edede8]">
                <tr>
                  {[
                    "Order",
                    "Customer",
                    "Item",
                    "Total",
                    "Status",
                    "Placed",
                    "Actions",
                  ].map((label) => (
                    <th
                      key={label}
                      className="px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-[#85898a]"
                    >
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f0eb]">
                {visibleOrders.map((order) => (
                  <tr key={order.id} className="transition hover:bg-[#fbfbf8]">
                    <td className="px-5 py-4">
                      <button
                        onClick={() => setSelectedOrder(order)}
                        className="text-left"
                      >
                        <p className="text-sm font-semibold hover:text-[#74784f]">
                          {order.order_number}
                        </p>
                        {order.is_preorder && (
                          <span className="mt-1 inline-flex rounded-full bg-[#eee8d7] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#76652f]">
                            Pre-order
                          </span>
                        )}
                        <p className="mt-1 text-[11px] text-[#85898a]">
                          {order.product_code} · Size {order.size}
                        </p>
                      </button>
                    </td>
                    <td className="px-5 py-4">
                      <button
                        onClick={() => setSelectedOrder(order)}
                        className="group flex items-center gap-2 text-left"
                      >
                        <span>
                          <p className="text-sm font-medium group-hover:text-[#74784f]">
                            {order.full_name}
                          </p>
                          <p className="mt-1 text-[11px] text-[#85898a]">
                            {order.contact_number}
                          </p>
                        </span>
                        <Eye className="h-3.5 w-3.5 text-[#9a9d98] opacity-0 transition group-hover:opacity-100" />
                      </button>
                    </td>
                    <td className="px-5 py-4 text-sm">
                      <p>{order.product_name}</p>
                      <p className="mt-1 text-[11px] text-[#85898a]">
                        Qty {order.quantity}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-sm font-semibold">
                      {formatPrice(Number(order.unit_price) * order.quantity + Number(order.shipping_fee ?? 0))}
                      {order.payment_method === "cod" && (
                        <p className="mt-1 text-[10px] font-semibold text-[#74784f]">
                          COD balance: {formatPrice(Math.max(0, Number(order.unit_price) * order.quantity + Number(order.shipping_fee ?? 0) - Number(order.deposit_amount ?? 0)))}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <div className="relative inline-flex items-center">
                        <select
                          value={order.status}
                          onChange={(event) =>
                            void updateStatus(order.id, event.target.value)
                          }
                          className={`appearance-none rounded-full border-0 py-1.5 pl-3 pr-7 text-[10px] font-bold capitalize outline-none ${statusClass(order.status)}`}
                        >
                          {statuses.map((status) => (
                            <option key={status} value={status}>
                              {status}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="pointer-events-none absolute right-2 h-3 w-3" />
                      </div>
                    </td>
                    <td className="px-5 py-4 text-xs text-[#85898a]">
                      {new Date(order.created_at).toLocaleDateString("en-PH", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => openInvoice(order)}
                        title={`Create invoice for ${order.order_number}`}
                        aria-label={`Create invoice for ${order.order_number}`}
                        className="rounded-md p-2 text-[#626741] hover:bg-[#f2f3ed]"
                      >
                        <FileText className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingOrder(order)}
                        title={`Delete ${order.order_number}`}
                        aria-label={`Delete ${order.order_number}`}
                        className="rounded-md p-2 text-[#ad6250] hover:bg-[#f7e9e4]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selectedOrder && (
        <OrderDetails
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
          onCreateInvoice={() => openInvoice(selectedOrder)}
        />
      )}

      {invoiceOpen && (
        <InvoiceComposer
          order={invoiceOrder}
          onClose={() => {
            setInvoiceOpen(false);
            setInvoiceOrder(null);
          }}
        />
      )}

      {deletingOrder && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-[#11151a]/70 p-3 backdrop-blur-md sm:p-4" onClick={() => !deleteLoading && setDeletingOrder(null)}>
          <motion.div initial={{ opacity: 0, y: 14, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.2, ease: "easeOut" }} className="my-auto max-h-[calc(100dvh-1.5rem)] w-full max-w-md overflow-y-auto overscroll-contain rounded-2xl border border-[#deded8] bg-white shadow-[0_24px_80px_rgba(18,22,27,.28)] sm:max-h-[calc(100dvh-2.5rem)]" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between bg-[#20242b] px-6 py-4 text-white sm:px-7">
              <div className="flex items-center gap-2.5"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#ad6250]/20 text-[#e7a18e]"><AlertTriangle className="h-3.5 w-3.5" /></span><span className="text-[10px] font-bold uppercase tracking-[.2em] text-white/75">Admin confirmation</span></div>
              <button type="button" onClick={() => setDeletingOrder(null)} disabled={deleteLoading} className="rounded-lg p-1.5 text-white/55 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-50" aria-label="Close delete confirmation"><X className="h-4 w-4" /></button>
            </div>
            <div className="p-6 sm:p-7">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#ad6250]">Permanent action</p>
                  <h3 className="mt-2 text-2xl font-semibold tracking-tight text-[#20242b]">Remove this order?</h3>
                </div>
              </div>
              <div className="mt-5 rounded-xl border border-[#ecece6] bg-[#fbfbf8] p-4">
                <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#85898a]">{deletingOrder.order_number}</p>
                <p className="mt-1 text-sm font-semibold text-[#20242b]">{deletingOrder.product_name}</p>
                <p className="mt-1 text-xs text-[#85898a]">{deletingOrder.full_name} · {formatPrice(Number(deletingOrder.unit_price) * deletingOrder.quantity + Number(deletingOrder.shipping_fee ?? 0))}</p>
              </div>
              <p className="mt-4 text-xs leading-5 text-[#777b80]">This permanently removes the order. Reserved stock and voucher usage will be restored when applicable.</p>
              <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button type="button" onClick={() => setDeletingOrder(null)} disabled={deleteLoading} className="rounded-lg border border-[#d9dad4] px-4 py-2.5 text-xs font-semibold text-[#62676a] hover:bg-[#f7f7f4] disabled:opacity-50">Keep order</button>
                <button type="button" onClick={() => void deleteOrder(deletingOrder)} disabled={deleteLoading} className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#ad6250] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#934c3c] disabled:cursor-wait disabled:opacity-60"><Trash2 className="h-3.5 w-3.5" />{deleteLoading ? "Deleting..." : "Delete permanently"}</button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}

function OrderDetails({
  order,
  onClose,
  onCreateInvoice,
}: {
  order: Order;
  onClose: () => void;
  onCreateInvoice: () => void;
}) {
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [messageState, setMessageState] = useState("");
  const [shipmentState, setShipmentState] = useState("");
  const [creatingShipment, setCreatingShipment] = useState(false);
  const [depositState, setDepositState] = useState("");
  const [verifyingDeposit, setVerifyingDeposit] = useState(false);
  const [depositStatus, setDepositStatus] = useState(order.deposit_status ?? "pending");
  const orderTotal = Number(order.unit_price) * order.quantity + Number(order.shipping_fee ?? 0);
  const depositPaid = order.payment_method === "cod" ? Number(order.deposit_amount ?? 0) : 0;
  const remainingBalance = Math.max(0, orderTotal - depositPaid);
  const sendMessage = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!message.trim()) return;
    setSending(true);
    setMessageState("");
    try {
      const response = await fetch("/api/admin/orders/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: order.id, message }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(data.error ?? "Unable to send message.");
      setMessage("");
      setMessageState("Message sent to customer.");
    } catch (error) {
      setMessageState(
        error instanceof Error ? error.message : "Unable to send message.",
      );
    } finally {
      setSending(false);
    }
  };
  const verifyDeposit = async () => {
    setVerifyingDeposit(true);
    setDepositState("");
    try {
      const response = await fetch("/api/admin/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: order.id, action: "verify_deposit" }),
      });
      const data = await response.json() as { error?: string; emailSent?: boolean; emailError?: string };
      if (!response.ok) throw new Error(data.error ?? "Unable to verify deposit.");
      setDepositStatus("verified");
      setDepositState(data.emailSent === false ? `Payment verified, but customer email was not sent: ${data.emailError ?? "check SMTP settings."}` : "Payment verified. Customer was notified.");
    } catch (error) {
      setDepositState(error instanceof Error ? error.message : "Unable to verify deposit.");
    } finally {
      setVerifyingDeposit(false);
    }
  };
  const createShipment = async () => {
    setCreatingShipment(true);
    setShipmentState("");
    try {
      const response = await fetch("/api/admin/orders/shipment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: order.id }),
      });
      const data = (await response.json()) as {
        error?: string;
        shipment?: { tracking_number?: string };
      };
      if (!response.ok)
        throw new Error(data.error ?? "Unable to create J&T shipment.");
      setShipmentState(
        data.shipment?.tracking_number
          ? `Shipment created: ${data.shipment.tracking_number}`
          : "Shipment created.",
      );
    } catch (error) {
      setShipmentState(
        error instanceof Error
          ? error.message
          : "Unable to create J&T shipment.",
      );
    } finally {
      setCreatingShipment(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#17191dcc] p-3 sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="my-auto max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-2xl bg-[#fbfbf8] shadow-2xl sm:max-h-[calc(100dvh-2rem)]">
          <div className="flex items-start justify-between border-b border-[#e4e5df] p-5 sm:p-6">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#74784f]">
              Customer and order details
            </p>
            <h2 className="mt-2 text-xl font-semibold">{order.order_number}</h2>
            {order.is_preorder && (
              <span className="mt-2 inline-flex rounded-full bg-[#eee8d7] px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider text-[#76652f]">
                Pre-order request
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onCreateInvoice} className="inline-flex items-center gap-1.5 rounded-lg border border-[#dfe0da] px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-[#626741] hover:bg-[#f2f3ed]"><FileText className="h-3.5 w-3.5" /> Invoice</button>
            <button
              onClick={onClose}
              aria-label="Close details"
              className="rounded-full p-2 text-[#6d706c] hover:bg-[#edeee8]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
        <div className="border-b border-[#e4e5df] bg-[#f2f3ed] px-5 py-4 sm:px-6">
          <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#626741]">
            J&amp;T shipment fields
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <CopyField label="Receiver name" value={order.full_name} />
            <CopyField label="Mobile number" value={order.contact_number} />
            <CopyField
              label="Address / city"
              value={`${order.address}, ${order.destination}`}
            />
            <CopyField
              label="COD amount"
              value={order.payment_method === "cod" ? formatPrice(remainingBalance) : "Prepaid via QR"}
            />
          </div>
        </div>
        <div className="grid gap-6 p-5 sm:grid-cols-2 sm:p-6">
          <div className="space-y-4">
            <h3 className="text-sm font-semibold">Customer</h3>
            <Detail label="Full name" value={order.full_name} />
            <Detail label="Contact number" value={order.contact_number} />
            <Detail label="Destination / city" value={order.destination} />
            <Detail label="Complete address" value={order.address} />
            <Detail
              label="Delivery notes"
              value={order.delivery_notes || "None"}
            />
          </div>
          <div className="space-y-4">
            <h3 className="text-sm font-semibold">Order</h3>
            <Detail label="Product" value={order.product_name} />
            <Detail label="Order type" value={order.is_preorder ? "Pre-order" : "Regular order"} />
            <Detail label="Product code" value={order.product_code} />
            <Detail label="Size" value={order.size} />
            <Detail label="Quantity" value={String(order.quantity)} />
            <Detail
              label="Total"
              value={formatPrice(orderTotal)}
            />
            <Detail label="Shipping fee" value={order.shipping_fee_pending ? "To be confirmed" : Number(order.shipping_fee ?? 0) === 0 ? "FREE" : formatPrice(Number(order.shipping_fee))} />
            <Detail label="Status" value={order.status} />
            <Detail
              label="Payment status"
              value={order.payment_status ?? "unpaid"}
            />
            <Detail
              label="Payment method"
              value={order.payment_method === "qr" ? "QR payment" : "Cash on Delivery"}
            />
            {(order.payment_method === "qr" || order.payment_method === "cod") && (
              <>
                <Detail label={order.payment_method === "qr" ? "Payment amount" : "Required deposit"} value={formatPrice(Number(order.deposit_amount ?? 0))} />
                <Detail label="Payment verification" value={depositStatus} />
                {order.payment_method === "cod" && <Detail label="Remaining balance" value={formatPrice(remainingBalance)} />}
                {order.receipt_url && (
                  <a href={order.receipt_url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-lg border border-[#dfe0da] bg-[#fbfbf8]">
                    <img src={order.receipt_url} alt="Customer payment receipt" className="max-h-64 w-full object-contain" />
                    <span className="block border-t border-[#dfe0da] px-3 py-2 text-center text-[10px] font-bold uppercase tracking-wider text-[#626741]">Open receipt</span>
                  </a>
                )}
                {depositStatus !== "verified" && order.receipt_url && (
                  <button
                    type="button"
                    onClick={() => void verifyDeposit()}
                    disabled={verifyingDeposit}
                    className="w-full rounded-lg bg-[#74784f] px-4 py-3 text-xs font-bold uppercase tracking-[.12em] text-white hover:bg-[#626741] disabled:cursor-wait disabled:opacity-60"
                  >
                    {verifyingDeposit ? "Verifying..." : order.payment_method === "qr" ? "Verify QR payment" : "Verify 50% deposit"}
                  </button>
                )}
                {depositState && <p className={`text-xs ${depositState.startsWith("Payment verified") ? "text-[#58603c]" : "text-[#a5523b]"}`}>{depositState}</p>}
              </>
            )}
            <Detail
              label="Shipping address"
              value={[
                order.address,
                order.barangay,
                order.city_municipality || order.destination,
                order.province,
                order.postal_code,
              ]
                .filter(Boolean)
                .join(", ")}
            />
            <Detail
              label="Package weight"
              value={`${order.package_weight_kg ?? "Not provided"} kg`}
            />
            <Detail label="Courier" value="J&T Express" />
            <Detail
              label="Shipment status"
              value={order.shipment?.shipment_status ?? "not_created"}
            />
            {order.shipment?.tracking_number && (
              <Detail
                label="Tracking number"
                value={order.shipment.tracking_number}
              />
            )}
          </div>
        </div>
        <div className="border-t border-[#e4e5df] bg-[#f2f3ed] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold">J&T Express</h3>
              <p className="mt-1 text-xs text-[#85898a]">
                Create a shipment after the address and package weight are
                confirmed.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void createShipment()}
              disabled={
                creatingShipment ||
                (!!order.shipment &&
                  order.shipment.shipment_status !== "failed")
              }
              className="rounded-lg bg-[#74784f] px-4 py-2.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {creatingShipment
                ? "Creating..."
                : order.shipment && order.shipment.shipment_status !== "failed"
                  ? "Shipment created"
                  : "Create J&T Shipment"}
            </button>
          </div>
          {shipmentState && (
            <p
              className={`mt-3 text-xs ${shipmentState.startsWith("Shipment created") ? "text-[#58603c]" : "text-[#a5523b]"}`}
            >
              {shipmentState}
            </p>
          )}
          {order.shipment?.waybill_url && (
            <a
              href={order.shipment.waybill_url}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-block text-xs font-semibold text-[#626741] underline"
            >
              Print Waybill
            </a>
          )}
        </div>
        <form
          onSubmit={sendMessage}
          className="border-t border-[#e4e5df] bg-white p-5 sm:p-6"
        >
          <h3 className="text-sm font-semibold">Message customer</h3>
          <p className="mt-1 text-xs text-[#85898a]">
            The customer will receive this message by email.
          </p>
          <textarea
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            rows={4}
            maxLength={2000}
            placeholder="Example: Your order is ready. Please send payment to..."
            className="mt-4 w-full rounded-lg border border-[#dfe0da] bg-[#fbfbf8] p-3 text-sm outline-none focus:border-[#74784f]"
          />
          {messageState && (
            <p
              className={`mt-2 text-xs ${messageState.includes("sent") ? "text-[#58603c]" : "text-[#a5523b]"}`}
            >
              {messageState}
            </p>
          )}
          <div className="mt-3 flex justify-end">
            <button
              disabled={sending || !message.trim()}
              className="rounded-lg bg-[#74784f] px-4 py-2.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {sending ? "Sending..." : "Send message"}
            </button>
          </div>
        </form>
        <div className="flex justify-end border-t border-[#e4e5df] p-5 sm:p-6">
          <button
            onClick={onClose}
            className="rounded-lg bg-[#2d2927] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#46403c]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard?.writeText(value);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1200);
      }}
      className="rounded-lg border border-[#dfe0da] bg-white p-3 text-left hover:border-[#74784f]"
    >
      <p className="text-[9px] font-bold uppercase tracking-widest text-[#85898a]">
        {label}
      </p>
      <p className="mt-1 truncate text-xs font-medium text-[#292c30]">
        {value}
      </p>
      <p className="mt-1 text-[9px] text-[#74784f]">
        {copied ? "Copied" : "Click to copy"}
      </p>
    </button>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-widest text-[#85898a]">
        {label}
      </p>
      <p className="mt-1 whitespace-pre-wrap text-sm text-[#292c30]">{value}</p>
    </div>
  );
}
function Summary({
  label,
  value,
  icon: Icon,
  accent = false,
}: {
  label: string;
  value: string | number;
  icon: React.ElementType;
  accent?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border p-5 shadow-[0_8px_25px_rgba(32,36,43,0.04)] ${accent ? "border-[#74784f] bg-[#74784f] text-white" : "border-[#e0e1dc] bg-white text-[#24272b]"}`}
    >
      <div className="flex items-center gap-3">
        <div
          className={`rounded-xl p-2.5 ${accent ? "bg-white/15" : "bg-[#f1f2ed]"}`}
        >
          <Icon
            className={`h-4 w-4 ${accent ? "text-white" : "text-[#74784f]"}`}
          />
        </div>
        <span
          className={`text-xs ${accent ? "text-white/70" : "text-[#85898a]"}`}
        >
          {label}
        </span>
      </div>
      <p className="mt-4 text-2xl font-semibold tracking-tight">{value}</p>
    </div>
  );
}
function statusClass(status: string) {
  if (status === "pending") return "bg-[#fff0db] text-[#a66327]";
  if (status === "cancelled") return "bg-[#f5e2dc] text-[#a5523b]";
  if (status === "delivered") return "bg-[#e7eadb] text-[#58603c]";
  return "bg-[#e8edf4] text-[#52657a]";
}

function downloadCsv(filename: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return;
  const columns = Object.keys(rows[0]).filter(
    (key) => typeof rows[0][key] !== "object",
  );
  const escape = (value: unknown) =>
    `"${String(value ?? "").replace(/"/g, '""')}"`;
  const csv = [
    columns.join(","),
    ...rows.map((row) =>
      columns.map((column) => escape(row[column])).join(","),
    ),
  ].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
