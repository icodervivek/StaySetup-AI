'use client';

import { useEffect, useRef, useState } from 'react';
import type { Message } from '../../../../shared/domain/types';
import { Header } from '../../../components/brand/Header';
import { api } from '../../../lib/api-client';
import { LiveConfig } from './LiveConfig';
import { Progress } from './Progress';
import type { OwnerProject } from '../types';

export function ChatWorkspace({ initialProject, onReset }: { initialProject: OwnerProject; onReset: () => void }) {
  const [project, setProject] = useState(initialProject);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [recording, setRecording] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const messagesRef = useRef<HTMLDivElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => { messagesRef.current?.scrollTo({ top: messagesRef.current.scrollHeight, behavior: 'smooth' }); }, [project.messages.length, sending]);

  const submitted = ['needs-review', 'approved', 'awaiting-customer-response'].includes(project.status);
  const lockedForReview = ['needs-review', 'approved'].includes(project.status);

  const send = async (event?: React.FormEvent) => {
    event?.preventDefault();
    const value = message.trim();
    if (!value || sending) return;
    setSending(true); setError(''); setMessage('');
    try { setProject(await api<OwnerProject>(`/api/projects/${project.id}/messages`, { method: 'POST', body: JSON.stringify({ message: value }) })); }
    catch (err) { setMessage(value); setError(err instanceof Error ? err.message : 'Unable to send message'); }
    finally { setSending(false); }
  };

  const submit = async () => {
    if (submitted) return;
    try { setProject(await api<OwnerProject>(`/api/projects/${project.id}/submit`, { method: 'POST', body: '{}' })); }
    catch (err) { setError(err instanceof Error ? err.message : 'Unable to submit'); }
  };

  const speak = async (item: Message) => {
    if (speakingId === item.id) { audioRef.current?.pause(); window.speechSynthesis?.cancel(); setSpeakingId(null); return; }
    audioRef.current?.pause(); window.speechSynthesis?.cancel(); setSpeakingId(item.id);
    try {
      const response = await fetch('/api/voice/speak', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: item.text }) });
      if (!response.ok) throw new Error('fallback');
      const url = URL.createObjectURL(await response.blob());
      const audio = new Audio(url); audioRef.current = audio;
      audio.onended = () => { URL.revokeObjectURL(url); setSpeakingId(null); };
      await audio.play();
    } catch {
      const utterance = new SpeechSynthesisUtterance(item.text); utterance.onend = () => setSpeakingId(null); window.speechSynthesis?.speak(utterance);
    }
  };

  const record = async () => {
    if (recording) { recorderRef.current?.stop(); return; }
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { setError('Voice recording is not supported in this browser.'); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream); recorderRef.current = recorder; chunksRef.current = []; setRecording(true);
      recorder.ondataavailable = event => chunksRef.current.push(event.data);
      recorder.onstop = async () => {
        stream.getTracks().forEach(track => track.stop()); setRecording(false);
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const base64 = await new Promise<string>(resolve => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.readAsDataURL(blob); });
        try { const result = await api<{ text?: string; transcript?: string }>(`/api/projects/${project.id}/voice`, { method: 'POST', body: JSON.stringify({ audioBase64: base64, mimeType: blob.type }) }); setMessage(result.text || result.transcript || ''); }
        catch (err) { setError(err instanceof Error ? err.message : 'Voice transcription failed'); }
      };
      recorder.start();
    } catch { setRecording(false); setError('Microphone permission was not granted.'); }
  };

  return <div className="page-glow min-h-screen"><Header /><main className="mx-auto max-w-[1500px] px-4 py-6 md:px-8 md:py-10"><div className="mb-6 flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-bold text-teal-600">Owner workspace</p><h1 className="mt-1 text-3xl font-black tracking-[-.05em] md:text-5xl">{project.configuration.property.name}</h1><p className="mt-2 text-slate-500">{project.contact.email} · {project.configuration.property.city || 'Location pending'}</p></div><div className="rounded-full bg-white px-4 py-2 text-sm font-bold text-slate-600 shadow-sm">{project.status.replaceAll('-', ' ')}</div></div><div className="grid items-start gap-5 xl:grid-cols-[260px_minmax(0,1fr)_300px]"><Progress project={project} /><section className="chat-shell glass flex min-h-0 flex-col overflow-hidden rounded-[1.75rem]"><div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-2xl bg-[#073b3a] text-sm font-black text-teal-300">AI</div><div><h2 className="font-black">Onboarding assistant</h2><p className="text-xs text-slate-500">Structured memory · RAG enabled · human review required</p></div></div><span className="hidden rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-700 sm:inline">{project.validation.progress}% ready</span></div><div ref={messagesRef} className="scrollbar min-h-0 flex-1 space-y-4 overflow-y-auto p-5 md:p-7">{project.messages.length ? project.messages.map(item => <MessageBubble key={item.id} item={item} speakingId={speakingId} onSpeak={speak} />) : <div className="rounded-3xl bg-teal-50 p-5 text-sm leading-7 text-[#173b3b]">Tell me about your rooms, facilities, rates, and operating policies in any order. I’ll keep track of what you’ve already shared.</div>}{sending && <div className="w-fit rounded-3xl rounded-bl-md bg-teal-50 px-5 py-4 text-sm text-slate-500">Thinking through your hotel details…</div>}</div>{lockedForReview ? <ReadOnlyStatus status={project.status} /> : <div className="border-t border-slate-100 p-4 md:p-5"><form onSubmit={send} className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm"><input value={message} onChange={event => setMessage(event.target.value)} disabled={sending} placeholder={project.nextQuestion?.example || 'Tell me anything about your hotel…'} className="focus-ring min-w-0 flex-1 bg-transparent px-3 py-3 outline-none" /><button type="button" onClick={record} className={`rounded-xl px-3 py-3 text-sm font-bold ${recording ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-700'}`}>{recording ? 'Stop' : '🎙'}</button><button disabled={sending || !message.trim()} className="rounded-xl bg-teal-500 px-5 py-3 font-black text-[#073b3a] disabled:opacity-40">Send</button></form>{error && <p className="mt-3 text-sm font-semibold text-red-600">{error}</p>}<div className="mt-4 flex flex-wrap gap-2"><button onClick={submit} disabled={submitted} className="rounded-xl bg-teal-50 px-4 py-2 text-sm font-bold text-teal-800 disabled:cursor-not-allowed disabled:opacity-60">{submitted ? 'Submitted for review' : 'Submit for review'}</button>{!submitted && <button onClick={onReset} className="rounded-xl px-4 py-2 text-sm font-bold text-slate-500 hover:bg-slate-100">Clear workspace</button>}</div></div>}</section><LiveConfig project={project} /></div></main></div>;
}

function ReadOnlyStatus({ status }: { status: OwnerProject['status'] }) {
  return <div className="border-t border-slate-100 bg-teal-50/70 p-5 md:p-6"><div className="flex items-start gap-3"><div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-teal-500 text-sm font-black text-[#073b3a]">✓</div><div><p className="font-black text-[#073b3a]">{status === 'approved' ? 'This setup has been approved.' : 'This setup has been submitted for review.'}</p><p className="mt-1 text-sm leading-6 text-slate-600">The conversation is now read-only while the Roomnexa team reviews the submitted configuration.</p></div></div></div>;
}

function MessageBubble({ item, speakingId, onSpeak }: { item: Message; speakingId: string | null; onSpeak: (item: Message) => void }) {
  return <div className={`flex ${item.role === 'user' ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[88%] rounded-3xl px-5 py-4 text-sm md:max-w-[78%] md:text-base ${item.role === 'user' ? 'rounded-br-md bg-[#073b3a] text-white' : 'rounded-bl-md bg-teal-50 text-[#173b3b]'}`}><div className="message-copy">{item.text}</div>{item.role === 'assistant' && <button onClick={() => onSpeak(item)} className="mt-3 rounded-full bg-white/70 px-3 py-1 text-xs font-bold text-teal-800 transition hover:bg-white">{speakingId === item.id ? '■ Stop audio' : '🔊 Listen'}</button>}</div></div>;
}
