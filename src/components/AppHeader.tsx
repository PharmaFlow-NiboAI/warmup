import Link from "next/link";
import LogoutButton from "./LogoutButton";

export default function AppHeader({ email }: { email: string }) {
  return (
    <header className="app-header">
      <Link href="/lists" className="brand">
        To-do
      </Link>
      <div className="header-right">
        <span className="muted user-email">{email}</span>
        <LogoutButton />
      </div>
    </header>
  );
}
