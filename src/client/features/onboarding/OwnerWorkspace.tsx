'use client';

import { useEffect, useState } from 'react';
import { api } from '../../lib/api-client';
import { ChatWorkspace } from './components/ChatWorkspace';
import { StartScreen } from './components/StartScreen';
import type { OwnerProject } from './types';

export function OwnerWorkspace() {
  const [project, setProject] = useState<OwnerProject | null>(null);
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    const id = localStorage.getItem('roomnexa.projectId');
    if (!id) { setBooting(false); return; }
    api<OwnerProject>(`/api/projects/${id}`).then(setProject).catch(() => { localStorage.removeItem('roomnexa.projectId'); localStorage.removeItem('roomnexa.ownerToken'); }).finally(() => setBooting(false));
  }, []);

  if (booting) return <div className="grid min-h-screen place-items-center bg-[#f4fbfa] text-sm font-bold text-teal-700">Loading workspace…</div>;
  if (!project) return <StartScreen onCreated={setProject} />;
  return <ChatWorkspace initialProject={project} onReset={() => { localStorage.removeItem('roomnexa.projectId'); localStorage.removeItem('roomnexa.ownerToken'); setProject(null); }} />;
}
