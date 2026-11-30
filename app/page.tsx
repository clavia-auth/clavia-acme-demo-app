import Link from "next/link";
import { clavia } from "@/lib/clavia";

// Reads the session cookie, so never prerendered.
export const dynamic = "force-dynamic";

export default async function Home() {
  const session = await clavia.session();

  return (
    <main>
      <h1>Acme Expenses</h1>
      <p>A demo of Clavia: one sign-in, roles, and decisions made by OpenFGA.</p>
      {session ? (
        <p>
          <Link href="/reports">Expense reports</Link> · <Link href="/me">Your account</Link>
        </p>
      ) : (
        <p>
          {/* A route handler, not a page: a full navigation, so a plain link. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/auth/sign-in?return_to=/me">Sign in</a>
        </p>
      )}
    </main>
  );
}
