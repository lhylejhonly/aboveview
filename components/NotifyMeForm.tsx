'use client';

import { FormEvent, useState } from 'react';

export function NotifyMeForm({ productId }: { productId: string }) {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true); setMessage('');
    try {
      const response = await fetch('/api/product-availability', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ productId, email }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Unable to subscribe.');
      setMessage('You’ll receive an email when this is available.');
      setEmail('');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Unable to subscribe.'); }
    finally { setSaving(false); }
  }

  return <form onSubmit={submit} className="mt-4 border-t border-[#D6CFC7] pt-4"><p className="text-xs font-semibold uppercase tracking-wider text-[#2D2926]">Get notified when available</p><div className="mt-2 flex gap-2"><input required type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="Your email address" className="min-w-0 flex-1 border border-[#D6CFC7] bg-white px-3 py-2 text-xs outline-none focus:border-[#2D2926]" /><button disabled={saving} className="shrink-0 bg-[#2D2926] px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-white disabled:opacity-60">{saving ? 'Saving...' : 'Notify me'}</button></div>{message && <p className="mt-2 text-[11px] text-[#5A7050]">{message}</p>}</form>;
}
