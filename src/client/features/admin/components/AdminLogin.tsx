'use client';

import { useState, type FormEvent } from 'react';
import { api } from '../../../lib/api-client';
import { AdminShell } from './AdminShell';

export function AdminLogin({ onLogin }: { onLogin: () => void }) {
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [error, setError] = useState('');
  const submit = async (event: FormEvent) => { event.preventDefault(); try { await api('/api/admin/login', { method: 'POST', body: JSON.stringify({ email, password }) }); onLogin(); } catch (err) { setError(err instanceof Error ? err.message : 'Invalid credentials'); } };
  return <AdminShell><div className="mx-auto grid max-w-5xl gap-10 py-10 lg:grid-cols-[1fr_420px] lg:items-center"><div><span className="rounded-full bg-teal-100 px-4 py-2 text-xs font-black uppercase tracking-[.18em] text-teal-800">Protected operations</span><h1 className="mt-7 text-5xl font-black tracking-[-.07em] md:text-7xl">Every property, one clear view.</h1><p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">Review onboarding facts, conversation memory, validation, documents, and audit history without exposing internal tools to hotel owners.</p></div><form onSubmit={submit} className="glass rounded-[2rem] p-7"><h2 className="text-2xl font-black">Admin sign in</h2>{error && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}<label className="mt-6 block text-sm font-bold text-slate-600">Email<input required type="email" value={email} onChange={event => setEmail(event.target.value)} className="focus-ring mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none" /></label><label className="mt-4 block text-sm font-bold text-slate-600">Password<input required type="password" value={password} onChange={event => setPassword(event.target.value)} className="focus-ring mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none" /></label><button className="mt-6 w-full rounded-2xl bg-teal-500 px-4 py-4 font-black text-[#073b3a]">Open admin panel →</button></form></div></AdminShell>;
}
