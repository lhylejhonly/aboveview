'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ShoppingBag, ShoppingCart, UserRound } from 'lucide-react';
import { supabase } from '@/lib/supabase';

export function StoreHeader({ onOpenLogin, onOpenProfile, onOpenCart, cartCount = 0, overlay = false }: { onOpenLogin?: () => void; onOpenProfile?: () => void; onOpenCart?: () => void; cartCount?: number; overlay?: boolean }) {
  const [email, setEmail] = useState<string | null>(null);
  const [cartBump, setCartBump] = useState(false);
  const previousCartCount = useRef<number | null>(null);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (mounted) setEmail(session?.user.email ?? null);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setEmail(session?.user.email ?? null);
    });
    return () => { mounted = false; subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (previousCartCount.current === null) {
      previousCartCount.current = cartCount;
      return;
    }
    if (previousCartCount.current !== cartCount) {
      previousCartCount.current = cartCount;
      setCartBump(true);
      const timer = window.setTimeout(() => setCartBump(false), 500);
      return () => window.clearTimeout(timer);
    }
  }, [cartCount]);

  const scrollToCollection = (event: React.MouseEvent<HTMLElement>) => {
    event.preventDefault();
    document.getElementById('product-grid-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <header className={overlay
      ? 'absolute inset-x-0 top-0 z-40 border-b border-white/15 bg-transparent text-white'
      : 'sticky top-0 z-40 border-b border-[#DDD9D2] bg-[#FCFBF9] text-[#242220] shadow-[0_2px_12px_rgba(31,29,27,0.06)]'}>
      <div className="relative mx-auto flex h-[4.25rem] w-full max-w-[1920px] items-center justify-between px-1.5 sm:h-20 sm:px-6 md:px-10 lg:px-16 max-[380px]:h-16 max-[380px]:px-1">
        <a href="/" className="group absolute inset-x-0 z-10 mx-auto flex h-[4.25rem] w-28 items-center justify-center overflow-visible rounded-sm transition-opacity hover:opacity-70 focus-visible:opacity-70 sm:h-24 sm:w-44 max-[380px]:h-16 max-[380px]:w-20" aria-label="Go to Above Apprl home"><img src="/images/logo.png" alt="Above Apprl mountain logo" className={`${overlay ? 'brightness-0 invert' : ''} h-full w-full object-contain transition-transform duration-300 group-hover:scale-[1.04]`} /></a>
        <div className="relative z-20 flex min-w-0 items-center gap-0 sm:gap-2" aria-label="Shopping actions">
          <button onClick={scrollToCollection} className="flex min-h-11 min-w-11 items-center justify-center p-1.5 transition-colors hover:text-[#8C806D]" title="View shopping collection" aria-label="View shopping collection"><ShoppingBag className="h-5 w-5 stroke-[1.45]" /></button>
          <motion.button onClick={onOpenCart} animate={cartBump ? { scale: [1, 1.16, 1] } : { scale: 1 }} transition={{ duration: 0.35, ease: 'easeOut' }} className="relative flex min-h-11 min-w-11 items-center justify-center p-1.5 transition-colors hover:text-[#8C806D]" title="Open cart" aria-label={`Open cart${cartCount ? `, ${cartCount} item${cartCount === 1 ? '' : 's'}` : ''}`}><ShoppingCart className="h-5 w-5 stroke-[1.45]" />{cartCount > 0 && <motion.span animate={cartBump ? { scale: [1, 1.35, 1] } : { scale: 1 }} transition={{ duration: 0.35 }} className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#B85D3D] px-1 text-[9px] font-bold text-white">{cartCount > 9 ? '9+' : cartCount}</motion.span>}</motion.button>
        </div>
        <nav className="relative z-20 ml-auto flex min-w-0 items-center justify-end" aria-label="Account actions">
          {email ? <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5"><div className="hidden text-right leading-tight lg:block"><p className={overlay ? 'text-[8px] font-bold uppercase tracking-[.18em] text-white/75' : 'text-[8px] font-bold uppercase tracking-[.18em] text-[#8C806D]'}>Member access</p><p className={overlay ? 'mt-1 max-w-[150px] truncate text-[10px] text-white/70' : 'mt-1 max-w-[150px] truncate text-[10px] text-[#77716A]'}>{email}</p></div><button onClick={onOpenProfile} className={overlay ? 'relative flex min-h-11 shrink-0 items-center gap-1.5 px-1.5 text-white transition-colors hover:text-white/70 sm:px-2' : 'relative flex min-h-11 shrink-0 items-center gap-1.5 px-1.5 text-[#242220] transition-colors hover:text-[#8C806D] sm:px-2'} title="Open customer profile" aria-label="Open customer profile"><UserRound className="h-5 w-5 stroke-[1.45]" /><span className="hidden text-[9px] font-bold uppercase tracking-wider sm:inline">Profile</span></button></div> : <button onClick={onOpenLogin} className={overlay ? 'flex min-h-11 shrink-0 items-center gap-2 border border-white/60 bg-white/15 px-2 text-white backdrop-blur-sm transition-colors hover:bg-white/25 sm:px-3' : 'flex min-h-11 shrink-0 items-center gap-2 border border-[#2D2926] bg-[#2D2926] px-2 text-[#FCFBF9] transition-colors hover:bg-[#5A5A40] sm:px-3'} title="Sign in or create account" aria-label="Sign in or create account"><UserRound className="h-4 w-4 shrink-0 stroke-[1.45]" /><span className="hidden text-[9px] font-bold uppercase tracking-[.14em] sm:inline">Sign in to order</span></button>}
        </nav>
      </div>
    </header>
  );
}
