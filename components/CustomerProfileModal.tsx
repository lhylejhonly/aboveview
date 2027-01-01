"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Bell,
  Check,
  ChevronDown,
  Clock3,
  CircleDollarSign,
  Edit3,
  LogOut,
  MapPin,
  Package,
  Plus,
  Search,
  Save,
  Star,
  Truck,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { formatPrice } from "@/lib/currency";
import { PhilippineAddressFields } from "@/components/PhilippineAddressFields";
import { WELCOME_OFFER_ENABLED } from "@/lib/welcome-offer";

export type CustomerProfileView =
  | "overview"
  | "account"
  | "purchases"
  | "notifications"
  | "vouchers"
  | "coins";

interface CustomerProfileModalProps {
  onClose: () => void;
  embedded?: boolean;
  view?: CustomerProfileView;
}
interface Profile {
  full_name: string;
  contact_number: string;
  destination: string;
  address: string;
  delivery_notes: string;
  region: string;
  province: string;
  city_municipality: string;
  barangay: string;
  postal_code: string;
}
interface SavedAddress extends Profile {
  id: string;
  label: string;
  is_default: boolean;
}
interface CustomerOrder {
  id: string;
  order_number: string;
  product_id: string;
  product_image?: string | null;
  product_name: string;
  product_code: string;
  size: string;
  quantity: number;
  unit_price: number;
  status: string;
  created_at: string;
  shipment?:
    | {
        id: string;
        courier: string;
        tracking_number: string | null;
        shipment_status: string;
        waybill_url: string | null;
      }[]
    | null;
}
const emptyProfile: Profile = {
  full_name: "",
  contact_number: "",
  destination: "",
  address: "",
  delivery_notes: "",
  region: "",
  province: "",
  city_municipality: "",
  barangay: "",
  postal_code: "",
};

export function CustomerProfileModal({
  onClose,
  embedded = false,
  view = "overview",
}: CustomerProfileModalProps) {
  const [email, setEmail] = useState("");
  const [profile, setProfile] = useState<Profile>(emptyProfile);
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [addressFormOpen, setAddressFormOpen] = useState(false);
  const [labelName, setLabelName] = useState("Home");
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!embedded) document.body.style.overflow = "hidden";
    const load = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        onClose();
        return;
      }
      setEmail(session.user.email ?? "");
      const [
        { data: oldProfile },
        { data: savedAddresses, error: addressError },
        { data: savedOrders, error: ordersError },
      ] = await Promise.all([
        supabase
          .from("customer_profiles")
          .select(
            "full_name, contact_number, destination, address, delivery_notes",
          )
          .eq("id", session.user.id)
          .maybeSingle(),
        supabase
          .from("customer_addresses")
          .select(
            "id, label, full_name, contact_number, destination, address, delivery_notes, region, province, city_municipality, barangay, postal_code, is_default",
          )
          .eq("user_id", session.user.id)
          .order("is_default", { ascending: false })
          .order("updated_at", { ascending: false }),
        supabase
          .from("orders")
          .select(
            "id, order_number, product_id, product_name, product_code, size, quantity, unit_price, status, created_at, shipments(id, courier, tracking_number, shipment_status, waybill_url)",
          )
          .eq("user_id", session.user.id)
          .order("created_at", { ascending: false }),
      ]);
      if (oldProfile) setProfile({ ...emptyProfile, ...oldProfile });
      if (addressError) setError(addressError.message);
      else setAddresses((savedAddresses ?? []) as SavedAddress[]);
      if (ordersError) setError(ordersError.message);
      else {
        const loadedOrders = (savedOrders ?? []) as CustomerOrder[];
        const productIds = [...new Set(loadedOrders.map((order) => order.product_id).filter(Boolean))];
        const { data: productImages } = productIds.length
          ? await supabase.from("products").select("id, front_image").in("id", productIds)
          : { data: [] as { id: string; front_image: string }[] };
        const imageByProduct = new Map((productImages ?? []).map((product) => [product.id, product.front_image]));
        setOrders(loadedOrders.map((order) => ({ ...order, product_image: imageByProduct.get(order.product_id) ?? null })));
      }
      setLoading(false);
    };
    void load();
    return () => {
      if (!embedded) document.body.style.overflow = "unset";
    };
  }, [onClose]);
  const update = (key: keyof Profile, value: string) =>
    setProfile((current) => ({ ...current, [key]: value }));
  const reset = () => {
    setEditing(null);
    setAddressFormOpen(false);
    setLabelName("Home");
    setProfile(emptyProfile);
  };
  // WELCOME5 is a first-order voucher. Keep the profile UI in sync with the
  // database trigger, which considers cancelled orders reusable.
  const welcomeVoucherAvailable = WELCOME_OFFER_ENABLED && !orders.some(
    (order) => order.status !== "cancelled",
  );
  const edit = (item: SavedAddress) => {
    setEditing(item.id);
    setAddressFormOpen(true);
    setLabelName(item.label);
    setProfile({
      full_name: item.full_name,
      contact_number: item.contact_number,
      destination: item.destination,
      address: item.address,
      delivery_notes: item.delivery_notes,
      region: item.region,
      province: item.province,
      city_municipality: item.city_municipality,
      barangay: item.barangay,
      postal_code: item.postal_code,
    });
    setMessage("");
    setError("");
  };
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) {
      setError("Your session has expired. Please sign in again.");
      setSaving(false);
      return;
    }
    const values = {
      user_id: session.user.id,
      label: labelName.trim() || "Home",
      ...profile,
      is_default: addresses.length === 0,
      updated_at: new Date().toISOString(),
    };
    const result = editing
      ? await supabase
          .from("customer_addresses")
          .update(values)
          .eq("id", editing)
          .eq("user_id", session.user.id)
          .select(
            "id, label, full_name, contact_number, destination, address, delivery_notes, region, province, city_municipality, barangay, postal_code, is_default",
          )
          .single()
      : await supabase
          .from("customer_addresses")
          .insert(values)
          .select(
            "id, label, full_name, contact_number, destination, address, delivery_notes, region, province, city_municipality, barangay, postal_code, is_default",
          )
          .single();
    if (result.error) setError(result.error.message);
    else {
      const item = result.data as SavedAddress;
      setAddresses((current) =>
        editing
          ? current.map((address) => (address.id === item.id ? item : address))
          : [...current, item],
      );
      setMessage(editing ? "Address updated." : "Address saved.");
      reset();
    }
    setSaving(false);
  };
  const setDefault = async (id: string) => {
    const { error: saveError } = await supabase
      .from("customer_addresses")
      .update({ is_default: true })
      .eq("id", id);
    if (saveError) setError(saveError.message);
    else {
      setAddresses((current) =>
        current.map((item) => ({ ...item, is_default: item.id === id })),
      );
      setMessage("Default address updated.");
    }
  };
  const remove = async (id: string) => {
    if (!window.confirm("Delete this saved address?")) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setError("Your session has expired. Please sign in again.");
      return;
    }
    const { error: deleteError } = await supabase
      .from("customer_addresses")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);
    if (deleteError) setError(deleteError.message);
    else {
      const remaining = addresses.filter((item) => item.id !== id);
      setAddresses(remaining);
      setMessage("Address deleted.");
      if (editing === id) reset();
      if (remaining.length === 0) {
        await supabase.from("customer_profiles").update({ destination: "", address: "" }).eq("id", user.id);
      }
    }
  };
  const input =
    "mt-2 min-h-12 w-full rounded-lg border border-[#D9D3CA] bg-[#FCFBF9] px-3.5 py-3 text-sm text-[#2D2926] outline-none focus:border-[#8C806D] focus:ring-2 focus:ring-[#D9D0C3]/60";
  const label =
    "block text-[10px] font-bold uppercase tracking-[.14em] text-[#6F6963]";
  const viewTitle = {
    overview: "My account",
    account: "My account",
    purchases: "My purchase",
    notifications: "Notifications",
    vouchers: "My vouchers",
    coins: "Shopee coins",
  }[view];
  return (
    <AnimatePresence>
      <div className={embedded ? "min-h-screen bg-[#F7F5F0]" : "fixed inset-0 z-[80] flex items-end justify-center bg-[#171513]/75 p-0 backdrop-blur-sm sm:items-center sm:p-5"}>
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 18 }}
          className={embedded ? "mx-auto flex min-h-screen w-full max-w-7xl flex-col bg-[#F6F3EE]" : "flex max-h-[calc(100dvh-0.5rem)] w-full max-w-6xl flex-col overflow-hidden rounded-t-2xl border border-[#D6CFC7] bg-[#F6F3EE] shadow-2xl sm:max-h-[92svh] sm:rounded-2xl"}
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-title"
        >
          <header className="sticky top-0 z-10 flex shrink-0 items-center justify-between border-b border-[#D8D0C5] bg-[#FCFBF9]/95 px-4 py-4 backdrop-blur sm:px-10 sm:py-7">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[.32em] text-[#9A805D]">
                Above Apprl · Customer profile
              </p>
              <h2
                id="profile-title"
                className="mt-2 font-cinzel text-2xl font-bold uppercase tracking-[.08em] text-[#2D2926] sm:text-3xl"
              >
                {viewTitle}
              </h2>
            </div>
            <button
              onClick={onClose}
              className="rounded-full p-2 text-[#6F6963] hover:bg-[#EEEAE4]"
              title="Close profile"
            >
              <X className="h-5 w-5" />
            </button>
          </header>
          {loading ? (
            <div className="px-5 py-20 text-center text-sm text-[#6F6963]">
              Loading your profile...
            </div>
          ) : (
            <div className={
              view === "overview"
                ? embedded
                  ? "min-h-0 lg:grid lg:grid-cols-[.9fr_1.1fr]"
                  : "min-h-0 overflow-y-auto overscroll-contain lg:grid lg:grid-cols-[.9fr_1.1fr]"
                : embedded
                  ? "min-h-0"
                  : "min-h-0 overflow-y-auto overscroll-contain"
            }>
              {(view === "overview" || view === "account") && (
              <section id="account-section" className="p-4 sm:p-10 lg:border-r lg:border-[#DDD7CF]">
                <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .55 }} className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#332E2A] via-[#2D2926] to-[#171513] p-5 text-[#F8F5EF] shadow-[0_18px_32px_rgba(45,41,38,.18)] sm:p-6">
                  <motion.div animate={{ x: [0, 24, 0], y: [0, -12, 0] }} transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }} className="pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full bg-[#D4B483]/15 blur-3xl" />
                  <div className="flex items-center gap-3">
                    <div className="relative flex h-12 w-12 items-center justify-center rounded-full bg-[#D4B483] text-[#2D2926] shadow-[0_8px_18px_rgba(212,180,131,.22)]">
                      <UserRound className="h-5 w-5" />
                    </div>
                    <div className="relative min-w-0">
                      <p className="text-[9px] font-bold uppercase tracking-[.2em] text-[#D4B483]">
                        Member account
                      </p>
                      <p className="mt-1 truncate text-sm text-white/85">
                        {email}
                      </p>
                    </div>
                  </div>
                  <div className="relative mt-6 grid grid-cols-2 gap-3 border-t border-white/15 pt-4">
                    <div>
                      <p className="text-[9px] uppercase tracking-widest text-white/50">
                        Orders
                      </p>
                      <p className="mt-1 text-xl font-semibold">
                        {orders.length}
                      </p>
                    </div>
                    <div>
                      <p className="text-[9px] uppercase tracking-widest text-white/50">
                        Addresses
                      </p>
                      <p className="mt-1 text-xl font-semibold">
                        {addresses.length}
                      </p>
                    </div>
                  </div>
                </motion.div>
                {view === "overview" && welcomeVoucherAvailable && (
                <div id="coupon-section" className="mt-4 rounded-2xl border border-[#D8C6A7] bg-[#FFF8EC] p-4 text-[#6F5137] sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-[.2em] text-[#A06F43]">Your first-order perk</p>
                      <p className="mt-1 text-lg font-semibold text-[#5E402C]">5% off your first piece</p>
                      <p className="mt-1 text-[11px] leading-5 text-[#8C6B51]">Keep it here and use it when you are ready to check out.</p>
                    </div>
                    <span className="shrink-0 rounded-md border border-[#D8C6A7] bg-white/60 px-2 py-1 font-mono text-[10px] font-bold tracking-wider text-[#8C6B51]">WELCOME5</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      try { localStorage.setItem("above_selected_voucher", "WELCOME5"); } catch {}
                      setMessage("WELCOME5 is ready to use at checkout.");
                    }}
                    className="mt-4 flex min-h-10 w-full items-center justify-center rounded-lg bg-[#5A4030] px-4 text-[10px] font-bold uppercase tracking-[.16em] text-[#FFF8EC] transition-colors hover:bg-[#2D2926]"
                  >
                    Use coupon
                  </button>
                </div>
                )}
                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 sm:mt-7">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="rounded-lg bg-[#EEEAE4] p-2">
                      <MapPin className="h-4 w-4 text-[#8C806D]" />
                    </div>
                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-[.15em] text-[#2D2926]">
                        My addresses
                      </h3>
                      <p className="mt-1 text-[11px] text-[#989188]">
                        Save multiple delivery addresses
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={reset}
                    className="flex min-h-10 shrink-0 items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#8C806D]"
                  >
                    <Plus className="h-4 w-4" /> Add
                  </button>
                </div>
                <div className="mt-4 space-y-3">
                  {addresses.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#D6CFC7] p-5 text-center text-xs text-[#989188]">
                      No saved addresses yet.
                    </div>
                  ) : (
                    addresses.map((item) => (
                      <article
                        key={item.id}
                        className={`rounded-xl border p-4 ${item.is_default ? "border-[#B85D3D] bg-[#FFF9F4]" : "border-[#DDD7CF] bg-[#FCFBF9]"}`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="font-semibold text-[#2D2926]">
                                {item.full_name}
                              </h4>
                              <span className="text-xs text-[#989188]">
                                {item.contact_number}
                              </span>
                              {item.is_default && (
                                <span className="border border-[#B85D3D] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#B85D3D]">
                                  Default
                                </span>
                              )}
                            </div>
                            <p className="mt-2 text-xs leading-5 text-[#6F6963]">
                              {item.address}
                              <br />
                              {item.destination}
                            </p>
                            <span className="mt-2 inline-block border border-[#D6CFC7] px-1.5 py-0.5 text-[9px] text-[#8C806D]">
                              {item.label}
                            </span>
                          </div>
                          <div className="flex shrink-0 gap-1">
                            <button
                              type="button"
                              onClick={() => edit(item)}
                              className="flex min-h-9 min-w-9 items-center justify-center rounded-md p-1.5 text-[#8C806D] hover:bg-[#EEEAE4] hover:text-[#2D2926]"
                              title="Edit address"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void remove(item.id)}
                              className="flex min-h-9 min-w-9 items-center justify-center rounded-md p-1.5 text-[#B85D3D] hover:bg-[#FFF1ED]"
                              title="Delete address"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                        {!item.is_default && (
                          <button
                            type="button"
                            onClick={() => void setDefault(item.id)}
                            className="mt-3 min-h-10 border border-[#D6CFC7] px-3 py-2 text-[10px] font-semibold text-[#6F6963]"
                          >
                            Set as default
                          </button>
                        )}
                      </article>
                    ))
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setAddressFormOpen((open) => !open)}
                  className="mt-5 flex min-h-12 w-full items-center justify-between rounded-xl border border-[#DDD7CF] bg-[#FCFBF9] px-4 text-left transition-colors hover:border-[#B9AA98] hover:bg-white sm:px-5"
                  aria-expanded={addressFormOpen || Boolean(editing)}
                >
                  <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.14em] text-[#2D2926]">
                    <Plus className="h-4 w-4 text-[#B85D3D]" />
                    {editing ? "Edit address" : "Add new address"}
                  </span>
                  <ChevronDown className={`h-4 w-4 text-[#8C806D] transition-transform ${addressFormOpen || editing ? "rotate-180" : ""}`} />
                </button>
                {(addressFormOpen || Boolean(editing)) && <form
                  onSubmit={save}
                  className="mt-2 rounded-xl border border-[#DDD7CF] bg-[#FCFBF9] p-4 sm:p-5"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-[.14em] text-[#2D2926]">
                      {editing ? "Edit address" : "Add new address"}
                    </h3>
                    {editing && (
                      <button
                        type="button"
                        onClick={reset}
                        className="text-[10px] font-semibold text-[#8C806D]"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <label className={label}>
                      Address label
                      <input
                        value={labelName}
                        onChange={(e) => setLabelName(e.target.value)}
                        placeholder="Home, Work, Pickup"
                        className={input}
                      />
                    </label>
                    <label className={label}>
                      Full name
                      <input
                        required
                        value={profile.full_name}
                        onChange={(e) => update("full_name", e.target.value)}
                        className={input}
                      />
                    </label>
                    <label className={label}>
                      Contact number
                      <input
                        required
                        type="tel"
                        value={profile.contact_number}
                        onChange={(e) =>
                          update("contact_number", e.target.value)
                        }
                        className={input}
                      />
                    </label>
                    <div className="grid gap-3 sm:col-span-2 sm:grid-cols-2">
                      <PhilippineAddressFields value={profile} onChange={(next) => setProfile((current) => ({ ...current, ...next, destination: next.city_municipality }))} labelClass={label} inputClass={input} postalCode={profile.postal_code} onPostalCodeChange={(value) => update("postal_code", value)} />
                      <label className={`${label} ${profile.postal_code ? "hidden" : ""}`}>Postal code<input required inputMode="numeric" value={profile.postal_code} onChange={(e) => update("postal_code", e.target.value.replace(/\D/g, "").slice(0, 4))} className={input} /></label>
                    </div>
                    <label className="block text-[10px] font-bold uppercase tracking-[.14em] text-[#6F6963] sm:col-span-2">
                      Complete address
                      <textarea
                        required
                        rows={2}
                        value={profile.address}
                        onChange={(e) => update("address", e.target.value)}
                        className={input}
                      />
                    </label>
                    <label className="block text-[10px] font-bold uppercase tracking-[.14em] text-[#6F6963] sm:col-span-2">
                      Delivery notes{" "}
                      <span className="font-normal normal-case tracking-normal">
                        (optional)
                      </span>
                      <textarea
                        rows={2}
                        value={profile.delivery_notes}
                        onChange={(e) =>
                          update("delivery_notes", e.target.value)
                        }
                        className={input}
                      />
                    </label>
                  </div>
                  {error && (
                    <p className="mt-3 rounded-lg border border-[#E5BDB0] bg-[#FFF5F1] p-3 text-xs text-[#9A4D3A]">
                      {error}
                    </p>
                  )}
                  {message && (
                    <p className="mt-3 rounded-lg border border-[#CFDCC8] bg-[#F0F5ED] p-3 text-xs text-[#4D633E]">
                      {message}
                    </p>
                  )}
                  <button
                    disabled={saving}
                    className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#2D2926] px-5 text-xs font-bold uppercase tracking-[.16em] text-[#F4F1EE] disabled:opacity-60"
                  >
                    <Save className="h-4 w-4" />
                    {saving
                      ? "Saving..."
                      : editing
                        ? "Save changes"
                        : "Save address"}
                  </button>
                </form>}
                <button
                  onClick={async () => {
                    await supabase.auth.signOut();
                    onClose();
                  }}
                  className="mt-5 flex min-h-11 w-full items-center justify-center gap-2 text-[10px] font-bold uppercase tracking-[.16em] text-[#B85D3D]"
                >
                  <LogOut className="h-4 w-4" /> Sign out
                </button>
              </section>
              )}
              {(view === "overview" || view === "purchases") && (
                <div id="orders-section"><CustomerOrderHistory orders={orders} onOrderUpdated={(orderId, status) => setOrders(current => current.map(order => order.id === orderId ? { ...order, status } : order))} /></div>
              )}
              {view === "vouchers" && welcomeVoucherAvailable && (
                <VoucherCard
                  onUse={() => setMessage("WELCOME5 is ready to use at checkout.")}
                />
              )}
              {view === "vouchers" && !welcomeVoucherAvailable && (
                <ProfileEmptyState
                  icon={<Check className="h-8 w-8" />}
                  title="Voucher already used"
                  message="Your 5% welcome voucher was used on your first order."
                />
              )}
              {view === "notifications" && (
                <ProfileEmptyState
                  icon={<Bell className="h-8 w-8" />}
                  title="No notifications yet"
                  message="We will show order updates and account activity here."
                />
              )}
              {view === "coins" && (
                <ProfileEmptyState
                  icon={<CircleDollarSign className="h-8 w-8" />}
                  title="No Shopee Coins yet"
                  message="Your available coins and rewards will appear here."
                />
              )}
              <section className="hidden border-t border-[#DDD7CF] p-5 sm:p-8 lg:border-t-0">
                <div className="mb-5 flex items-end justify-between border-b border-[#DDD7CF] pb-5">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#8C806D]">
                      Your activity
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <Package className="h-4 w-4 text-[#8C806D]" />
                      <h3 className="text-lg font-semibold text-[#2D2926]">
                        Order history
                      </h3>
                    </div>
                  </div>
                  <span className="rounded-full bg-[#EEEAE4] px-3 py-1 text-[10px] font-bold text-[#6F6963]">
                    {orders.length} order{orders.length === 1 ? "" : "s"}
                  </span>
                </div>
                {orders.length === 0 ? (
                  <div className="flex min-h-48 flex-col items-center justify-center rounded-2xl border border-dashed border-[#D6CFC7] text-center">
                    <Package className="h-8 w-8 text-[#C6BFB4]" />
                    <p className="mt-4 text-sm font-semibold uppercase tracking-wider text-[#6F6963]">
                      No orders yet
                    </p>
                    <p className="mt-1 text-xs text-[#989188]">
                      Your orders will appear here after checkout.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {orders.map((order) => (
                      <article
                        key={order.id}
                        className="rounded-2xl border border-[#DDD7CF] bg-[#FCFBF9] p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#8C806D]">
                              {order.order_number}
                            </p>
                            <h4 className="mt-1 text-sm font-bold uppercase tracking-wide text-[#2D2926]">
                              {order.product_name}
                            </h4>
                            <p className="mt-1 text-xs text-[#77716A]">
                              {order.product_code} · Size {order.size} · Qty{" "}
                              {order.quantity}
                            </p>
                          </div>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider ${statusClass(order.status)}`}
                          >
                            {order.status === "delivered" ? (
                              <Check className="h-3 w-3" />
                            ) : (
                              <Clock3 className="h-3 w-3" />
                            )}
                            {order.status}
                          </span>
                        </div>
                        {order.shipment?.[0] && (
                          <div className="mt-4 rounded-xl border border-[#DDD7CF] bg-white/70 p-3 text-xs">
                            <p className="font-bold uppercase tracking-wider text-[#8C806D]">
                              Shipping ·{" "}
                              {order.shipment[0].courier === "jnt_express"
                                ? "J&T Express"
                                : order.shipment[0].courier}
                            </p>
                            <p className="mt-2 text-[#6F6963]">
                              Status:{" "}
                              <span className="font-semibold capitalize text-[#2D2926]">
                                {order.shipment[0].shipment_status.replaceAll(
                                  "_",
                                  " ",
                                )}
                              </span>
                            </p>
                            {order.shipment[0].tracking_number && (
                              <p className="mt-1 text-[#6F6963]">
                                Tracking number:{" "}
                                <span className="font-semibold text-[#2D2926]">
                                  {order.shipment[0].tracking_number}
                                </span>
                              </p>
                            )}
                            {order.shipment[0].waybill_url && (
                              <a
                                href={order.shipment[0].waybill_url}
                                target="_blank"
                                rel="noreferrer"
                                className="mt-2 inline-block font-semibold text-[#8C806D] underline"
                              >
                                View waybill
                              </a>
                            )}
                          </div>
                        )}
                        <div className="mt-4 flex items-center justify-between border-t border-[#E8E3DB] pt-3 text-xs">
                          <span className="text-[#989188]">
                            {new Date(order.created_at).toLocaleDateString(
                              "en-PH",
                              {
                                year: "numeric",
                                month: "short",
                                day: "numeric",
                              },
                            )}
                          </span>
                          <strong className="text-base text-[#2D2926]">
                            {formatPrice(
                              Number(order.unit_price) * order.quantity,
                            )}
                          </strong>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
function CustomerOrderHistory({ orders, onOrderUpdated }: { orders: CustomerOrder[]; onOrderUpdated: (orderId: string, status: string) => void }) {
  const [activeTab, setActiveTab] = useState("all");
  const [query, setQuery] = useState("");
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");
  const [pendingAction, setPendingAction] = useState<{ order: CustomerOrder; action: "cancel" | "return" } | null>(null);
  const tabs = [
    { key: "all", label: "All" },
    { key: "to_pay", label: "To Pay" },
    { key: "to_ship", label: "To Ship" },
    { key: "to_receive", label: "To Receive" },
    { key: "completed", label: "Completed" },
    { key: "cancelled", label: "Cancelled" },
    { key: "return_refund", label: "Return / Refund" },
  ];
  const filterByTab = (order: CustomerOrder, tab: string) => {
    if (tab === "all") return true;
    if (tab === "to_pay") return order.status === "pending";
    if (tab === "to_ship") return ["confirmed", "processing"].includes(order.status);
    if (tab === "to_receive") return ["shipped", "out_for_delivery"].includes(order.status);
    if (tab === "completed") return order.status === "delivered";
    if (tab === "cancelled") return order.status === "cancelled";
    return order.status.includes("return") || order.status.includes("refund");
  };
  const countFor = (tab: string) => orders.filter((order) => filterByTab(order, tab)).length;
  const visibleOrders = orders.filter((order) => {
    const normalized = query.trim().toLowerCase();
    const matchesQuery = !normalized || [order.order_number, order.product_name, order.product_code].some((value) => value.toLowerCase().includes(normalized));
    return filterByTab(order, activeTab) && matchesQuery;
  });
  const runOrderAction = async (order: CustomerOrder, action: "cancel" | "return") => {
    setActionLoading(`${action}:${order.id}`);
    setActionError("");
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      setActionError("Your session has expired. Please sign in again.");
      setActionLoading(null);
      return;
    }
    try {
      const response = await fetch("/api/customer/orders/action", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ orderId: order.id, action }),
      });
      const data = await response.json() as { status?: string; error?: string };
      if (!response.ok || !data.status) throw new Error(data.error ?? "Unable to update this order.");
      onOrderUpdated(order.id, data.status);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Unable to update this order.");
    } finally {
      setActionLoading(null);
    }
  };
  const requestOrderAction = (order: CustomerOrder, action: "cancel" | "return") => setPendingAction({ order, action });

  return (
    <section className="border-t border-[#DDD7CF] p-4 sm:p-8 lg:border-t-0">
      <div className="border-b border-[#DDD7CF] pb-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#8C806D]">My purchase</p>
            <h3 className="mt-2 text-lg font-semibold text-[#2D2926] sm:text-xl">Order history</h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => { setActiveTab("all"); setQuery(""); }}
              className="min-h-9 rounded-full border border-[#D6CFC7] px-3 text-[10px] font-bold uppercase tracking-wider text-[#8C806D] transition-colors hover:border-[#2D2926] hover:text-[#2D2926]"
            >
              View all
            </button>
            <span className="rounded-full bg-[#EEEAE4] px-3 py-1 text-[10px] font-bold text-[#6F6963]">
              {orders.length} order{orders.length === 1 ? "" : "s"}
            </span>
          </div>
        </div>
        <div className="-mx-2 mt-4 flex gap-0.5 overflow-x-auto px-2 pb-1 sm:mt-5 sm:gap-1">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`min-h-10 shrink-0 border-b-2 px-2.5 py-2 text-[11px] font-semibold transition-colors sm:px-3 sm:text-xs ${activeTab === tab.key ? "border-[#B85D3D] text-[#B85D3D]" : "border-transparent text-[#77716A] hover:text-[#2D2926]"}`}
            >
              {tab.label}
              <span className="ml-1.5 text-[10px] text-[#989188]">{countFor(tab.key)}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="relative mt-5">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A49B91]" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search order, product, or order number"
          className="min-h-11 w-full rounded-lg border border-[#D9D3CA] bg-[#FCFBF9] pl-10 pr-3 text-sm text-[#2D2926] outline-none placeholder:text-[#A49B91] focus:border-[#8C806D] focus:ring-2 focus:ring-[#D9D0C3]/60"
        />
      </div>
      {actionError && <p className="mt-3 rounded-lg border border-[#F0C9BD] bg-[#FFF6F2] px-3 py-2 text-xs text-[#9A4D3A]">{actionError}</p>}
      {orders.length === 0 ? (
        <EmptyOrders message="Your orders will appear here after checkout." />
      ) : visibleOrders.length === 0 ? (
        <EmptyOrders message="Try another tab or search term." title="No matching orders" />
      ) : (
        <div className="mt-5 space-y-3">
          {visibleOrders.map((order) => (
            <article key={order.id} className="overflow-hidden rounded-xl border border-[#DDD7CF] bg-[#FCFBF9]">
              <div className="flex items-center justify-between gap-3 border-b border-[#E8E3DB] px-4 py-3">
                <p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#8C806D]">Order {order.order_number}</p>
                <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider ${statusClass(order.status)}`}>
                  {order.status === "delivered" ? <Check className="h-3 w-3" /> : order.status === "shipped" ? <Truck className="h-3 w-3" /> : <Clock3 className="h-3 w-3" />}
                  {order.status.replaceAll("_", " ")}
                </span>
              </div>
              <div className="flex flex-wrap gap-3 p-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#EEEAE4] text-[#8C806D]">{order.product_image ? <img src={order.product_image} alt={order.product_name} className="h-full w-full object-cover" /> : <Package className="h-6 w-6" />}</div>
                <div className="min-w-0 flex-1">
                  <h4 className="truncate text-sm font-semibold text-[#2D2926]">{order.product_name}</h4>
                  <p className="mt-1 text-xs text-[#77716A]">{order.product_code} · Size {order.size} · Qty {order.quantity}</p>
                  <p className="mt-2 text-[10px] text-[#989188]">{new Date(order.created_at).toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" })}</p>
                </div>
                <strong className="ml-[4.75rem] shrink-0 text-sm text-[#2D2926] sm:ml-0 sm:self-center">{formatPrice(Number(order.unit_price) * order.quantity)}</strong>
              </div>
              {order.shipment?.[0] && (
                <div className="mx-4 mb-4 rounded-lg border border-[#DDD7CF] bg-[#F6F3EE] p-3 text-xs">
                  <p className="font-bold uppercase tracking-wider text-[#8C806D]">Shipping · {order.shipment[0].courier === "jnt_express" ? "J&T Express" : order.shipment[0].courier}</p>
                  <p className="mt-1.5 text-[#6F6963]">Status: <span className="font-semibold capitalize text-[#2D2926]">{order.shipment[0].shipment_status.replaceAll("_", " ")}</span></p>
                  {order.shipment[0].tracking_number && <p className="mt-1 text-[#6F6963]">Tracking: <span className="font-semibold text-[#2D2926]">{order.shipment[0].tracking_number}</span></p>}
                  {order.shipment[0].waybill_url && <a href={order.shipment[0].waybill_url} target="_blank" rel="noreferrer" className="mt-2 inline-block font-semibold text-[#8C806D] underline">View waybill</a>}
                </div>
              )}
              <div className="flex flex-wrap justify-end gap-2 border-t border-[#E8E3DB] px-4 py-3">
                {order.status === "pending" && <button type="button" onClick={() => requestOrderAction(order, "cancel")} disabled={actionLoading !== null} className="rounded-lg border border-[#D8B7AC] px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-[#9A4D3A] transition-colors hover:bg-[#FFF1ED] disabled:cursor-wait disabled:opacity-60">Cancel order</button>}
                {order.status === "delivered" && <><button type="button" onClick={() => window.location.assign(`/?product=${encodeURIComponent(order.product_id)}`)} className="rounded-lg border border-[#D6CFC7] px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-[#6F6963] transition-colors hover:border-[#2D2926] hover:text-[#2D2926]"><Star className="mr-1 inline h-3 w-3" />Review</button><button type="button" onClick={() => requestOrderAction(order, "return")} disabled={actionLoading !== null} className="rounded-lg border border-[#D8B7AC] px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-[#9A4D3A] transition-colors hover:bg-[#FFF1ED] disabled:cursor-wait disabled:opacity-60">Returned</button></>}
              </div>
              <div className="flex items-center justify-between border-t border-[#E8E3DB] px-4 py-3 text-xs">
                <span className="text-[#989188]">Order total</span>
                <strong className="text-base text-[#B85D3D]">{formatPrice(Number(order.unit_price) * order.quantity)}</strong>
              </div>
            </article>
          ))}
        </div>
      )}
      <AnimatePresence>
        {pendingAction && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-[#171513]/70 p-3 backdrop-blur-sm sm:p-4"
            onClick={() => setPendingAction(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.97 }}
              transition={{ duration: 0.2 }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="order-action-title"
              className="relative my-auto max-h-[calc(100dvh-1.5rem)] w-full max-w-md overflow-y-auto overscroll-contain rounded-2xl border border-[#D6CFC7] bg-[#FBFAF7] shadow-[0_24px_80px_rgba(23,21,19,.28)] sm:max-h-[calc(100dvh-2.5rem)]"
              onClick={event => event.stopPropagation()}
            >
              <div className="h-1.5 w-full bg-[#B85D3D]" />
              <button type="button" onClick={() => setPendingAction(null)} className="absolute right-4 top-4 rounded-full p-2 text-[#8E8B82] transition-colors hover:bg-[#EEEAE4] hover:text-[#2D2926]" aria-label="Close confirmation">
                <X className="h-4 w-4" />
              </button>
              <div className="p-6 sm:p-8">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F6E7E1] text-[#B85D3D]">
                  <Package className="h-5 w-5" />
                </div>
                <p className="mt-5 text-[10px] font-bold uppercase tracking-[.2em] text-[#B85D3D]">Order action</p>
                <h3 id="order-action-title" className="mt-2 pr-8 font-cormorant text-3xl font-semibold text-[#2D2926]">
                  {pendingAction.action === "cancel" ? "Cancel this order?" : "Request a return?"}
                </h3>
                <p className="mt-3 text-sm leading-6 text-[#6F6963]">
                  {pendingAction.action === "cancel" ? "Your order will be cancelled and the reserved stock will be released." : "We’ll mark this delivered order as returned for follow-up."}
                </p>
                <div className="mt-4 rounded-xl border border-[#E5E0DA] bg-[#F6F3EE] px-4 py-3">
                  <p className="text-[9px] font-bold uppercase tracking-[.16em] text-[#8E8B82]">{pendingAction.order.order_number}</p>
                  <p className="mt-1 text-sm font-semibold text-[#2D2926]">{pendingAction.order.product_name}</p>
                </div>
                <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <button type="button" onClick={() => setPendingAction(null)} className="min-h-11 rounded-lg border border-[#D6CFC7] px-4 text-[10px] font-bold uppercase tracking-[.14em] text-[#6F6963] transition-colors hover:border-[#2D2926] hover:text-[#2D2926]">Keep order</button>
                  <button type="button" onClick={() => { const { order, action } = pendingAction; setPendingAction(null); void runOrderAction(order, action); }} className="min-h-11 rounded-lg bg-[#2D2926] px-4 text-[10px] font-bold uppercase tracking-[.14em] text-[#F7F5F0] transition-colors hover:bg-[#B85D3D]">{pendingAction.action === "cancel" ? "Yes, cancel order" : "Yes, request return"}</button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function EmptyOrders({ title = "No orders yet", message }: { title?: string; message: string }) {
  return <div className="mt-5 flex min-h-48 flex-col items-center justify-center rounded-xl border border-dashed border-[#D6CFC7] text-center"><Package className="h-8 w-8 text-[#C6BFB4]" /><p className="mt-4 text-sm font-semibold uppercase tracking-wider text-[#6F6963]">{title}</p><p className="mt-1 text-xs text-[#989188]">{message}</p></div>;
}

function VoucherCard({ onUse }: { onUse: () => void }) {
  return (
    <section className="p-4 sm:p-8">
      <div className="mx-auto max-w-2xl rounded-2xl border border-[#D8C6A7] bg-[#FFF8EC] p-5 text-[#6F5137] sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#A06F43]">
              Your first-order perk
            </p>
            <p className="mt-2 text-2xl font-semibold text-[#5E402C]">
              5% off your first piece
            </p>
            <p className="mt-2 max-w-md text-sm leading-6 text-[#8C6B51]">
              Keep this voucher and use it when you are ready to check out.
            </p>
          </div>
          <span className="shrink-0 rounded-md border border-[#D8C6A7] bg-white/60 px-2 py-1 font-mono text-[10px] font-bold tracking-wider text-[#8C6B51]">
            WELCOME5
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            try {
              localStorage.setItem("above_selected_voucher", "WELCOME5");
            } catch {}
            onUse();
            window.location.assign("/");
          }}
          className="mt-6 flex min-h-11 w-full items-center justify-center rounded-lg bg-[#5A4030] px-4 text-[10px] font-bold uppercase tracking-[.16em] text-[#FFF8EC] transition-colors hover:bg-[#2D2926]"
        >
          Use coupon
        </button>
      </div>
    </section>
  );
}

function ProfileEmptyState({
  icon,
  title,
  message,
}: {
  icon: React.ReactNode;
  title: string;
  message: string;
}) {
  return (
    <section className="p-4 sm:p-8">
      <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-[#D6CFC7] bg-[#FCFBF9] px-5 text-center text-[#C6BFB4]">
        {icon}
        <p className="mt-4 text-sm font-semibold uppercase tracking-wider text-[#6F6963]">
          {title}
        </p>
        <p className="mt-2 max-w-md text-xs leading-5 text-[#989188]">{message}</p>
      </div>
    </section>
  );
}

function statusClass(status: string) {
  return status === "delivered"
    ? "bg-[#E8EFE4] text-[#56704B]"
    : status === "cancelled"
      ? "bg-[#FFF1ED] text-[#9A4D3A]"
      : "bg-[#F2EEE6] text-[#8C806D]";
}
