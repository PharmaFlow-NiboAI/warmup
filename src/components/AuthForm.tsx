"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import ThemeToggle from "./ThemeToggle";

type Mode = "login" | "signup";
type Errors = { form?: string; email?: string; password?: string };

const copy = {
  login: { title: "Log in", button: "Log in", busy: "Logging in…", switchText: "New here?", switchLink: "Create an account", switchHref: "/signup" },
  signup: { title: "Create your account", button: "Sign up", busy: "Creating account…", switchText: "Already have an account?", switchLink: "Log in", switchHref: "/login" },
};

export default function AuthForm({ mode, next }: { mode: Mode; next: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const t = copy[mode];

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    // Quick checks in the browser; the server checks everything again.
    const local: Errors = {};
    if (!email.trim()) local.email = "Enter your email";
    if (!password) local.password = mode === "signup" ? "Enter a password" : "Enter your password";
    if (local.email || local.password) return setErrors(local);

    setBusy(true);
    setErrors({});
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (res.ok) {
        router.replace(next);
        router.refresh();
        return;
      }
      const data = await res.json().catch(() => null);
      const fields = data?.error?.fields ?? {};
      setErrors({
        email: fields.email,
        password: fields.password,
        form: fields.email || fields.password ? undefined : (data?.error?.message ?? "Something went wrong. Please try again."),
      });
    } catch {
      setErrors({ form: "Couldn't reach the server. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="page narrow auth-page">
      <ThemeToggle />
      <h1 className="auth-title">{t.title}</h1>
      <form onSubmit={onSubmit} noValidate className="card stack auth-form">
        {errors.form && (
          <p className="error" role="alert">
            {errors.form}
          </p>
        )}
        <div className="field">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? "email-error" : undefined}
          />
          {errors.email && (
            <p id="email-error" className="field-error" role="alert">
              {errors.email}
            </p>
          )}
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={!!errors.password}
            aria-describedby={errors.password ? "password-error" : mode === "signup" ? "password-hint" : undefined}
          />
          {mode === "signup" && !errors.password && (
            <p id="password-hint" className="hint">
              At least 8 characters
            </p>
          )}
          {errors.password && (
            <p id="password-error" className="field-error" role="alert">
              {errors.password}
            </p>
          )}
        </div>
        <button type="submit" className="button primary" disabled={busy}>
          {busy ? t.busy : t.button}
        </button>
      </form>
      <p className="muted center">
        {t.switchText} <Link href={t.switchHref}>{t.switchLink}</Link>
      </p>
    </main>
  );
}
