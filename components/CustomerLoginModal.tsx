'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';

interface CustomerLoginModalProps { onClose: () => void; }

const ease = [0.22, 1, 0.36, 1] as const;
const SAVED_EMAIL_KEY = 'above_saved_email';
const inputClass = 'h-[72px] w-full rounded-[14px] border border-[#D6CFC7] bg-[#FCFBF9] px-5 pr-16 text-[17px] text-[#2D2926] shadow-[inset_0_1px_0_rgba(255,255,255,.75)] outline-none transition-all placeholder:text-[#9A9288] focus:border-[#8C806D] focus:bg-white focus:ring-4 focus:ring-[#D4B483]/20';

export function CustomerLoginModal({ onClose }: CustomerLoginModalProps) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [saveEmail, setSaveEmail] = useState(true);

  useEffect(() => {
    const savedEmail = window.localStorage.getItem(SAVED_EMAIL_KEY);
    if (savedEmail) setEmail(savedEmail);
    const { data: { subscription } } = supabase.auth.onAuthStateChange(event => {
      if (event === 'SIGNED_IN') onClose();
    });
    return () => subscription.unsubscribe();
  }, [onClose]);

  const sendMagicLink = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    setMessage('');
    const normalizedEmail = email.trim().toLowerCase();
    try {
      const response = await fetch('/api/auth/magic-link', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: normalizedEmail }) });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) setError(result.error ?? 'Unable to send the sign-in link.');
      else {
        if (saveEmail) window.localStorage.setItem(SAVED_EMAIL_KEY, normalizedEmail);
        else window.localStorage.removeItem(SAVED_EMAIL_KEY);
        setMessage('Secure sign-in link sent. Check your email to continue.');
      }
    } catch {
      setError('Unable to send the sign-in link. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return <AccessModal onClose={onClose}>
    <form onSubmit={sendMagicLink} className="relative overflow-hidden px-7 pb-8 pt-9 sm:px-12 sm:pb-11 sm:pt-10">
      <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[#D4B483]/15 blur-3xl" />
      <div className="relative mb-8 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-full border border-[#D4B483]/65 bg-[#2D2926] shadow-[0_8px_20px_rgba(45,41,38,.18)]">
          <img src="/images/logo.png" alt="" className="h-8 w-8 object-contain brightness-0 invert" />
        </div>
        <div>
          <p className="font-cinzel text-[11px] font-bold tracking-[.28em] text-[#2D2926]">ABOVE APPRL</p>
          <p className="mt-1 text-[9px] uppercase tracking-[.22em] text-[#9A8061]">Everyday ascent</p>
        </div>
      </div>
      <div className="relative h-px w-12 bg-gradient-to-r from-[#B85D3D] to-[#D4B483]" />
      <h2 className="relative mt-5 font-cormorant text-[43px] font-semibold leading-none tracking-[-.03em] text-[#2D2926] sm:text-[49px]">Sign in</h2>
      <p className="relative mt-3 max-w-md text-[16px] leading-7 text-[#716A63]">Enter your email and we&apos;ll send you a secure sign-in link</p>
      <label className="relative mt-8 block">
        <span className="sr-only">Email</span>
        <input required type="email" autoComplete="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} className={inputClass} />
        <button type="submit" aria-label="Continue with email" disabled={loading} className="absolute right-3 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-[#2D2926] text-[#F4F1EE] shadow-[0_6px_14px_rgba(45,41,38,.2)] transition-all hover:bg-[#5A5A40] hover:shadow-[0_8px_18px_rgba(45,41,38,.25)] disabled:cursor-wait disabled:opacity-50">
          <ArrowRight className="h-6 w-6" strokeWidth={1.7} />
        </button>
      </label>
      <label className="mt-5 flex cursor-pointer items-center gap-3 text-[15px] font-medium text-[#4A443F]">
        <input type="checkbox" checked={saveEmail} onChange={e => setSaveEmail(e.target.checked)} className="h-5 w-5 cursor-pointer accent-[#5A5A40]" />
        <span>Save email for Faster Checkout</span>
      </label>
      {error && <Feedback tone="error">{error}</Feedback>}
      {message && <Feedback tone="success">{message}</Feedback>}
      <p className="mt-10 border-t border-[#DED7CF] pt-6 text-center text-[12px] leading-6 text-[#928A81]">By continuing, you agree to our <button type="button" className="font-medium text-[#6F604A] underline decoration-[#B79A69] underline-offset-2 hover:text-[#2D2926]">Terms of service</button></p>
    </form>
  </AccessModal>;
}

function Feedback({ tone, children }: { tone: 'error' | 'success'; children: React.ReactNode }) { return <p role={tone === 'error' ? 'alert' : 'status'} className={`mt-5 rounded-md border p-3 text-xs leading-5 ${tone === 'error' ? 'border-[#E5BDB0] bg-[#FFF5F1] text-[#9A4D3A]' : 'border-[#CFDCC8] bg-[#F0F5ED] text-[#4D633E]'}`}>{children}</p>; }

function AccessModal({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  return <AnimatePresence><motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-[#171513]/82 p-3 backdrop-blur-md sm:p-5"><motion.div initial={{ opacity: 0, y: 24, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16, scale: .98 }} transition={{ duration: .45, ease }} className="relative my-auto w-full max-w-[570px] overflow-hidden rounded-[24px] border border-[#E0D4C5] bg-[#F4F1EE] shadow-[0_28px_90px_rgba(0,0,0,.42)]"><button onClick={onClose} className="absolute right-4 top-4 z-10 rounded-full p-2 text-[#776F67] transition-colors hover:bg-[#E5DED6] hover:text-[#2D2926]" title="Close login" aria-label="Close login"><X className="h-5 w-5" /></button>{children}</motion.div></motion.div></AnimatePresence>;
}
