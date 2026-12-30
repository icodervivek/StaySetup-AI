import type { OwnerProject } from '../types';

export function Progress({ project }: { project: OwnerProject }) {
  const c = project.configuration;
  const submitted = ['needs-review', 'approved', 'awaiting-customer-response'].includes(project.status);
  const steps = [
    { label: 'Property details', done: Boolean(c.property.name && c.property.city) },
    { label: 'Rooms and categories', done: c.roomTypes.length > 0 && c.roomTypes.reduce((sum, item) => sum + item.quantity, 0) === c.property.totalRooms },
    { label: 'Policies and timings', done: Boolean(c.policies.checkIn && c.policies.checkOut) },
    { label: 'Facilities and modules', done: c.facilities.confirmed || c.facilities.restaurant !== null || c.facilities.banquet !== null || c.facilities.inventory !== null || c.facilities.otherFacilities.length > 0 },
    { label: submitted ? 'Submitted for review' : 'Review and handoff', done: submitted }
  ];
  return <aside className="glass rounded-[1.75rem] p-5"><p className="text-xs font-black uppercase tracking-[.18em] text-teal-600">Setup progress</p><div className="mt-5 space-y-1">{steps.map(step => <div key={step.label} className="flex items-center gap-3 border-b border-slate-100 py-3 text-sm font-bold"><span className={`grid h-6 w-6 place-items-center rounded-full ${step.done ? 'bg-teal-500 text-[#073b3a]' : 'border border-slate-300 text-slate-400'}`}>{step.done ? '✓' : ''}</span><span className={step.done ? 'text-teal-700' : 'text-slate-500'}>{step.label}</span></div>)}</div><div className="mt-5 rounded-2xl bg-amber-50 p-4 text-sm leading-6 text-amber-900"><b>Next up</b><p className="mt-1">{project.nextQuestion?.label || 'Review the completed draft.'}</p></div></aside>;
}
