'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';

interface CustomerLoginModalProps { onClose: () => void; }

const ease = [0.22, 1, 0.36, 1] as const;
const SAVED_EMAIL_KEY = 'above_saved_email';
const inputClass = 'h-[74px] w-full rounded-[18px] border border-[#D8D8D8] bg-white px-5 pr-16 text-[18px] text-[#171717] outline-none transition-all placeholder:text-[#8A8A8A] focus:border-[#171717] focus:ring-4 focus:ring-black/5';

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
    <form onSubmit={sendMagicLink} className="px-7 pb-8 pt-8 sm:px-12 sm:pb-12 sm:pt-10">
      <h2 className="text-[34px] font-medium tracking-[-.04em] text-[#111111] sm:text-[38px]">Sign in</h2>
      <p className="mt-3 text-[17px] leading-7 text-[#707070]">Enter your email and we&apos;ll send you a secure sign-in link</p>
      <label className="relative mt-8 block">
        <span className="sr-only">Email</span>
        <input required type="email" autoComplete="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} className={inputClass} />
        <button type="submit" aria-label="Continue with email" disabled={loading} className="absolute right-4 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-[#111111] transition-colors hover:bg-black/5 disabled:cursor-wait disabled:opacity-50">
          <ArrowRight className="h-7 w-7" strokeWidth={1.8} />
        </button>
      </label>
      <label className="mt-5 flex cursor-pointer items-center gap-3 text-[17px] text-[#171717]">
        <input type="checkbox" checked={saveEmail} onChange={e => setSaveEmail(e.target.checked)} className="h-6 w-6 cursor-pointer accent-black" />
        <span>Save email for Faster Checkout</span>
      </label>
      {error && <Feedback tone="error">{error}</Feedback>}
      {message && <Feedback tone="success">{message}</Feedback>}
      <p className="mt-12 text-center text-[15px] leading-6 text-[#707070]">By continuing, you agree to our <button type="button" className="underline underline-offset-2 hover:text-[#111111]">Terms of service</button></p>
    </form>
  </AccessModal>;
}

function Feedback({ tone, children }: { tone: 'error' | 'success'; children: React.ReactNode }) { return <p role={tone === 'error' ? 'alert' : 'status'} className={`mt-5 rounded-md border p-3 text-xs leading-5 ${tone === 'error' ? 'border-[#E5BDB0] bg-[#FFF5F1] text-[#9A4D3A]' : 'border-[#CFDCC8] bg-[#F0F5ED] text-[#4D633E]'}`}>{children}</p>; }

function AccessModal({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  return <AnimatePresence><motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-black/55 p-3 backdrop-blur-sm sm:p-5"><motion.div initial={{ opacity: 0, y: 24, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16, scale: .98 }} transition={{ duration: .45, ease }} className="relative my-auto w-full max-w-[570px] overflow-hidden rounded-[24px] bg-[#FAFAFA] shadow-[0_28px_90px_rgba(0,0,0,.3)]"><button onClick={onClose} className="absolute right-4 top-4 z-10 rounded-full p-2 text-[#707070] transition-colors hover:bg-black/5 hover:text-[#111111]" title="Close login" aria-label="Close login"><X className="h-5 w-5" /></button>{children}</motion.div></motion.div></AnimatePresence>;
}
