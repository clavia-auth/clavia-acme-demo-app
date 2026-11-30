import Link from "next/link";
import { apiUrl, parseMe } from "@/lib/api";
import { clavia } from "@/lib/clavia";

export const dynamic = "force-dynamic";

export default async function MePage() {
  const { person } = await clavia.requireSession({ returnTo: "/me" });
  // The token is attached on the server and never reaches the browser. A step-up the API asks for is handled.
  const answer = await clavia.fetch(apiUrl("/v1/me"));
  const me = answer.ok ? parseMe(await answer.json()) : null;

  return (
    <main>
      <h1>Your account</h1>
      <p>
        Signed in as <strong>{person.name ?? person.email ?? person.sub}</strong>.
      </p>
      {me ? (
        <>
          <h2>What the API sees</h2>
          <dl>
            <dt>Subject</dt>
            <dd>{me.subject}</dd>
            <dt>Scopes</dt>
            <dd>{me.scopes.length ? me.scopes.join(", ") : "none"}</dd>
            <dt>Assurance</dt>
            <dd>{me.assurance ?? "one factor"}</dd>
          </dl>
        </>
      ) : (
        <p role="alert">The API refused the request ({answer.status}).</p>
      )}
      <p>
        <Link href="/reports">Expense reports</Link>
      </p>
      <form method="post" action="/auth/sign-out">
        <button type="submit">Sign out</button>
      </form>
    </main>
  );
}
