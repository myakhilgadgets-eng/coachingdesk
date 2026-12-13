'use client';
import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { authClient } from '@/lib/auth-client';

export default function SignupPage() {
  const router = useRouter();
  const [name,setName] = useState('');
  const [institute,setInstitute] = useState('');
  const [email,setEmail] = useState('');
  const [password,setPassword] = useState('');
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      const result = await authClient.signUp.email({ name: name.trim(), email: email.trim(), password, callbackURL: '/dashboard' });
      if (result.error) { setError(result.error.message || 'Account create nahi ho paya.'); return; }
      if (institute.trim()) {
        const setup = await fetch('/api/onboarding', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ institute_name: institute.trim() }) });
        if (!setup.ok) { const data = await setup.json(); setError(data.error || 'Institute setup pending hai. Login karke setup complete karein.'); return; }
      }
      router.replace('/dashboard'); router.refresh();
    } catch { setError('Signup abhi complete nahi hua. Dobara try karein.'); }
    finally { setBusy(false); }
  }

  return <section className="loginPage"><div className="loginCard">
    <div className="loginBrand">▣ Coaching<span>Desk</span></div><p className="loginEyebrow">START YOUR WORKSPACE</p>
    <h1>Create your account</h1><p className="loginSub">Apne coaching institute ka workspace shuru karein.</p>
    <form className="loginForm" onSubmit={submit}>
      <label className="fieldLabel">Your name<input className="formInput" required autoComplete="name" value={name} onChange={e=>setName(e.target.value)} /></label>
      <label className="fieldLabel">Institute name<input className="formInput" required value={institute} onChange={e=>setInstitute(e.target.value)} placeholder="Your coaching institute" /></label>
      <label className="fieldLabel">Email address<input className="formInput" type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} /></label>
      <label className="fieldLabel">Password<input className="formInput" type="password" required minLength={8} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters" /></label>
      {error && <p className="errorText" role="alert">{error}</p>}
      <button className="btn loginSubmit" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
    </form>
    <p className="loginFoot">Already registered? <Link href="/login">Sign in</Link></p>
  </div></section>;
}
