"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  Banknote,
  LockKeyhole,
  LogIn,
  Mail,
  MapPin,
  PackageCheck,
  QrCode,
  ShoppingBag,
  TicketPercent,
  X,
} from "lucide-react";
import { Product } from "@/types";
import { formatPrice } from "@/lib/currency";
import { supabase } from "@/lib/supabase";
import { getProductSizeStock } from "@/lib/inventory";
import { PhilippineAddressFields } from "@/components/PhilippineAddressFields";
import { WELCOME_OFFER_ENABLED } from "@/lib/welcome-offer";

interface CustomerOrderModalProps {
  product: Product | null;
  initialSize?: string;
  onClose: () => void;
  onOpenProfile: () => void;
}
type PaymentMethod = "qr" | "cod";
interface CustomerProfile {
  full_name: string;
  contact_number: string;
  destination: string;
  address: string;
  delivery_notes: string;
}
interface ShippingDetails {
  region: string;
  province: string;
  city_municipality: string;
  barangay: string;
  postal_code: string;
  package_weight_kg: string;
}
interface SavedCheckoutAddress extends CustomerProfile {
  id: string;
  label: string;
  is_default: boolean;
  region: string;
  province: string;
  city_municipality: string;
  barangay: string;
  postal_code: string;
}

const emptyProfile: CustomerProfile = {
  full_name: "",
  contact_number: "",
  destination: "",
  address: "",
  delivery_notes: "",
};
const emptyShipping: ShippingDetails = {
  region: "",
  province: "",
  city_municipality: "",
  barangay: "",
  postal_code: "",
  package_weight_kg: "0.5",
};
const isMissingCustomerProfilesTable = (
  error: { code?: string; message?: string } | null,
) =>
  error?.code === "PGRST205" ||
  error?.message?.includes("public.customer_profiles") === true;

export function CustomerOrderModal({
  product,
  initialSize,
  onClose,
  onOpenProfile,
}: CustomerOrderModalProps) {
  const [email, setEmail] = useState("");
  const [profile, setProfile] = useState<CustomerProfile>(emptyProfile);
  const [shipping, setShipping] = useState<ShippingDetails>(emptyShipping);
  const [size, setSize] = useState(initialSize || product?.sizes[0] || "M");
  const [quantity, setQuantity] = useState(1);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("qr");
  const [qrPaymentModalOpen, setQrPaymentModalOpen] = useState(false);
  const [paymentAcknowledged, setPaymentAcknowledged] = useState(false);
  const [receiptPath, setReceiptPath] = useState("");
  const [receiptName, setReceiptName] = useState("");
  const [receiptUploading, setReceiptUploading] = useState(false);
  const [receiptChecking, setReceiptChecking] = useState(false);
  const [receiptError, setReceiptError] = useState("");
  const [userId, setUserId] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submittedOrder, setSubmittedOrder] = useState<string | null>(null);
  const [voucherCode, setVoucherCode] = useState("");
  const [voucherApplied, setVoucherApplied] = useState(false);
  const [voucherMessage, setVoucherMessage] = useState("");
  const [voucherDiscountPercent, setVoucherDiscountPercent] = useState(0);
  const [orderConfirmationOpen, setOrderConfirmationOpen] = useState(false);
  const [shippingQuoteReference, setShippingQuoteReference] = useState("");
  const [shippingFee, setShippingFee] = useState(0);
  const [shippingFeePending, setShippingFeePending] = useState(false);
  const [shippingEstimate, setShippingEstimate] = useState("");
  const [shippingLoading, setShippingLoading] = useState(false);
  const [savedAddresses, setSavedAddresses] = useState<SavedCheckoutAddress[]>([]);
  const [savedAddressId, setSavedAddressId] = useState("");
  const [addressRequiredOpen, setAddressRequiredOpen] = useState(false);

  const applyWelcomeOfferIfEligible = async (customerId: string) => {
    const { data, error: ordersError } = await supabase
      .from("orders")
      .select("id")
      .eq("user_id", customerId)
      .neq("status", "cancelled")
      .limit(1);
    if (ordersError || (data && data.length > 0)) return;
    setVoucherCode("WELCOME5");
    setVoucherDiscountPercent(5);
    setVoucherApplied(true);
    setVoucherMessage("New customer offer applied: 5% off your first order.");
  };

  useEffect(() => {
    if (!product) return;
    document.body.style.overflow = "hidden";
    setSize(initialSize || product.sizes[0] || "M");
    setShipping(emptyShipping);
    setShippingQuoteReference("");
    setShippingFee(0);
    setShippingFeePending(false);
    setShippingEstimate("");
    setSavedAddressId("");
    setSavedAddresses([]);
    setQrPaymentModalOpen(false);
    setPaymentAcknowledged(false);
    setReceiptPath("");
    setReceiptName("");
    setReceiptChecking(false);
    setReceiptError("");
    setMessage("");
    setError("");
    setSubmittedOrder(null);
    let savedVoucher = "";
    try { savedVoucher = localStorage.getItem("above_selected_voucher") ?? ""; } catch {}
    setVoucherCode(savedVoucher);
    setVoucherApplied(false);
    setVoucherMessage("");
    setVoucherDiscountPercent(0);
    setAuthLoading(true);
    const loadCustomer = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const confirmedSession = session?.user?.email_confirmed_at
        ? session
        : null;
      if (session && !confirmedSession) await supabase.auth.signOut();
      setUserId(confirmedSession?.user.id ?? null);
      if (confirmedSession?.user) {
        setEmail(confirmedSession.user.email ?? "");
        const [{ data, error: profileError }, { data: addressRows }] = await Promise.all([
          supabase.from("customer_profiles").select("full_name, contact_number, destination, address, delivery_notes").eq("id", confirmedSession.user.id).maybeSingle(),
          supabase.from("customer_addresses").select("id, label, full_name, contact_number, destination, address, delivery_notes, region, province, city_municipality, barangay, postal_code, is_default").eq("user_id", confirmedSession.user.id).order("is_default", { ascending: false }).order("updated_at", { ascending: false }),
        ]);
        const saved = (addressRows ?? []) as SavedCheckoutAddress[];
        setSavedAddresses(saved);
        const defaultAddress = saved.find((item) => item.is_default) ?? saved[0];
        if (!profileError && data) {
          setProfile((current) => ({ ...current, ...data }));
        }
        if (defaultAddress) {
          applySavedAddress(defaultAddress);
        } else {
          setSavedAddressId("");
          setProfile((current) => ({ ...current, destination: "", address: "" }));
          setShipping(emptyShipping);
        }
        if (!savedVoucher) {
          const offerResponse = await fetch('/api/vouchers/validate', { cache: 'no-store' });
          const offerData = await offerResponse.json() as { welcomeOfferEnabled?: boolean };
          if (offerData.welcomeOfferEnabled) await applyWelcomeOfferIfEligible(confirmedSession.user.id);
        }
      }
      setAuthLoading(false);
    };
    void loadCustomer();
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [product, initialSize]);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const confirmedSession = session?.user?.email_confirmed_at ? session : null;
      setUserId(confirmedSession?.user.id ?? null);
      if (confirmedSession?.user.email) setEmail(confirmedSession.user.email);
    });
    return () => subscription.unsubscribe();
  }, []);

  const updateProfile = (key: keyof CustomerProfile, value: string) =>
    setProfile((current) => ({ ...current, [key]: value }));
  const updateShipping = (key: keyof ShippingDetails, value: string) =>
    setShipping((current) => ({ ...current, [key]: value }));
  const applySavedAddress = (item: SavedCheckoutAddress) => {
    setSavedAddressId(item.id);
    setProfile((current) => ({ ...current, full_name: item.full_name, contact_number: item.contact_number, destination: item.city_municipality || item.destination, address: item.address, delivery_notes: item.delivery_notes }));
    setShipping((current) => ({ ...current, region: item.region, province: item.province, city_municipality: item.city_municipality || item.destination, barangay: item.barangay, postal_code: item.postal_code }));
  };
  useEffect(() => {
    if (!userId || !profile.address || !shipping.region || !shipping.province || !shipping.city_municipality || !shipping.barangay || !shipping.postal_code) {
      setShippingFee(0);
      setShippingFeePending(false);
      setShippingQuoteReference("");
      return;
    }
    const controller = new AbortController();
    setShippingLoading(true);
    void fetch('/api/shipping/quote', {
      method: 'POST', headers: { 'content-type': 'application/json' }, signal: controller.signal,
      body: JSON.stringify({ address: { ...shipping, address: profile.address } }),
    }).then(async (response) => {
      const data = await response.json() as { amount?: number; quoteReference?: string; estimatedMinDays?: number; estimatedMaxDays?: number; shippingFeePending?: boolean };
      if (!response.ok || !data.quoteReference) throw new Error();
      setShippingFee(Number(data.amount));
      setShippingFeePending(Boolean(data.shippingFeePending));
      setShippingQuoteReference(data.quoteReference);
      setShippingEstimate(`${data.estimatedMinDays}-${data.estimatedMaxDays} business days`);
    }).catch(() => {
      if (!controller.signal.aborted) { setShippingFee(0); setShippingQuoteReference(""); setShippingEstimate(""); }
    }).finally(() => { if (!controller.signal.aborted) setShippingLoading(false); });
    return () => controller.abort();
  }, [userId, profile.address, shipping.region, shipping.province, shipping.city_municipality, shipping.barangay, shipping.postal_code]);

  if (!product) return null;
  const subtotal = product.price * quantity;
  const discount = voucherApplied
    ? Math.round(subtotal * (voucherDiscountPercent / 100) * 100) / 100
    : 0;
  const discountedSubtotal = subtotal - discount;
  const total = discountedSubtotal + (shippingFee ?? 0);
  const paymentAmount = total;
  const sizeStock = getProductSizeStock(product, size);
  const applyVoucher = async () => {
    setVoucherApplied(false);
    setVoucherMessage("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const response = await fetch("/api/vouchers/validate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({ code: voucherCode }),
      });
      const data = (await response.json()) as { code?: string; discountPercent?: number; error?: string };
      if (!response.ok || !data.code || !data.discountPercent) throw new Error(data.error ?? "Invalid voucher code.");
      setVoucherCode(data.code);
      setVoucherDiscountPercent(data.discountPercent);
      setVoucherApplied(true);
      setVoucherMessage(`Voucher applied: ${data.discountPercent}% off`);
    } catch (error) {
      setVoucherDiscountPercent(0);
      setVoucherMessage(error instanceof Error ? error.message : "Unable to validate voucher.");
    }
  };

  const handleAuth = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/auth/magic-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
        signal: AbortSignal.timeout(15000),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) setError(data.error ?? "Unable to send the sign-in link.");
      else setMessage("Confirmation link sent. Check your email and click the link to continue. No password is needed.");
    } catch {
      setError("Unable to send the confirmation link. Please try again.");
    }
    setSubmitting(false);
  };

  const handleOrder = (event: React.FormEvent) => {
    event.preventDefault();
    if (!userId) {
      setError("Please sign in before placing your order.");
      return;
    }
    if (!shippingQuoteReference) {
      if (savedAddresses.length === 0) {
        setAddressRequiredOpen(true);
        return;
      }
      setError('Please fill in your complete delivery address before placing your order.');
      document.getElementById('delivery-details')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (paymentMethod === "qr") {
      if (!paymentAcknowledged) {
        setQrPaymentModalOpen(true);
        return;
      }
      if (!receiptPath) {
        setQrPaymentModalOpen(true);
        setReceiptError("Please upload your full payment receipt before continuing.");
        return;
      }
    }
    setOrderConfirmationOpen(true);
  };

  const confirmOrder = async () => {
    setOrderConfirmationOpen(false);
    setSubmitting(true);
    setError("");
    setMessage("");
    const deliveryProfile = {
      ...profile,
      destination: shipping.city_municipality,
    };
    const { error: profileError } = await supabase
      .from("customer_profiles")
      .upsert({
        id: userId,
        ...deliveryProfile,
        updated_at: new Date().toISOString(),
      });
    if (profileError && !isMissingCustomerProfilesTable(profileError)) {
      setError(profileError.message);
      setSubmitting(false);
      return;
    }
    const { data, error: orderError } = await supabase
      .from("orders")
      .insert({
        user_id: userId,
        product_id: product.id,
        product_name: product.name,
        product_code: product.code,
        is_preorder: product.isComingSoon === true,
        size,
        quantity,
        unit_price: discountedSubtotal / quantity,
        voucher_code: voucherApplied ? voucherCode.trim().toUpperCase() : null,
        discount_amount: discount,
        ...deliveryProfile,
        ...shipping,
        package_weight_kg: Number(shipping.package_weight_kg),
        cod_amount: paymentMethod === "cod" ? total : 0,
        shipping_fee: shippingFee,
        shipping_fee_pending: shippingFeePending,
        shipping_provider: "manual",
        shipping_quote_reference: shippingQuoteReference,
        estimated_min_days: Number(shippingEstimate.split("-")[0]) || null,
        estimated_max_days: Number(shippingEstimate.split("-")[1]?.split(" ")[0]) || null,
        shipping_address_snapshot: { ...deliveryProfile, ...shipping },
        payment_method: paymentMethod,
        deposit_amount: paymentMethod === "qr" ? paymentAmount : 0,
        deposit_status: paymentMethod === "qr" ? "pending" : "not_required",
        receipt_path: paymentMethod === "qr" ? receiptPath : null,
      })
      .select("id, order_number")
      .single();
    if (orderError) setError(orderError.message);
    else {
      if (voucherApplied) {
        try { localStorage.removeItem("above_selected_voucher"); } catch {}
      }
      try {
        const { data: { session } } = await supabase.auth.getSession();
        await fetch("/api/orders/notify", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
          },
          body: JSON.stringify({
            orderNumber: data.order_number,
          }),
        });
      } catch {
        /* The saved order remains valid if email delivery is temporarily unavailable. */
      }
      setSubmittedOrder(data.order_number);
    }
    setSubmitting(false);
  };

  const inputClass =
    "mt-2 min-h-12 w-full rounded-lg border border-[#D9D3CA] bg-[#FCFBF9] px-3.5 py-3 text-sm text-[#2D2926] outline-none transition-all placeholder:text-[#AAA39A] focus:border-[#8C806D] focus:ring-2 focus:ring-[#D9D0C3]/60";
  const labelClass =
    "block text-[10px] font-bold uppercase tracking-[.14em] text-[#6F6963]";

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[70] flex items-end justify-center overflow-y-auto bg-[#171513]/75 p-0 backdrop-blur-sm sm:items-center sm:p-5">
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.99 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 18 }}
          className="relative z-10 flex min-h-0 max-h-[96svh] w-full max-w-5xl flex-col overflow-hidden rounded-t-2xl border border-[#D6CFC7] bg-[#F6F3EE] shadow-2xl sm:max-h-[92svh] sm:rounded-2xl"
          role="dialog"
          aria-modal="true"
          aria-labelledby="customer-order-title"
        >
          <div className="flex shrink-0 items-center justify-between border-b border-[#DDD7CF] bg-[#FCFBF9] px-5 py-4 sm:px-8 sm:py-5">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[.28em] text-[#8C806D]">
                Above Apprl · Secure checkout
              </p>
              <h2
                id="customer-order-title"
                className="mt-1 font-sans text-base font-bold uppercase tracking-[.12em] text-[#2D2926] sm:text-lg"
              >
                {submittedOrder
                  ? "Order received"
                  : userId
                    ? "Checkout"
                    : "Welcome to Above"}
              </h2>
            </div>
            <button
              onClick={onClose}
              className="rounded-full p-2 text-[#6F6963] transition-colors hover:bg-[#EEEAE4] hover:text-[#2D2926]"
              title="Close order form"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="overflow-y-auto">
            {submittedOrder ? (
              <SuccessState orderNumber={submittedOrder} shippingFeePending={shippingFeePending} paymentMethod={paymentMethod} onClose={onClose} />
            ) : authLoading ? (
              <div className="px-5 py-20 text-center text-sm text-[#6F6963]">
                Loading your account...
              </div>
            ) : !userId ? (
              <AuthForm
                email={email}
                setEmail={setEmail}
                submitting={submitting}
                error={error}
                message={message}
                setError={setError}
                handleAuth={handleAuth}
                inputClass={inputClass}
                labelClass={labelClass}
              />
            ) : (
              <form
                onSubmit={handleOrder}
                noValidate
                className="grid gap-6 p-5 sm:p-8 lg:grid-cols-[.82fr_1.18fr] lg:gap-8"
              >
                {profile.full_name && profile.contact_number && (profile.address || shipping.city_municipality) && <section className="lg:col-span-2 rounded-xl border border-[#DDD7CF] bg-[#FCFBF9] p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="rounded-full bg-[#FFF1ED] p-2 text-[#B85D3D]"><MapPin className="h-5 w-5" /></div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#B85D3D]">Delivery Address</p>
                        <>
                          <p className="mt-2 text-sm font-semibold text-[#2D2926]">{profile.full_name} <span className="font-normal text-[#6F6963]">({profile.contact_number})</span></p>
                          <p className="mt-1 text-xs leading-5 text-[#6F6963]">{[profile.address, shipping.barangay, shipping.city_municipality, shipping.province, shipping.postal_code].filter(Boolean).join(", ")}</p>
                        </>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenProfile();
                      }}
                      className="shrink-0 text-xs font-semibold text-[#B85D3D] hover:underline"
                    >
                      Change
                    </button>
                  </div>
                </section>}
                <aside className="h-fit rounded-2xl border border-[#DDD7CF] bg-[#FCFBF9] p-5 shadow-[0_12px_30px_rgba(45,41,38,.05)] lg:sticky lg:top-4">
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#8C806D]">
                      Your order
                    </p>
                    <ShoppingBag className="h-5 w-5 text-[#8C806D]" />
                  </div>
                  <div className="mt-5 border-b border-[#E5DFD7] pb-5">
                    <div className="flex items-center gap-3">
                      <div className="h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-[#E5E0DA]">
                        <img
                          src={product.frontImage}
                          alt={product.name}
                          className="h-full w-full object-contain mix-blend-multiply"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-lg font-semibold text-[#2D2926]">
                          {product.name}
                        </p>
                        <p className="mt-1 text-xs text-[#6F6963]">
                          {product.code}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="mt-5 grid grid-cols-2 gap-3">
                    <label className={labelClass}>
                      Size
                      <select
                        required
                        value={size}
                        onChange={(e) => { const nextSize = e.target.value; setSize(nextSize); setQuantity((current) => Math.min(current, getProductSizeStock(product, nextSize) || 1)); }}
                        className="mt-2 min-h-11 w-full rounded-lg border border-[#D9D3CA] bg-[#FCFBF9] px-3 text-sm"
                      >
                        <option value="">Select</option>
                        {product.sizes.map((item) => (
                          <option key={item} value={item} disabled={!product.isComingSoon && getProductSizeStock(product, item) <= 0}>
                            {item}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className={labelClass}>
                      Quantity
                      <input
                        required
                        min={1}
                        max={sizeStock || 99}
                        type="number"
                        value={quantity}
                        onChange={(e) =>
                          setQuantity(Math.min(sizeStock || 1, Math.max(1, Number(e.target.value))))
                        }
                        className="mt-2 min-h-11 w-full rounded-lg border border-[#D9D3CA] bg-[#FCFBF9] px-3 text-sm"
                      />
                    </label>
                  </div>
                  <div className="mt-5 space-y-2 border-t border-[#E5DFD7] pt-4 text-xs">
                    <div className="flex items-center justify-between text-[#6F6963]"><span>Unit price</span><span className="font-semibold text-[#2D2926]">{formatPrice(product.price)}</span></div>
                    <div className="flex items-center justify-between text-[#6F6963]"><span>Quantity</span><span className="font-semibold text-[#2D2926]">{quantity}</span></div>
                    <div className="flex items-center justify-between text-[#6F6963]"><span>Item subtotal</span><span className={`font-semibold text-[#2D2926] ${voucherApplied ? "line-through text-[#9A9187]" : ""}`}>{formatPrice(subtotal)}</span></div>
                    {voucherApplied && <div className="flex items-center justify-between text-[#56704B]"><span>Discounted subtotal</span><span className="font-semibold">{formatPrice(subtotal - discount)}</span></div>}
                  </div>
                  <div className="mt-6 flex items-center justify-between border-t border-[#E5DFD7] pt-5">
                    <span className="text-xs text-[#6F6963]">Order total</span>
                    <div className="text-right">
                      {voucherApplied && <p className="text-xs text-[#56704B]">-{formatPrice(discount)}</p>}
                      <strong className="text-2xl text-[#2D2926]">{formatPrice(total)}</strong>
                    </div>
                  </div>
                  <div className="mt-4 space-y-2 text-xs">
                    <div className="flex items-center justify-between text-[#6F6963]"><span>Shipping fee</span><span className="font-semibold text-[#2D2926]">{shippingLoading ? "Checking..." : shippingFeePending ? "To be confirmed" : shippingQuoteReference ? formatPrice(shippingFee) : "—"}</span></div>
                    {shippingFeePending && <p className="rounded-md border border-[#E7D7B7] bg-[#FFF8EA] p-2 text-[10px] leading-4 text-[#80683D]">We will contact you to confirm the shipping fee before delivery.</p>}
                    {!shippingFeePending && shippingEstimate && <p className="text-[10px] leading-4 text-[#8E8B82]">Estimated delivery: {shippingEstimate}</p>}
                  </div>
                  <div className="mt-5 border-t border-[#E5DFD7] pt-5">
                    <label className={labelClass}>
                      <span className="flex items-center gap-2"><TicketPercent className="h-4 w-4" /> Voucher code</span>
                      <div className="mt-2 flex gap-2">
                        <input
                          value={voucherCode}
                          onChange={(e) => { setVoucherCode(e.target.value); setVoucherApplied(false); setVoucherMessage(""); }}
                          placeholder="Enter 10.10"
                          className="min-h-11 min-w-0 flex-1 rounded-lg border border-[#D9D3CA] bg-[#FCFBF9] px-3 text-sm uppercase outline-none focus:border-[#8C806D]"
                        />
                        <button type="button" onClick={() => void applyVoucher()} className="rounded-lg border border-[#2D2926] px-3 text-[10px] font-bold uppercase tracking-wider text-[#2D2926] hover:bg-[#EEEAE4]">Apply</button>
                      </div>
                    </label>
                    {voucherMessage && <p className={`mt-2 text-xs ${voucherApplied ? "text-[#56704B]" : "text-[#9A4D3A]"}`}>{voucherMessage}</p>}
                  </div>
                </aside>
                <div id="delivery-details">
                  <div className="mb-6 flex items-start justify-between gap-4 border-b border-[#DDD7CF] pb-5">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#8C806D]">
                        Delivery information
                      </p>
                      <p className="mt-2 text-xs text-[#6F6963]">
                        Ordering as{" "}
                        <strong className="text-[#2D2926]">{email}</strong>
                      </p>
                      <p className="mt-1 text-[10px] text-[#8E8B82]">
                        Your saved details are pre-filled for faster checkout.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await supabase.auth.signOut();
                        setUserId(null);
                      }}
                      className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-[#B85D3D]"
                    >
                      Sign out
                    </button>
                  </div>
                  <div className="grid gap-4">
                    <div className="hidden sm:col-span-2 rounded-lg border border-[#DDD7CF] bg-[#F6F3EE] p-3">
                      <label className={labelClass}>Saved delivery address
                        {savedAddresses.length > 0 ? <select value={savedAddressId} onChange={(e) => { const selected = savedAddresses.find((item) => item.id === e.target.value); if (selected) applySavedAddress(selected); }} className={inputClass}>
                          {savedAddresses.map((item) => <option key={item.id} value={item.id}>{item.label} — {item.city_municipality || item.destination}</option>)}
                        </select> : <p className="mt-2 text-xs text-[#9A9187]">Save an address in your profile first. Shipping is calculated automatically from the selected address.</p>}
                      </label>
                    </div>
                    <div className="hidden grid gap-4 sm:grid-cols-2">
                      <label className={labelClass}>Full name<input required value={profile.full_name} onChange={(e) => updateProfile("full_name", e.target.value)} className={inputClass} /></label>
                      <label className={labelClass}>Contact number<input required value={profile.contact_number} onChange={(e) => updateProfile("contact_number", e.target.value)} className={inputClass} inputMode="tel" /></label>
                      <PhilippineAddressFields value={shipping} onChange={(next) => setShipping((current) => ({ ...current, ...next }))} labelClass={labelClass} inputClass={inputClass} />
                      <label className={`${labelClass} sm:col-span-2`}>Street address<input required value={profile.address} onChange={(e) => updateProfile("address", e.target.value)} className={inputClass} /></label>
                    </div>
                    <label className={`${labelClass} sm:col-span-2`}>
                      Delivery notes
                      <textarea
                        required
                        rows={2}
                        value={profile.delivery_notes}
                        onChange={(e) =>
                          updateProfile("delivery_notes", e.target.value)
                        }
                        className={inputClass}
                      />
                    </label>
                    <div className="border-t border-[#DDD7CF] pt-5">
                      <p className={labelClass}>Payment method</p>
                      <div className="mt-2 grid gap-2">
                        <PaymentOption
                          active={paymentMethod === "qr"}
                          icon={QrCode}
                          title="Pay via QR"
                          description="Pay the full amount before we prepare your order."
                          onClick={() => {
                            setPaymentMethod("qr");
                            setPaymentAcknowledged(false);
                            setQrPaymentModalOpen(true);
                          }}
                        />
                        <PaymentOption
                          active={paymentMethod === "cod"}
                          icon={Banknote}
                          title="Cash on Delivery"
                          description="Pay the full amount in cash when your order arrives."
                          onClick={() => {
                            setPaymentMethod("cod");
                            setPaymentAcknowledged(false);
                            setReceiptPath("");
                            setReceiptName("");
                            setReceiptError("");
                          }}
                        />
                      </div>
                      <div className="mt-3 flex items-start gap-2 text-[10px] leading-4 text-[#8E8B82]">
                        <PackageCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#8C806D]" />
                        <span>We’ll confirm your payment and delivery details before fulfillment.</span>
                      </div>
                    </div>
                  </div>
                  {error && (
                    <p className="mt-5 rounded-lg border border-[#E5BDB0] bg-[#FFF5F1] p-3 text-xs text-[#9A4D3A]">
                      {error}
                    </p>
                  )}
                  <div className="mt-7 flex flex-col-reverse gap-4 border-t border-[#DDD7CF] pt-5 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-[#8E8B82]">
                        Total to pay
                      </p>
                      <strong className="text-xl text-[#2D2926]">
                        {formatPrice(total)}
                      </strong>
                    </div>
                    <button
                      disabled={submitting || (!product.isComingSoon && sizeStock <= 0)}
                      className="flex min-h-13 w-full items-center justify-center gap-2 rounded-lg bg-[#2D2926] px-7 text-xs font-bold uppercase tracking-[.17em] text-[#F4F1EE] transition-colors hover:bg-[#5A5A40] disabled:opacity-60 sm:w-auto"
                    >
                      {submitting ? "Submitting..." : product.isComingSoon ? "Place preorder" : sizeStock <= 0 ? "Size unavailable" : "Place order"}
                      <Check className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </motion.div>
        <AnimatePresence>
          {qrPaymentModalOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-[#171513]/60 p-3 backdrop-blur-sm sm:p-5"
              onClick={() => setQrPaymentModalOpen(false)}
            >
              <motion.div
                initial={{ opacity: 0, y: 18, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, scale: 0.96 }}
                role="dialog"
                aria-modal="true"
                aria-labelledby="qr-payment-title"
                className="my-auto max-h-[calc(100dvh-1.5rem)] w-full max-w-sm overflow-y-auto overscroll-contain rounded-2xl border border-[#D6CFC7] bg-[#FCFBF9] p-5 text-[#2D2926] shadow-2xl sm:max-h-[calc(100dvh-2.5rem)] sm:p-7"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#74784F]">QR payment required</p>
                    <h3 id="qr-payment-title" className="mt-2 text-xl font-bold">Pay in full via QR</h3>
                  </div>
                  <button type="button" onClick={() => setQrPaymentModalOpen(false)} className="rounded-full p-1 text-[#6F6963] hover:bg-[#EEEAE4]" aria-label="Close payment instructions">
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <p className="mt-3 text-sm leading-6 text-[#6F6963]">
                  Please send the full amount below before we prepare your order.
                </p>
                <div className="mt-4 rounded-xl border border-[#D9E3D2] bg-[#F1F6EE] p-4 text-center">
                  <p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#56704B]">Total payment</p>
                  <strong className="mt-1 block text-2xl text-[#2D2926]">{formatPrice(paymentAmount)}</strong>
                </div>
                <div className="mt-5 overflow-hidden rounded-xl border border-[#E2DDD5] bg-white">
                  <img src="/images/gotyme-qr.jpg" alt="GoTyme payment QR code" className="mx-auto block h-48 w-full object-contain sm:h-64" />
                </div>
                <p className="mt-3 text-center text-[10px] leading-4 text-[#8E8B82]">Send exactly the amount above to the GoTyme QR code, then upload your receipt for seller verification.</p>
                <label className="mt-4 block rounded-lg border border-[#D9D3CA] bg-[#F8F6F2] p-3">
                  <span className="block text-[10px] font-bold uppercase tracking-[.14em] text-[#6F6963]">Payment receipt screenshot</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="mt-2 block w-full text-xs text-[#6F6963] file:mr-3 file:rounded-md file:border-0 file:bg-[#2D2926] file:px-3 file:py-2 file:text-[10px] file:font-bold file:uppercase file:text-white"
                    disabled={receiptUploading || receiptChecking}
                    onChange={async (event) => {
                      const file = event.target.files?.[0];
                      if (!file) return;
                      setReceiptError("");
                      setReceiptPath("");
                      if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) {
                        setReceiptError("Please upload a JPG, PNG, or WEBP image up to 5MB.");
                        return;
                      }
                      if (!userId) {
                        setReceiptError("Please sign in again before uploading your receipt.");
                        return;
                      }
                      setReceiptChecking(true);
                      setReceiptUploading(true);
                      try {
                        const { createWorker } = await import("tesseract.js");
                        const worker = await createWorker("eng");
                        const result = await worker.recognize(file);
                        await worker.terminate();
                        const text = result.data.text.toLowerCase();
                        const hasPaymentSource = /gotyme|instapay|gcash|maya|bank|transfer/.test(text);
                        const hasReceiptProof = /paid|successful|completed|amount|reference|transaction|receipt|php|₱/.test(text);
                        if (!hasPaymentSource || !hasReceiptProof) {
                          setReceiptError("This does not look like a payment receipt. Please upload a clear GoTyme or InstaPay receipt screenshot.");
                          return;
                        }
                        const safeName = file.name.replace(/[^a-z0-9.-]/gi, "-").toLowerCase();
                        const path = `${userId}/${crypto.randomUUID()}-${safeName}`;
                        const { error: uploadError } = await supabase.storage.from("order-receipts").upload(path, file, { cacheControl: "3600", contentType: file.type, upsert: false });
                        if (uploadError) throw uploadError;
                        setReceiptPath(path);
                        setReceiptName(file.name);
                      } catch (uploadError) {
                        setReceiptError(uploadError instanceof Error ? uploadError.message : "Unable to upload receipt.");
                      } finally {
                        setReceiptChecking(false);
                        setReceiptUploading(false);
                      }
                    }}
                  />
                  <span className="mt-2 block text-[10px] text-[#8E8B82]">Required before you can continue. {receiptChecking ? "Checking receipt content..." : receiptName ? `Uploaded: ${receiptName}` : "Max 5MB."}</span>
                </label>
                {receiptError && <p className="mt-2 text-xs text-[#9A4D3A]">{receiptError}</p>}
                <label className="mt-4 flex items-start gap-3 rounded-lg border border-[#D9D3CA] bg-[#F8F6F2] p-3 text-xs leading-5 text-[#6F6963]">
                  <input type="checkbox" checked={paymentAcknowledged} onChange={(event) => setPaymentAcknowledged(event.target.checked)} className="mt-1 h-4 w-4 accent-[#74784F]" />
                  <span>I have sent the full payment and understand that my order will wait for seller verification.</span>
                </label>
                <button type="button" disabled={!paymentAcknowledged || !receiptPath || receiptUploading || receiptChecking} onClick={() => setQrPaymentModalOpen(false)} className="mt-4 min-h-12 w-full rounded-lg bg-[#2D2926] px-5 text-xs font-bold uppercase tracking-[.14em] text-white transition-colors hover:bg-[#5A5A40] disabled:cursor-not-allowed disabled:opacity-50">
                  Continue with QR payment
                </button>
              </motion.div>
            </motion.div>
          )}
          {orderConfirmationOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[80] flex items-center justify-center bg-[#171513]/55 p-5 backdrop-blur-sm"
              onClick={() => setOrderConfirmationOpen(false)}
            >
              <motion.div
                initial={{ opacity: 0, y: 18, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, scale: 0.96 }}
                transition={{ type: "spring", stiffness: 360, damping: 28 }}
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="order-confirmation-title"
                className="w-full max-w-md rounded-2xl border border-[#D6CFC7] bg-[#FCFBF9] p-6 text-[#2D2926] shadow-2xl sm:p-8"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FFF1ED] text-[#B85D3D]">
                  <LockKeyhole className="h-5 w-5" />
                </div>
                <h3 id="order-confirmation-title" className="mt-5 text-center text-lg font-bold uppercase tracking-[.1em]">
                  Final order confirmation
                </h3>
                <p className="mt-3 text-center text-sm leading-6 text-[#6F6963]">
                  Once you place the order, there&apos;s no turning back. This order cannot be cancelled.
                </p>
                <div className="mt-6 grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setOrderConfirmationOpen(false)}
                    className="min-h-12 rounded-lg border border-[#D9D3CA] px-4 text-xs font-bold uppercase tracking-[.14em] text-[#6F6963] transition-colors hover:bg-[#EEEAE4]"
                  >
                    Go back
                  </button>
                  <button
                    type="button"
                    onClick={() => void confirmOrder()}
                    className="min-h-12 rounded-lg bg-[#2D2926] px-4 text-xs font-bold uppercase tracking-[.14em] text-[#F4F1EE] transition-colors hover:bg-[#5A5A40]"
                  >
                    Place order
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
          {addressRequiredOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[90] flex items-center justify-center bg-[#171513]/55 p-5 backdrop-blur-sm"
              onClick={() => setAddressRequiredOpen(false)}
            >
              <motion.div
                initial={{ opacity: 0, y: 18, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, scale: 0.96 }}
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="address-required-title"
                className="w-full max-w-md rounded-2xl border border-[#D6CFC7] bg-[#FCFBF9] p-6 text-[#2D2926] shadow-2xl sm:p-8"
                onClick={(event) => event.stopPropagation()}
              >
                <button type="button" onClick={() => setAddressRequiredOpen(false)} className="float-right rounded-full p-1 text-[#8E8B82] hover:bg-[#EEEAE4]" aria-label="Close"><X className="h-5 w-5" /></button>
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FFF1ED] text-[#B85D3D]"><MapPin className="h-5 w-5" /></div>
                <h3 id="address-required-title" className="mt-5 text-center text-lg font-bold uppercase tracking-[.1em]">Delivery address required</h3>
                <p className="mt-3 text-center text-sm leading-6 text-[#6F6963]">You need to add your delivery address before placing this order.</p>
                <button type="button" onClick={() => { setAddressRequiredOpen(false); onClose(); window.setTimeout(onOpenProfile, 0); }} className="mt-6 min-h-12 w-full rounded-lg bg-[#2D2926] px-5 text-xs font-bold uppercase tracking-[.14em] text-[#F4F1EE] transition-colors hover:bg-[#5A5A40]">Fill up now</button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </AnimatePresence>
  );
}

function SuccessState({
  orderNumber,
  shippingFeePending,
  paymentMethod,
  onClose,
}: {
  orderNumber: string;
  shippingFeePending: boolean;
  paymentMethod: PaymentMethod;
  onClose: () => void;
}) {
  return (
    <div className="px-5 py-16 text-center sm:px-10">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#E8EFE4] text-[#56704B]">
        <Check className="h-8 w-8" />
      </div>
      <h3 className="mt-6 font-sans text-xl font-bold uppercase tracking-[.1em] text-[#2D2926]">
        Order placed
      </h3>
      <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-[#6F6963]">
        Your order reference is{" "}
        <strong className="text-[#2D2926]">{orderNumber}</strong>.
      </p>
      <div className="mx-auto mt-6 max-w-md rounded-xl border border-[#D9E3D2] bg-[#F1F6EE] p-4 text-left text-sm leading-6 text-[#52634A]">
        <strong>Next step:</strong>{" "}
        {shippingFeePending
          ? "Thank you! We will contact you to confirm the shipping fee."
          : paymentMethod === "cod"
            ? "Your order is set for Cash on Delivery. Please prepare the exact amount when it arrives."
            : "We will review your order and notify you after the payment verification is complete."}
      </div>
      <button
        onClick={onClose}
        className="mt-8 min-h-12 rounded-lg bg-[#2D2926] px-7 py-3 text-xs font-bold uppercase tracking-[.18em] text-[#F4F1EE] transition-colors hover:bg-[#5A5A40]"
      >
        Okay
      </button>
    </div>
  );
}

function PaymentOption({
  active,
  icon: Icon,
  title,
  description,
  onClick,
}: {
  active: boolean;
  icon: typeof QrCode;
  title: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-lg border p-3 text-left transition-colors ${active ? "border-[#74784F] bg-[#F1F5EA]" : "border-[#D9D3CA] bg-[#FCFBF9] hover:border-[#AAA39A]"}`}
      aria-pressed={active}
    >
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${active ? "bg-[#74784F] text-white" : "bg-[#EEEAE4] text-[#6F6963]"}`}>
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-bold text-[#2D2926]">{title}</span>
        <span className="mt-0.5 block text-[10px] text-[#6F6963]">{description}</span>
      </span>
      <span className={`h-4 w-4 rounded-full border ${active ? "border-[5px] border-[#74784F]" : "border-[#B9B1A7]"}`} />
    </button>
  );
}

function AuthForm({
  email,
  setEmail,
  submitting,
  error,
  message,
  setError,
  handleAuth,
  inputClass,
  labelClass,
}: {
  email: string;
  setEmail: (value: string) => void;
  submitting: boolean;
  error: string;
  message: string;
  setError: (value: string) => void;
  handleAuth: (event: React.FormEvent) => void;
  inputClass: string;
  labelClass: string;
}) {
  return (
    <div className="grid min-h-[460px] md:grid-cols-[.85fr_1.15fr]">
      <div className="relative hidden overflow-hidden bg-[#25211D] p-9 text-[#F8F5EF] md:flex md:flex-col md:justify-between">
        <div className="absolute inset-0 opacity-30 [background-image:linear-gradient(135deg,transparent_48%,rgba(212,180,131,.4)_49%,transparent_50%),linear-gradient(45deg,transparent_48%,rgba(212,180,131,.18)_49%,transparent_50%)] [background-size:42px_42px]" />
        <div className="relative">
          <p className="text-[9px] font-bold uppercase tracking-[.28em] text-[#D4B483]">
            Private customer access
          </p>
          <h3 className="mt-8 font-climate text-4xl leading-[.95] tracking-tight">
            KEEP
            <br />
            RISING.
          </h3>
          <p className="mt-6 max-w-xs text-sm leading-6 text-white/65">
            Create your customer account and keep your delivery details ready
            for every Above Apprl order.
          </p>
        </div>
        <div className="relative space-y-3 text-[10px] font-bold uppercase tracking-[.14em] text-white/65">
          <div className="flex items-center gap-3">
            <PackageCheck className="h-4 w-4 text-[#D4B483]" /> Faster repeat
            checkout
          </div>
          <div className="flex items-center gap-3">
            <MapPin className="h-4 w-4 text-[#D4B483]" /> Saved delivery details
          </div>
        </div>
      </div>
      <form onSubmit={handleAuth} className="px-5 py-8 sm:px-10 sm:py-12">
        <div className="mx-auto max-w-md">
          <div className="mb-7 md:hidden">
            <p className="text-[9px] font-bold uppercase tracking-[.25em] text-[#8C806D]">
              Customer account
            </p>
            <h3 className="mt-2 text-2xl font-bold uppercase tracking-[.08em] text-[#2D2926]">
              Keep rising.
            </h3>
          </div>
          <div className="mb-7 flex items-center gap-3 border-b border-[#D9D3CA] pb-5">
            <LogIn className="h-5 w-5 text-[#5A5A40]" />
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#2D2926]">Sign in to continue</p>
              <p className="mt-1 text-xs text-[#989188]">Enter your email and we’ll send you a secure confirmation link.</p>
            </div>
          </div>
          <label className={labelClass}>
            Email address
            <input
              required
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
            />
          </label>
          {error && (
            <p
              role="alert"
              className="mt-5 rounded-lg border border-[#E5BDB0] bg-[#FFF5F1] p-3.5 text-xs leading-5 text-[#9A4D3A]"
            >
              {error}
            </p>
          )}
          {message && (
            <p
              role="status"
              className="mt-5 rounded-lg border border-[#CFDCC8] bg-[#F0F5ED] p-3.5 text-xs leading-5 text-[#4D633E]"
            >
              {message}
            </p>
          )}
          <button
            disabled={submitting}
            className="mt-7 flex min-h-13 w-full items-center justify-center gap-2 rounded-lg bg-[#2D2926] px-5 text-xs font-bold uppercase tracking-[.17em] text-[#F4F1EE] transition-colors hover:bg-[#5A5A40] disabled:cursor-wait disabled:opacity-60"
          >
            {submitting ? "Sending link..." : "Send confirmation link"}
            <Mail className="h-4 w-4" />
          </button>
          <p className="mt-6 text-center text-[10px] leading-5 text-[#989188]">No password needed. New email addresses will automatically create an account.</p>
        </div>
      </form>
    </div>
  );
}
