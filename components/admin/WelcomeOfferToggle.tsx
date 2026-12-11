'use client';

import { useEffect, useState } from 'react';

export function WelcomeOfferToggle() {
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => { fetch('/api/admin/welcome-offer', { cache: 'no-store' }).then(r => r.json()).then(data => setEnabled(Boolean(data.enabled))).catch(() => setMessage('Unable to load setting.')).finally(() => setLoading(false)); }, []);
  const toggle = async () => {
    setSaving(true); setMessage('');
    try {
      const response = await fetch('/api/admin/welcome-offer', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ enabled: !enabled }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? 'Unable to save setting.');
      setEnabled(Boolean(data.enabled)); setMessage(Boolean(data.enabled) ? 'Welcome offer activated.' : 'Welcome offer deactivated.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Unable to save setting.'); }
    finally { setSaving(false); }
  };
  return <section className="mb-6 rounded-xl border border-[#deded8] bg-white p-5 sm:p-6"><div className="flex items-center justify-between gap-4"><div><h2 className="font-semibold">New customer 5% offer</h2><p className="mt-1 text-sm text-[#85898a]">Allow or stop the WELCOME5 first-order discount anytime.</p></div><button type="button" disabled={loading || saving} onClick={toggle} className={`rounded-full px-4 py-2 text-xs font-bold ${enabled ? 'bg-[#e7eadb] text-[#58603c]' : 'bg-[#f5e2dc] text-[#a5523b]'}`}>{loading ? 'Loading...' : saving ? 'Saving...' : enabled ? 'Active' : 'Inactive'}</button></div>{message && <p className="mt-3 text-xs text-[#626741]">{message}</p>}</section>;
}
