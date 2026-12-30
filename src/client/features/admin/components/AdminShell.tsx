import type { ReactNode } from 'react';

export function AdminShell({ children, logout }: { children: ReactNode; logout?: () => void }) {
  return <div className="page-glow min-h-screen"><header className="flex items-center justify-between bg-[#073b3a] px-5 py-4 text-white md:px-10"><div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-2xl border border-teal-300/60 text-xl text-teal-300">⌂</div><div><div className="text-xl font-black tracking-[-.04em]">roomnexa</div><div className="text-[10px] font-bold uppercase tracking-[.22em] text-teal-300">Admin operations</div></div></div>{logout && <button onClick={logout} className="rounded-xl border border-white/20 px-4 py-2 text-sm font-bold text-teal-100 hover:bg-white/10">Log out</button>}</header><main className="mx-auto max-w-7xl px-5 py-8 md:px-10 md:py-12">{children}</main></div>;
}
