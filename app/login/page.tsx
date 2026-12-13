"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = await authClient.signIn.email({ email: email.trim(), password, callbackURL: "/dashboard" });
      if (result.error) {
        setError(result.error.message || "Email ya password check karein.");
        return;
      }
      router.replace("/dashboard");
      router.refresh();
    } catch {
      setError("Login abhi complete nahi ho paya. Thodi der baad dobara try karein.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="loginPage">
      <div className="loginCard">
        <div className="loginBrand">▣ Coaching<span>Desk</span></div>
        <p className="loginEyebrow">INSTITUTE WORKSPACE</p>
        <h1>Welcome back</h1>
        <p className="loginSub">Apne coaching institute account mein sign in karein.</p>
        <form onSubmit={submit} className="loginForm">
          <label className="fieldLabel">Email address
            <input className="formInput" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" />
          </label>
          <label className="fieldLabel">Password
            <input className="formInput" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter your password" />
          </label>
          {error ? <p className="errorText" role="alert">{error}</p> : null}
          <button className="btn loginSubmit" type="submit" disabled={busy}>{busy ? "Signing in..." : "Sign in"}</button>
        </form>
        <p className="loginFoot">Access is limited to institute team accounts.</p>
      </div>
    </section>
  );
}
