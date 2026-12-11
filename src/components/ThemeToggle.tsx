"use client";

import { useEffect, useState } from "react";

const THEME_KEY = "todo-theme";

export default function ThemeToggle() {
  const [dark, setDark] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDark(document.documentElement.dataset.theme === "dark");
      setReady(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  function toggleTheme() {
    const nextDark = !dark;
    document.documentElement.dataset.theme = nextDark ? "dark" : "light";
    try {
      window.localStorage.setItem(THEME_KEY, nextDark ? "dark" : "light");
    } catch {
      // The theme still applies for this session when storage is unavailable.
    }
    setDark(nextDark);
  }

  const label = ready && dark ? "Switch to light mode" : "Switch to dark mode";
  return <button type="button" className="theme-toggle" onClick={toggleTheme} aria-label={label} title={label}><span aria-hidden="true">{ready && dark ? "☼" : "☾"}</span></button>;
}
