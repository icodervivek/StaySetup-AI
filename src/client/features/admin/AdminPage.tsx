'use client';

import { useEffect, useState } from 'react';
import { api } from '../../lib/api-client';
import { AdminDashboard } from './components/AdminDashboard';
import { AdminLogin } from './components/AdminLogin';
import { AdminShell } from './components/AdminShell';

export function AdminPage() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  useEffect(() => { api('/api/admin/me').then(() => setAuthenticated(true)).catch(() => setAuthenticated(false)); }, []);
  const logout = async () => { await api('/api/admin/logout', { method: 'POST' }); setAuthenticated(false); };
  if (authenticated === null) return <AdminShell><div className="py-20 text-center font-bold text-teal-700">Loading admin panel…</div></AdminShell>;
  if (!authenticated) return <AdminLogin onLogin={() => setAuthenticated(true)} />;
  return <AdminShell logout={logout}><AdminDashboard logout={logout} /></AdminShell>;
}
