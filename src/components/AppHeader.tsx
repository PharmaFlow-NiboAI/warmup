import Link from "next/link";
import LogoutButton from "./LogoutButton";
import ThemeToggle from "./ThemeToggle";

export default function AppHeader({ email }: { email: string }) {
  return (
    <aside className="app-header" aria-label="Application sidebar">
      <Link href="/lists" className="brand">
        <span className="brand-mark" aria-hidden="true">✓</span>
        <span>To-do</span>
      </Link>
      <nav className="sidebar-nav" aria-label="Primary navigation">
        <Link href="/lists" className="sidebar-link" aria-current="page">
          <span aria-hidden="true">☷</span>
          <span>My lists</span>
        </Link>
      </nav>
      <ThemeToggle />
      <div className="sidebar-account">
        <span className="sidebar-label">Signed in as</span>
        <span className="user-email">{email}</span>
        <LogoutButton />
      </div>
    </aside>
  );
}
