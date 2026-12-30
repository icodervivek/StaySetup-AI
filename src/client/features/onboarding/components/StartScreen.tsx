'use client';

import { useState, type FormEvent } from 'react';
import { Header } from '../../../components/brand/Header';
import { api } from '../../../lib/api-client';
import type { OwnerProject } from '../types';

type StartForm = { firstName: string; lastName: string; email: string; phone: string; propertyName: string; city: string; totalRooms: string };

const fields: Array<[keyof StartForm, string]> = [
  ['firstName', 'First name'], ['lastName', 'Last name'], ['email', 'Official email'], ['phone', 'Contact number'],
  ['propertyName', 'Property name'], ['city', 'City and country'], ['totalRooms', 'Approximate rooms']
];

export function StartScreen({ onCreated }: { onCreated: (project: OwnerProject) => void }) {
  const [form, setForm] = useState<StartForm>({ firstName: '', lastName: '', email: '', phone: '', propertyName: '', city: '', totalRooms: '' });
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(''); setLoading(true);
    try {
      const project = await api<OwnerProject>('/api/projects', { method: 'POST', body: JSON.stringify({ ...form, totalRooms: Number(form.totalRooms), consent }) });
      localStorage.setItem('roomnexa.projectId', project.id);
      if (project.accessToken) localStorage.setItem('roomnexa.ownerToken', project.accessToken);
      onCreated(project);
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to create project'); }
    finally { setLoading(false); }
  };

  return <div className="page-glow min-h-screen"><Header /><main className="mx-auto grid max-w-7xl gap-10 px-5 py-12 lg:grid-cols-[.9fr_1.1fr] lg:px-10 lg:py-20"><section className="flex flex-col justify-center"><span className="mb-6 w-fit rounded-full bg-teal-100 px-4 py-2 text-xs font-black uppercase tracking-[.18em] text-teal-800">Roomnexa onboarding workspace</span><h1 className="max-w-xl text-5xl font-black leading-[.98] tracking-[-.07em] text-[#0b3030] md:text-7xl">Turn hotel details into a <span className="text-teal-500">ready setup.</span></h1><p className="mt-7 max-w-xl text-lg leading-8 text-slate-600">Tell the assistant what you know in your own words. It remembers the conversation, extracts structured facts, asks only the next useful question, and prepares a reviewable onboarding draft.</p><div className="mt-10 grid max-w-xl grid-cols-3 gap-3"><div className="rounded-2xl border border-teal-100 bg-white/70 p-4"><b className="text-2xl">01</b><p className="mt-2 text-xs text-slate-500">Share details naturally</p></div><div className="rounded-2xl border border-teal-100 bg-white/70 p-4"><b className="text-2xl">02</b><p className="mt-2 text-xs text-slate-500">Review the live draft</p></div><div className="rounded-2xl border border-teal-100 bg-white/70 p-4"><b className="text-2xl">03</b><p className="mt-2 text-xs text-slate-500">Submit when ready</p></div></div></section><form onSubmit={submit} className="glass rounded-[2rem] p-6 md:p-9"><div className="mb-8 flex items-start justify-between"><div><p className="text-sm font-bold text-teal-600">New workspace</p><h2 className="mt-2 text-3xl font-black tracking-[-.04em]">Start your hotel setup</h2></div><div className="rounded-2xl bg-[#073b3a] px-3 py-2 text-xs font-bold text-teal-200">AI guided</div></div>{error && <div className="mb-5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700">{error}</div>}<div className="grid gap-5 md:grid-cols-2">{fields.map(([name, label]) => <label key={name} className={name === 'propertyName' ? 'md:col-span-2' : ''}><span className="mb-2 block text-sm font-bold text-slate-600">{label}{['email', 'phone'].includes(name) && <span className="ml-1 text-teal-600">*</span>}</span><input required={['firstName', 'email', 'phone', 'propertyName'].includes(name)} type={name === 'email' ? 'email' : name === 'phone' ? 'tel' : name === 'totalRooms' ? 'number' : 'text'} min={name === 'totalRooms' ? 1 : undefined} value={form[name]} onChange={event => setForm({ ...form, [name]: event.target.value })} placeholder={name === 'city' ? 'Ranchi, India' : name === 'phone' ? '+91 98765 43210' : name === 'totalRooms' ? '50' : ''} className="focus-ring w-full rounded-2xl border border-slate-200 bg-white/80 px-4 py-3.5 text-base outline-none transition focus:border-teal-400" /></label>)}</div><label className="mt-6 flex cursor-pointer items-start gap-3 rounded-2xl bg-teal-50 p-4 text-sm text-slate-700"><input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} className="mt-1 h-4 w-4 accent-teal-500" /><span>I consent to Roomnexa onboarding follow-up and storage of this setup draft.</span></label><button disabled={loading || !consent} className="mt-6 w-full rounded-2xl bg-teal-500 px-5 py-4 font-black text-[#073b3a] shadow-lg shadow-teal-500/20 transition hover:bg-teal-400 disabled:cursor-not-allowed disabled:opacity-45">{loading ? 'Creating workspace…' : 'Continue with AI assistant →'}</button></form></main></div>;
}
