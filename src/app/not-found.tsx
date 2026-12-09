import Link from "next/link";

export default function NotFound() {
  return (
    <main className="page narrow">
      <h1>Not found</h1>
      <p className="muted">That page doesn&apos;t exist, or it isn&apos;t yours.</p>
      <p>
        <Link href="/lists">Back to your lists</Link>
      </p>
    </main>
  );
}
