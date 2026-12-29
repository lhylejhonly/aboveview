'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ChevronRight,
  LayoutDashboard,
  Menu,
  Bell,
  Package,
  MessageCircle,
  Settings,
  Tag,
  TicketPercent,
  Truck,
  X,
  LogOut,
} from 'lucide-react';
import { useAdmin } from '@/context/AdminContext';
import { supabase } from '@/lib/supabase';
import { useEffect, useRef, useState } from 'react';

type BadgeKey = 'orders' | 'reviews';
type NavigationItem = { href: string; label: string; icon: typeof LayoutDashboard; badgeKey?: BadgeKey; hash?: string };

const navigation: NavigationItem[] = [
  { href: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/admin/orders', label: 'Orders', icon: Package, badgeKey: 'orders' },
  { href: '/admin/reviews', label: 'Reviews', icon: MessageCircle, badgeKey: 'reviews' },
  { href: '/admin/products', label: 'Products', icon: Package },
  { href: '/admin/categories', label: 'Categories', icon: Tag },
  { href: '/admin/vouchers', label: 'Vouchers', icon: TicketPercent },
  { href: '/admin/shipping', label: 'Shipping', icon: Truck },
  { href: '/admin/settings', label: 'Settings', icon: Settings },
];

export function AdminSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { logout } = useAdmin();
  const router = useRouter();
  const [hash, setHash] = useState('');
  const [badges, setBadges] = useState({ orders: 0, reviews: 0 });

  useEffect(() => {
    const updateHash = () => setHash(window.location.hash.replace(/^#/, ''));
    updateHash();
    window.addEventListener('hashchange', updateHash);
    return () => window.removeEventListener('hashchange', updateHash);
  }, []);

  useEffect(() => {
    let mounted = true;
    const refreshBadges = async () => {
      try {
        const [ordersResponse, reviewsResponse] = await Promise.all([
          fetch('/api/admin/orders', { cache: 'no-store' }),
          fetch('/api/admin/reviews', { cache: 'no-store' }),
        ]);
        const [ordersData, reviewsData] = await Promise.all([ordersResponse.json(), reviewsResponse.json()]);
        if (!mounted) return;
        setBadges({
          orders: Array.isArray(ordersData.orders) ? ordersData.orders.filter((order: { status?: string }) => order.status === 'pending').length : 0,
          reviews: Array.isArray(reviewsData.reviews) ? reviewsData.reviews.length : 0,
        });
      } catch {
        // Keep the last known counts while the admin workspace is offline.
      }
    };
    void refreshBadges();
    const timer = window.setInterval(refreshBadges, 15000);
    return () => { mounted = false; window.clearInterval(timer); };
  }, []);

  const handleLogout = () => {
    void logout();
    router.push('/');
  };

  return (
    <aside className="flex h-full w-[min(18rem,calc(100vw-3rem))] shrink-0 flex-col border-r border-[#383c43] bg-[#20242b] text-[#f2f0ea]">
      <div className="flex h-20 shrink-0 items-center gap-3 border-b border-[#383c43] px-5 sm:px-6">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#74784f] text-sm font-black tracking-tight">AV</div>
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.22em]">Above Viewing</p>
          <p className="mt-1 text-[10px] uppercase tracking-widest text-[#92958f]">Admin workspace</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-6">
        <p className="px-3 pb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-[#777b80]">Manage</p>
        {navigation.map(({ href, label, icon: Icon, badgeKey, hash: itemHash }) => {
          const active = itemHash
            ? pathname === href && hash === itemHash
            : (pathname === href && !hash) || (href !== '/admin/dashboard' && pathname.startsWith(`${href}/`));
          const badge = badgeKey ? badges[badgeKey] : 0;
          return (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              className={`group flex items-center gap-3 rounded-lg px-3 py-3 text-sm transition-all duration-200 ${
                active
                  ? 'bg-[#74784f] font-semibold text-[#fbfaf6] shadow-sm'
                  : 'text-[#a4a6a4] hover:bg-[#2c3138] hover:text-[#f2f0ea]'
              }`}
            >
              <Icon className={`h-[18px] w-[18px] transition-colors ${active ? 'text-[#fbfaf6]' : 'text-[#858a87] group-hover:text-[#d7d8d1]'}`} strokeWidth={1.7} />
              <span>{label}</span>
              {badge > 0 && <span className={`ml-auto inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${active ? 'bg-white/20 text-white' : 'bg-[#b56b4d] text-white'}`}>{badge > 99 ? '99+' : badge}</span>}
              {active && <ChevronRight className="ml-auto h-4 w-4" strokeWidth={1.7} />}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-[#383c43] p-4">
        <button onClick={handleLogout} className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm text-[#a4a6a4] transition-colors hover:bg-[#2c3138] hover:text-[#f2f0ea]">
          <LogOut className="h-[18px] w-[18px]" strokeWidth={1.7} />
          Sign out
        </button>
      </div>
    </aside>
  );
}

export function AdminLayout({ children, title, description, action }: { children: React.ReactNode; title: string; description?: string; action?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen bg-[#f5f4f0] text-[#24272b]">
      <div className="flex min-h-screen">
        <div className="fixed inset-y-0 left-0 z-50 hidden lg:block"><AdminSidebar /></div>
        {open && <button aria-label="Close navigation" onClick={() => setOpen(false)} className="fixed inset-0 z-40 bg-[#16191e]/60 lg:hidden" />}
        <div className={`fixed inset-y-0 left-0 z-50 transition-transform duration-300 lg:hidden ${open ? 'translate-x-0' : '-translate-x-full'}`}>
          <div className="relative h-full"><AdminSidebar onNavigate={() => setOpen(false)} /><button aria-label="Close navigation" onClick={() => setOpen(false)} className="absolute right-3 top-5 rounded-md p-2 text-[#a4a6a4] hover:bg-[#2c3138]"><X className="h-5 w-5" /></button></div>
        </div>
        <main className="min-w-0 flex-1 lg:ml-64">
          <header className="flex min-h-20 flex-wrap items-center justify-between gap-3 border-b border-[#deded8] bg-[#f8f7f3] px-3 py-3 sm:px-8 sm:py-4">
            <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-3"><button aria-label="Open navigation" onClick={() => setOpen(true)} className="shrink-0 rounded-md p-2 text-[#51565b] hover:bg-[#e9e9e3] lg:hidden"><Menu className="h-5 w-5" /></button><div className="min-w-0"><h1 className="truncate text-lg font-semibold tracking-tight sm:text-2xl">{title}</h1>{description && <p className="mt-1 hidden truncate text-sm text-[#777b80] sm:block">{description}</p>}</div></div>
            <div className="flex shrink-0 items-center gap-2 sm:gap-3"><OrderNotifications />{action}</div>
          </header>
          <div className="mx-auto max-w-[1500px] p-3 sm:p-8">{children}</div>
        </main>
      </div>
    </div>
  );
}

function OrderNotifications() {
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<{ title: string; body: string; link: string; linkLabel: string } | null>(null);
  const orderSnapshot = useRef<Record<string, string> | null>(null);

  useEffect(() => {
    let mounted = true;
    const checkOrders = async () => {
      try {
        const response = await fetch('/api/admin/orders', { cache: 'no-store' });
        if (!response.ok) return;
        const data = await response.json();
        if (!mounted) return;
        const orders = Array.isArray(data.orders) ? data.orders : [];
        const nextSnapshot = Object.fromEntries(orders.map((order: { id: string; status: string }) => [order.id, order.status]));
        if (orderSnapshot.current) {
          const newOrder = orders.find((order: { id: string }) => !orderSnapshot.current?.[order.id]);
          const changedOrder = orders.find((order: { id: string; status: string }) => orderSnapshot.current?.[order.id] && orderSnapshot.current[order.id] !== order.status);
          const update = newOrder
            ? { title: 'New order received', body: `${newOrder.order_number} is waiting for review.`, link: '/admin/orders', linkLabel: 'Open Orders' }
            : changedOrder
              ? { title: 'Order updated', body: `${changedOrder.order_number} is now ${changedOrder.status}.`, link: '/admin/orders', linkLabel: 'Open Orders' }
              : null;
          if (update) {
            setCount(value => value + 1);
            setToast(update);
            window.setTimeout(() => setToast(null), 6000);
            if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
              new Notification(update.title, { body: update.body });
            }
          }
        }
        orderSnapshot.current = nextSnapshot;
      } catch { /* The dashboard remains usable if notifications are unavailable. */ }
    };
    void checkOrders();
    const timer = window.setInterval(checkOrders, 15000);
    const reviewChannel = supabase.channel('admin-review-notifications').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'product_reviews' }, () => {
      const update = { title: 'New customer review', body: 'A customer just submitted a rating and comment.', link: '/admin/reviews', linkLabel: 'Open Reviews' };
      setCount(value => value + 1); setToast(update); window.setTimeout(() => setToast(null), 6000);
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') new Notification(update.title, { body: update.body });
    }).subscribe();
    return () => { mounted = false; window.clearInterval(timer); void supabase.removeChannel(reviewChannel); };
  }, []);

  const enableNotifications = async () => {
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') await Notification.requestPermission();
  };

  return <div className="relative">
    <button aria-label="Store notifications" onClick={() => { setOpen(value => !value); setCount(0); void enableNotifications(); }} className="relative rounded-full border border-[#deded8] bg-white p-2.5 text-[#626741] shadow-sm transition hover:border-[#74784f] hover:bg-[#f3f4ed]">
      <Bell className="h-4 w-4" strokeWidth={1.8} />
      {count > 0 && <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#b56b4d] px-1 text-[9px] font-bold text-white">{count > 9 ? '9+' : count}</span>}
    </button>
    {open && <div className="absolute right-0 top-12 z-30 w-64 rounded-xl border border-[#deded8] bg-white p-4 text-xs shadow-xl"><p className="font-semibold text-[#24272b]">Store notifications</p><p className="mt-1 leading-5 text-[#777b80]">New orders and customer reviews will appear here and trigger a browser notification.</p><div className="mt-3 grid grid-cols-2 gap-2"><Link href="/admin/orders" className="rounded-lg bg-[#20242b] px-2 py-2 text-center font-semibold text-white hover:bg-[#74784f]">Orders</Link><Link href="/admin/reviews" className="rounded-lg border border-[#dfe0da] px-2 py-2 text-center font-semibold text-[#626741] hover:bg-[#f2f3ed]">Reviews</Link></div></div>}
    {toast && <div role="status" className="fixed right-5 top-24 z-[70] w-[min(22rem,calc(100vw-2.5rem))] rounded-xl border border-[#d8dccb] bg-white p-4 shadow-2xl"><p className="text-sm font-semibold text-[#24272b]">{toast.title}</p><p className="mt-1 text-xs leading-5 text-[#777b80]">{toast.body}</p><Link href="/admin/orders" onClick={() => setToast(null)} className="mt-3 inline-block text-xs font-bold text-[#626741] hover:text-[#20242b]">Open Orders →</Link></div>}
  </div>;
}

export function AdminAuthGate({ children }: { children: React.ReactNode }) {
  const { isAdmin, loading } = useAdmin();
  if (loading) return <div className="flex min-h-screen items-center justify-center bg-[#20242b] text-sm text-[#c4c7bf]">Loading admin workspace…</div>;
  if (!isAdmin) return <AdminLoginGate />;
  return <>{children}</>;
}

function AdminLoginGate() {
  const { login } = useAdmin();
  const [password, setPassword] = useState('');
  const [error, setError] = useState(false);
  const router = useRouter();
  return <div className="flex min-h-screen items-center justify-center bg-[#20242b] px-5"><form onSubmit={async e => { e.preventDefault(); try { if (await login(password)) router.push('/admin/dashboard'); else { setError(true); setPassword(''); } } catch { setError(true); setPassword(''); } }} className="w-full max-w-sm rounded-xl border border-[#41464e] bg-[#292e35] p-7 text-[#f2f0ea] shadow-2xl"><div className="mb-7 flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#74784f] text-sm font-black">AV</div><div><p className="text-xs font-black uppercase tracking-[0.2em]">Admin access</p><p className="mt-1 text-xs text-[#9da19c]">Sign in to manage your store</p></div></div><label className="mb-2 block text-xs font-medium text-[#c8cbc4]">Password</label><input autoFocus type="password" value={password} onChange={e => { setPassword(e.target.value); setError(false); }} className="w-full rounded-lg border border-[#4a5058] bg-[#20242b] px-3 py-3 text-sm outline-none focus:border-[#8a8e5c]" />{error && <p className="mt-2 text-xs text-[#e79577]">Incorrect password.</p>}<button className="mt-5 w-full rounded-lg bg-[#74784f] py-3 text-sm font-semibold text-white transition-colors hover:bg-[#858a5a]">Continue</button><button type="button" onClick={() => router.push('/')} className="mt-3 w-full py-2 text-xs text-[#999e9a] hover:text-white">Return to storefront</button></form></div>;
}
