import Link from "next/link";

import { CAST, CAST_PASSWORD } from "@/lib/cast";
import { clavia } from "@/lib/clavia";

// Reads the session cookie, so never prerendered.
export const dynamic = "force-dynamic";

export default async function Home() {
  const session = await clavia.session();

  if (session) {
    return (
      <>
        <h1>Try it</h1>
        <p className="lede">
          File a report and submit it, then sign out and come back as Bob, who decides what the
          field team files. Everything you are refused on the way, Clavia and OpenFGA decided.
        </p>
        <p className="onwards">
          <Link href="/reports">Expense reports</Link> · <Link href="/me">Your account</Link>
        </p>
      </>
    );
  }

  return (
    <>
      <h1>Sign in as somebody</h1>
      <p className="lede">
        Each of them holds a different role, so each is told something different about the same
        expense reports.
      </p>

      <ul className="cast">
        {CAST.map((person) => (
          <li key={person.email}>
            <span className="cast-name">{person.name}</span>
            <span className="cast-role">{person.role}</span>
            <span className="cast-can">{person.can}</span>
          </li>
        ))}
      </ul>

      <p>
        Their addresses are <span className="machine">first-name@acme.test</span>, and the password
        is <span className="machine">{CAST_PASSWORD}</span>. Signing out here signs you out of
        Clavia too, so the next sign-in can be somebody else.
      </p>

      <p>
        {/* A route handler, not a page: a full navigation, so a plain link. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a className="button" href="/auth/sign-in?return_to=/reports">
          Sign in
        </a>
      </p>
    </>
  );
}
