export function Logo() {
  return <div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-2xl border border-teal-300/60 bg-teal-300/10 text-xl text-teal-300">⌂</div><div><div className="text-xl font-black tracking-[-.04em] text-white">roomnexa</div><div className="text-[10px] font-bold uppercase tracking-[.22em] text-teal-300">StaySetup AI</div></div></div>;
}

export function Header() {
  return <header className="flex items-center justify-between border-b border-white/10 bg-[#073b3a] px-5 py-4 text-white md:px-10"><Logo /><div className="hidden items-center gap-2 text-sm text-teal-100/80 md:flex"><span className="h-2 w-2 rounded-full bg-teal-300" /> Secure onboarding workspace</div></header>;
}
