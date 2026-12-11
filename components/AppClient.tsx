'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import { CartItem, Category, ViewMode, Product } from '@/types';
import { BrandHeader } from '@/components/BrandHeader';
import { FilterBar } from '@/components/FilterBar';
import { ProductCard } from '@/components/ProductCard';
import { ProductSkeletonCard } from '@/components/ProductSkeleton';
import { Footer } from '@/components/Footer';
import { BackToTop } from '@/components/BackToTop';
import { StylistDrawer } from '@/components/StylistDrawer';
import { WallpaperGeneratorStudio } from '@/components/WallpaperGeneratorStudio';
import { QuickViewModal } from '@/components/QuickViewModal';
import { TopProgressBar } from '@/components/TopProgressBar';
import { CustomerOrderModal } from '@/components/CustomerOrderModal';
import { getProductSizeStock } from '@/lib/inventory';
import { StoreHeader } from '@/components/StoreHeader';
import { CustomerLoginModal } from '@/components/CustomerLoginModal';
import { CartDrawer } from '@/components/CartDrawer';
import { StoreInfoModal } from '@/components/StoreInfoModal';
import { StoreInfoTopic } from '@/data/storeInfo';
import { CustomerProfileModal } from '@/components/CustomerProfileModal';
import { AddedToCartModal } from '@/components/AddedToCartModal';
import { WelcomeOfferModal } from '@/components/WelcomeOfferModal';
import { MemberWelcomeModal } from '@/components/MemberWelcomeModal';
import { PromoMarquee } from '@/components/PromoMarquee';
import { MarketingAd } from '@/components/MarketingAd';
import { useAdmin } from '@/context/AdminContext';
import { TicketPercent, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { WELCOME_OFFER_ENABLED } from '@/lib/welcome-offer';

export default function AppClient({ collectionsOnly = false }: { collectionsOnly?: boolean }) {
  const { isAdmin, products: adminProducts, categories, loading, error, refresh } = useAdmin();
  const router = useRouter();
  const [activeCategory, setActiveCategory] = useState<Category | ''>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [allFlipped, setAllFlipped] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [stylistOpen, setStylistOpen] = useState(false);
  const [wallpaperStudioOpen, setWallpaperStudioOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [orderProduct, setOrderProduct] = useState<Product | null>(null);
  const [orderSize, setOrderSize] = useState<string | undefined>();
  const [customerLoginOpen, setCustomerLoginOpen] = useState(false);
  const [customerProfileOpen, setCustomerProfileOpen] = useState(false);
  const [customBannerUrl, setCustomBannerUrl] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [addedToCart, setAddedToCart] = useState<{ product: Product; size: string } | null>(null);
  const [storeInfoTopic, setStoreInfoTopic] = useState<StoreInfoTopic | null>(null);
  const [cartHydrated, setCartHydrated] = useState(false);
  const [activeVoucher, setActiveVoucher] = useState<{ code: string; discountPercent: number; remainingUses: number | null } | null>(null);
  const [welcomeOfferOpen, setWelcomeOfferOpen] = useState(false);
  const [memberWelcomeEmail, setMemberWelcomeEmail] = useState<string | null>(null);
  const [customerLoggedIn, setCustomerLoggedIn] = useState(false);
  const ITEMS_PER_PAGE = 6;
  const CUSTOMER_SESSION_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

  useEffect(() => {
    fetch('/api/vouchers/validate', { cache: 'no-store' })
      .then(response => response.json())
      .then(data => setActiveVoucher(data.voucher ?? null))
      .catch(() => setActiveVoucher(null));
  }, []);

  useEffect(() => {
    let mounted = true;
    const maybeShowWelcomeOffer = async () => {
      try {
        if (sessionStorage.getItem('above_welcome_offer_seen') === 'true') return;
      } catch {}
      const { data: { session } } = await supabase.auth.getSession();
      if (mounted) {
        setCustomerLoggedIn(Boolean(session));
        if (!session) setWelcomeOfferOpen(true);
      }
    };
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setCustomerLoggedIn(Boolean(session));
      if (session) setWelcomeOfferOpen(false);
      if (event === 'SIGNED_IN' && session?.user.email) {
        void (async () => {
          const { count, error } = await supabase.from('orders').select('id', { count: 'exact', head: true }).eq('user_id', session.user.id).ilike('voucher_code', 'WELCOME5').neq('status', 'cancelled');
          if (WELCOME_OFFER_ENABLED && !error && (count ?? 0) === 0) setMemberWelcomeEmail(session.user.email ?? null);
        })();
      }
    });
    const timer = window.setTimeout(() => void maybeShowWelcomeOffer(), 900);
    return () => { mounted = false; window.clearTimeout(timer); subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    const sessionStartedKey = 'above_customer_session_started_at';
    const enforceSessionAge = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        localStorage.removeItem(sessionStartedKey);
        return;
      }
      const startedAt = Number(localStorage.getItem(sessionStartedKey));
      if (!startedAt) {
        localStorage.setItem(sessionStartedKey, String(Date.now()));
      } else if (Date.now() - startedAt >= CUSTOMER_SESSION_MAX_AGE) {
        await supabase.auth.signOut();
        localStorage.removeItem(sessionStartedKey);
      }
    };
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session) localStorage.setItem(sessionStartedKey, String(Date.now()));
      if (event === 'SIGNED_OUT') localStorage.removeItem(sessionStartedKey);
    });
    void enforceSessionAge();
    return () => subscription.unsubscribe();
  }, []);

  const closeWelcomeOffer = () => {
    try { sessionStorage.setItem('above_welcome_offer_seen', 'true'); } catch {}
    setWelcomeOfferOpen(false);
  };

  useEffect(() => {
    setActiveCategory(current => {
      if (categories.length === 0) return '';
      if (current === '') return current;
      return categories.some(category => category.id === current)
        ? current
        : categories[0].id as Category;
    });
  }, [categories]);

  useEffect(() => {
    const requestedProduct = new URLSearchParams(window.location.search).get('product');
    if (!requestedProduct) return;
    const product = adminProducts.find(item => item.id === requestedProduct);
    if (product) { setQuickViewProduct(product); window.history.replaceState({}, '', window.location.pathname); }
  }, [adminProducts]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('raw_view_mode_preference');
      if (saved === 'grid' || saved === 'large') setViewMode(saved);
    } catch {}
  }, []);

  useEffect(() => {
    try { localStorage.setItem('raw_view_mode_preference', viewMode); } catch {}
  }, [viewMode]);

  useEffect(() => {
    try { const saved = localStorage.getItem('above_cart'); if (saved) setCartItems(JSON.parse(saved) as CartItem[]); } catch {} finally { setCartHydrated(true); }
  }, []);

  useEffect(() => { if (cartHydrated) try { localStorage.setItem('above_cart', JSON.stringify(cartItems)); } catch {} }, [cartHydrated, cartItems]);

  useEffect(() => {
    if (isAdmin) router.push('/admin/dashboard');
  }, [isAdmin, router]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  const handleToggleFlipAll = () => {
    const next = !allFlipped;
    setAllFlipped(next);
    showToast(next ? 'Flipped all items to BACK designs' : 'Flipped all items to FRONT designs');
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    showToast(next ? 'Card Flip Sound Effects Enabled' : 'Sound Effects Muted');
  };

  const addToCart = (product: Product, size: string) => {
    setCartItems(current => { const sizeStock = getProductSizeStock(product, size); if (sizeStock <= 0) return current; const existing = current.find(item => item.product.id === product.id && item.size === size); if (existing) return current.map(item => item === existing ? { ...item, quantity: Math.min(sizeStock, item.quantity + 1) } : item); return [...current, { product, size, quantity: 1 }]; });
    setQuickViewProduct(null); setCartOpen(false); setAddedToCart({ product, size });
  };

  const updateCartQuantity = (productId: string, size: string, quantity: number) => setCartItems(current => quantity <= 0 ? current.filter(item => !(item.product.id === productId && item.size === size)) : current.map(item => item.product.id === productId && item.size === size ? { ...item, quantity } : item));

  const filteredProducts = useMemo(() => {
    return adminProducts.filter((product) => {
      const matchesCategory = activeCategory === '' || product.category === activeCategory;
      const query = searchQuery.toLowerCase().trim();
      const matchesSearch = !query ||
        product.name.toLowerCase().includes(query) ||
        product.description.toLowerCase().includes(query) ||
        product.code.toLowerCase().includes(query) ||
        product.fabricDetails.toLowerCase().includes(query) ||
        product.tags.some(t => t.toLowerCase().includes(query));
      return matchesCategory && matchesSearch;
    }).sort((a, b) => {
      if (sortBy === 'price-low') return a.price - b.price;
      if (sortBy === 'price-high') return b.price - a.price;
      if (sortBy === 'gsm') return b.gsm - a.gsm;
      if (sortBy === 'rating') return b.rating - a.rating;
      if (!!a.isComingSoon !== !!b.isComingSoon) return a.isComingSoon ? 1 : -1;
      return (b.isBestseller ? 1 : 0) - (a.isBestseller ? 1 : 0);
    });
  }, [activeCategory, searchQuery, sortBy, adminProducts]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / ITEMS_PER_PAGE));
  const paginatedProducts = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredProducts.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredProducts, currentPage]);

  const activeCollectionComingSoon = useMemo(() => {
    const collectionProducts = adminProducts.filter(product => activeCategory !== '' && product.category === activeCategory);
    return collectionProducts.length > 0 && collectionProducts.every(product => product.isComingSoon);
  }, [activeCategory, adminProducts]);

  const activeCollectionLabel = categories.find(category => category.id === activeCategory)?.label;

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    document.getElementById('product-grid-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F7F5F0] text-[#1F1D1B] font-sans flex flex-col relative selection:bg-[#1F1D1B] selection:text-[#F7F5F0]">
      <TopProgressBar isLoading={loading} />
      {collectionsOnly && <StoreHeader onOpenLogin={() => setCustomerLoginOpen(true)} onOpenProfile={() => router.push('/profile')} onOpenCart={() => setCartOpen(true)} cartCount={cartItems.reduce((sum, item) => sum + item.quantity, 0)} />}
      {collectionsOnly && <div className="border-b border-[#3B352F] bg-[#1F1D1B] px-4 py-2.5 text-center text-[9px] font-bold uppercase tracking-[.22em] text-[#D4B483]">Free shipping on orders ₱2,500 and above</div>}
      {!collectionsOnly && WELCOME_OFFER_ENABLED && <PromoMarquee />}

      {toastMessage && (
        <motion.div initial={{ opacity: 0, y: 12, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border border-[#C2B280]/40 bg-[#1F1D1B] px-4 py-2.5 text-xs font-sans font-semibold tracking-wider text-[#F7F5F0] shadow-2xl">
          <span className="w-2 h-2 rounded-full bg-[#C2B280]" />
          <span>{toastMessage}</span>
        </motion.div>
      )}

      {WELCOME_OFFER_ENABLED && memberWelcomeEmail && <MemberWelcomeModal email={memberWelcomeEmail} onClose={() => setMemberWelcomeEmail(null)} />}

      {customBannerUrl && (
        <div className="relative w-full h-32 sm:h-44 md:h-52 bg-[#1F1D1B] overflow-hidden border-b border-[#E2DDD5] group">
          <img src={customBannerUrl} alt="Store Hero Banner" className="w-full h-full object-cover opacity-90 transition-all duration-700 group-hover:scale-105" referrerPolicy="no-referrer" />
          <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/40 to-transparent flex items-center p-6 sm:p-10">
            <div className="max-w-xl text-[#F7F5F0]">
              <span className="px-2.5 py-0.5 bg-[#5A5A40] text-[9px] font-sans uppercase tracking-widest font-semibold rounded-md">HERITAGE BANNER</span>
              <h2 className="font-climate text-xl sm:text-3xl text-[#F7F5F0] uppercase tracking-tight my-1">ABOVE APPRL</h2>
              <p className="font-sans text-xs text-[#E5E0DA] uppercase tracking-wider">Custom Web Banner • Earth Tone Collection</p>
            </div>
          </div>
          <button onClick={() => setCustomBannerUrl(null)} className="absolute top-3 right-3 p-1.5 bg-[#1F1D1B]/80 text-[#F7F5F0] border border-[#E2DDD5] rounded-full hover:bg-[#F7F5F0] hover:text-[#1F1D1B] transition-all">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {collectionsOnly ? (
        <section className="border-b border-[#D6CFC7] bg-[#2B2724] text-[#F4F1EE]">
          <div className="mx-auto grid min-h-[310px] max-w-[1440px] md:grid-cols-[.82fr_1.18fr]">
            <motion.div initial={{ opacity: 0, x: -18 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: .7, ease: [0.22, 1, 0.36, 1] }} className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-20">
              <p className="text-[9px] font-bold uppercase tracking-[.32em] text-[#D4B483]">Shop / All pieces</p>
              <h1 className="mt-4 font-cinzel text-4xl font-bold uppercase leading-[.95] tracking-[.04em] sm:text-6xl">All<br className="hidden sm:block" /> collections</h1>
              <p className="mt-5 max-w-sm font-cormorant text-lg italic text-[#D6CFC7]">A considered edit of everyday essentials, made to move with you.</p>
            </motion.div>
            <motion.div initial={{ opacity: 0, scale: 1.04 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }} className="relative min-h-[230px] overflow-hidden border-t border-[#D4B483]/20 md:min-h-0 md:border-l md:border-t-0">
              <img src="/images/above-hero.jpg.jpg" alt="Above Apprl collection" className="h-full w-full object-cover opacity-75 grayscale-[.2]" />
              <div className="absolute inset-0 bg-gradient-to-r from-[#2B2724]/35 via-transparent to-[#2B2724]/10" />
              <div className="absolute bottom-5 right-6 text-right sm:bottom-8 sm:right-10"><p className="text-[9px] font-bold uppercase tracking-[.25em] text-[#F4F1EE]/70">Above Apprl</p><p className="mt-1 font-cormorant text-xl italic text-[#D4B483]">The everyday ascent</p></div>
            </motion.div>
          </div>
        </section>
      ) : (
        <>
          <div className="relative">
            <StoreHeader overlay onOpenLogin={() => setCustomerLoginOpen(true)} onOpenProfile={() => router.push('/profile')} onOpenCart={() => setCartOpen(true)} cartCount={cartItems.reduce((sum, item) => sum + item.quantity, 0)} />
            <BrandHeader
              allFlipped={allFlipped} onToggleFlipAll={handleToggleFlipAll}
              soundEnabled={soundEnabled} onToggleSound={handleToggleSound}
              onOpenStylist={() => setStylistOpen(true)}
              onOpenTikTokShop={() => window.open("https://vt.tiktok.com/ZSPNJxSdD/?", "_blank", "noopener,noreferrer")}
              onOpenWallpaperStudio={() => setWallpaperStudioOpen(true)}
            />
          </div>
          <MarketingAd isLoggedIn={customerLoggedIn} />
        </>
      )}

      {activeVoucher && <div className="mx-3 mb-5 flex items-start justify-center gap-2 border border-[#C7D4B9] bg-[#EEF4E9] px-3 py-3 text-center text-[#4F633E] sm:mx-8 sm:items-center sm:gap-3 sm:px-4">
        <TicketPercent className="h-5 w-5 shrink-0" />
        <p className="text-xs font-semibold uppercase tracking-[.12em]">{activeVoucher.discountPercent}% off storewide with code <strong>{activeVoucher.code}</strong>{activeVoucher.remainingUses !== null ? ` · ${activeVoucher.remainingUses} left` : ''}</p>
      </div>}

      {false && <motion.section initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .35 }} transition={{ duration: .8, ease: [0.22, 1, 0.36, 1] }} className="mx-auto w-full max-w-7xl px-4 pb-5 pt-14 text-center sm:px-8 sm:pb-8 sm:pt-20">
        <div className="mx-auto flex max-w-xl items-center justify-center gap-4 text-[#B79A69]">
          <span className="h-px w-12 bg-[#B79A69]/60 sm:w-20" />
          <p className="font-sans text-[10px] font-bold uppercase tracking-[0.3em] text-[#8E8B82]">The latest collection</p>
          <span className="h-px w-12 bg-[#B79A69]/60 sm:w-20" />
        </div>
        <motion.h2 initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: .7, delay: .12 }} className="mt-5 font-cinzel text-3xl font-bold uppercase leading-none tracking-[.05em] text-[#1F1D1B] sm:text-5xl">Considered essentials</motion.h2>
        <p className="mx-auto mt-4 max-w-md font-cormorant text-lg italic text-[#5A5A40] sm:text-xl">Made to move with you.</p>
        <motion.div initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: .7, delay: .25 }} className="mx-auto mt-6 h-px w-14 bg-[#B79A69]" />
      </motion.section>}

      <FilterBar
          categories={categories}
          activeCategory={activeCategory} onSelectCategory={(cat) => { setActiveCategory(cat); setCurrentPage(1); }}
          searchQuery={searchQuery} onSearchChange={(q) => { setSearchQuery(q); setCurrentPage(1); }}
          sortBy={sortBy} onSortChange={(s) => { setSortBy(s); setCurrentPage(1); }}
          itemCount={filteredProducts.length} allFlipped={allFlipped} onToggleFlipAll={handleToggleFlipAll}
          onOpenWallpaperStudio={() => setWallpaperStudioOpen(true)}
          sizeGuideOnly={!collectionsOnly}
        />

      {activeCollectionComingSoon && (
        <div className="mx-3 mb-5 border border-[#D6CFC7] bg-[#E5E0DA] px-5 py-5 text-center sm:mx-8 sm:px-8">
          <p className="font-sans text-[10px] font-black uppercase tracking-[0.24em] text-[#8E8B82]">Upcoming Collection</p>
          <h2 className="mt-2 font-cinzel text-lg font-bold uppercase tracking-wide text-[#2D2926]">{activeCollectionLabel}</h2>
          <p className="mt-2 font-sans text-xs text-[#5A5A40]">This collection is coming soon. Preview the designs now and check back when they launch.</p>
        </div>
      )}

      <main id="product-grid-section" className={`flex-1 w-full max-w-7xl mx-auto px-3 py-5 sm:px-8 ${collectionsOnly ? 'sm:py-6' : ''}`}>
        {loading ? (
        <div className={`grid gap-3 sm:gap-5 ${viewMode === 'large' ? 'grid-cols-1 md:grid-cols-2 max-w-5xl mx-auto' : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'}`}>
            {Array.from({ length: 6 }).map((_, i) => <ProductSkeletonCard key={i} viewMode={viewMode === 'large' ? 'large' : 'grid'} />)}
          </div>
        ) : error ? (
          <div className="mx-auto my-16 max-w-lg rounded-xl border border-[#e2c8bd] bg-[#fff8f5] p-8 text-center">
            <p className="font-sans text-sm font-semibold text-[#8d4937]">We could not load the collection.</p>
            <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-[#936e62]">{error}</p>
            <button onClick={() => void refresh()} className="mt-5 rounded-lg bg-[#2d2926] px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-white hover:bg-[#5a5a40]">Try again</button>
          </div>
        ) : (
          <AnimatePresence mode="wait">
            {filteredProducts.length === 0 ? (
            <motion.div key="empty" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}
              className="py-20 text-center bg-[#E5E0DA] border border-[#D6CFC7] max-w-xl mx-auto my-12 p-8">
              <p className="font-cinzel text-lg font-bold text-[#2D2926] mb-2 uppercase tracking-wide">No matching pieces found</p>
              <p className="font-sans text-xs text-[#4A443F] mb-6">Try adjusting your search terms or filter selection.</p>
              <button onClick={() => { setActiveCategory(''); setSearchQuery(''); setCurrentPage(1); }}
                className="px-5 py-2.5 bg-[#2D2926] text-[#F4F1EE] font-sans text-xs font-black uppercase tracking-widest hover:bg-[#5A5A40] transition-all">
                Reset Filters
              </button>
            </motion.div>
            ) : (
            <motion.div key={`grid-${activeCategory}-${searchQuery}-${currentPage}-${viewMode}`} layout
              className={`grid gap-3 sm:gap-5 ${viewMode === 'large' ? 'grid-cols-1 md:grid-cols-2 max-w-5xl mx-auto' : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'}`}>
              <AnimatePresence mode="popLayout">
                {paginatedProducts.map((product, index) => (
                  <motion.div key={product.id} layout initial={{ opacity: 0, y: 32, scale: 0.97 }}
                    whileInView={{ opacity: 1, y: 0, scale: 1 }} viewport={{ once: true, margin: "-50px" }}
                    transition={{ duration: 0.55, delay: Math.min((index % 4) * 0.05, 0.2), ease: [0.16, 1, 0.3, 1] }}
                    className="w-full h-full flex">
                    <ProductCard product={product} forceFlipped={allFlipped} soundEnabled={soundEnabled} onQuickView={setQuickViewProduct} onOrder={(item, size) => { setQuickViewProduct(null); setOrderSize(size); setOrderProduct(item); }} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </motion.div>
            )}
          </AnimatePresence>
        )}
      </main>

      {false && <motion.section initial={{ opacity: 0, y: 28 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .2 }} transition={{ duration: .85, ease: [0.22, 1, 0.36, 1] }} className="mx-auto mt-14 grid w-full max-w-7xl items-stretch gap-0 overflow-hidden border-y border-[#D6CFC7] bg-[#2D2926] text-[#F4F1EE] sm:mt-20 md:grid-cols-2">
        <motion.div initial={{ opacity: 0, scale: 1.08 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true, amount: .2 }} transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }} className="min-h-[260px] overflow-hidden bg-[#1F1D1B] sm:min-h-[340px]">
          <img src="/images/above-hero.jpg.jpg" alt="Above Apprl campaign landscape" loading="lazy" className="h-full w-full object-cover opacity-70 grayscale transition duration-700 hover:scale-105 hover:opacity-85" />
        </motion.div>
        <motion.div initial={{ opacity: 0, x: 24 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, amount: .2 }} transition={{ duration: .75, delay: .12, ease: [0.22, 1, 0.36, 1] }} className="flex flex-col justify-center px-7 py-12 sm:px-12 sm:py-16">
          <p className="font-sans text-[10px] font-bold uppercase tracking-[0.28em] text-[#D4B483]">Above Apprl / Our approach</p>
          <h2 className="mt-4 max-w-sm font-climate text-3xl uppercase leading-[0.95] tracking-tight sm:text-5xl">Made for the journey.</h2>
          <p className="mt-5 max-w-md text-sm leading-7 text-[#D6CFC7]">Everyday streetwear with considered design, wearable silhouettes, and details that make each piece feel personal.</p>
          <a href="/collections" className="mt-7 w-fit border-b border-[#D4B483] pb-1 text-[10px] font-bold uppercase tracking-[0.22em] text-[#D4B483] transition-colors hover:text-white">Explore the collection ↗</a>
        </motion.div>
      </motion.section>}

      <Footer currentPage={currentPage} totalPages={totalPages} onPageChange={handlePageChange} onOpenInfo={setStoreInfoTopic} />

      <StylistDrawer isOpen={stylistOpen} onClose={() => setStylistOpen(false)} />
      <WallpaperGeneratorStudio isOpen={wallpaperStudioOpen} onClose={() => setWallpaperStudioOpen(false)} onApplyBannerToStore={(url) => { setCustomBannerUrl(url); showToast('Applied custom AI banner to Store Hero!'); }} />
      <QuickViewModal product={quickViewProduct} products={adminProducts} onSelectProduct={setQuickViewProduct} onClose={() => setQuickViewProduct(null)} onOpenLogin={() => setCustomerLoginOpen(true)} onAddToCart={addToCart} onOrder={(item, size) => { setQuickViewProduct(null); setOrderSize(size); setOrderProduct(item); }} />
      <CustomerOrderModal product={orderProduct} initialSize={orderSize} onClose={() => setOrderProduct(null)} onOpenProfile={() => router.push('/profile')} />
      {cartOpen && <CartDrawer items={cartItems} onClose={() => setCartOpen(false)} onRemove={(productId, size) => updateCartQuantity(productId, size, 0)} onQuantityChange={updateCartQuantity} onClear={() => setCartItems([])} onCheckout={item => { setCartOpen(false); setOrderSize(item.size); setOrderProduct(item.product); }} />}
      {addedToCart && <AddedToCartModal product={addedToCart.product} size={addedToCart.size} onClose={() => setAddedToCart(null)} onViewCart={() => { setAddedToCart(null); setCartOpen(true); }} onCheckout={() => { setAddedToCart(null); setOrderSize(addedToCart.size); setOrderProduct(addedToCart.product); }} />}
      <StoreInfoModal topic={storeInfoTopic} onClose={() => setStoreInfoTopic(null)} />
      {customerLoginOpen && <CustomerLoginModal onClose={() => setCustomerLoginOpen(false)} />}
      {customerProfileOpen && <CustomerProfileModal onClose={() => setCustomerProfileOpen(false)} />}
      {WELCOME_OFFER_ENABLED && welcomeOfferOpen && <WelcomeOfferModal onClose={closeWelcomeOffer} onOpenLogin={() => { closeWelcomeOffer(); setCustomerLoginOpen(true); }} />}


      <BackToTop />
    </div>
  );
}

