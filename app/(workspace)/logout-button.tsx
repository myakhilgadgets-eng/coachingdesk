'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { authClient } from '@/lib/auth-client';

export default function LogoutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function logout() {
    setBusy(true);
    try {
      await authClient.signOut();
      router.replace('/login');
      router.refresh();
    } finally { setBusy(false); }
  }
  return <button type="button" className="textButton" onClick={logout} disabled={busy}>{busy ? 'Signing out…' : 'Sign out'}</button>;
}
