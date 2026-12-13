"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function LogoutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function logout() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/logout", { method: "POST" });
      if (!res.ok) throw new Error(`Logout failed: ${res.status}`);
      router.replace("/login");
      router.refresh();
    } catch {
      // Only leave the page once the server has actually ended the session.
      setError("Couldn't log out. Please try again.");
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="button ghost" onClick={logout} disabled={busy}>
        {busy ? "Logging out…" : error ? "Retry log out" : "Log out"}
      </button>
      {/* Read out by screen readers; the button label shows the failure on screen. */}
      <p className="visually-hidden" role="alert">
        {error}
      </p>
    </>
  );
}
