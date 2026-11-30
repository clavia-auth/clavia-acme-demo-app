import Link from "next/link";

import { PERMITS, apiUrl, parseMe } from "@/lib/api";
import { clavia } from "@/lib/clavia";

export const dynamic = "force-dynamic";

export default async function MePage() {
  await clavia.requireSession({ returnTo: "/me" });
  // The token is attached on the server and never reaches the browser. A step-up the API asks for is handled.
  const answer = await clavia.fetch(apiUrl("/v1/me"));
  const me = answer.ok ? parseMe(await answer.json()) : null;

  return (
    <>
      <h1>Your account</h1>
      <p className="lede">
        The rail above is the short version. This is everything the API is told about you, and
        nothing else: it never asks a directory who you are.
      </p>

      {me ? (
        <>
          <dl className="facts">
            <dt>Subject</dt>
            <dd className="machine">{me.subject}</dd>
            <dt>Kind</dt>
            <dd>{me.kind === "person" ? "a person" : "an application"}</dd>
            <dt>Assurance</dt>
            <dd>{me.assurance ?? "one factor"}</dd>
          </dl>

          <h2>What the token lets you do</h2>
          <ul className="cast cast-pairs">
            {me.scopes.map((scope) => (
              <li key={scope}>
                <span className="cast-name machine">{scope}</span>
                <span className="cast-can">
                  {PERMITS[scope] ?? "Something this version has not met."}
                </span>
              </li>
            ))}
            {me.scopes.length === 0 ? (
              <li>
                <span className="cast-can">Nothing: the token carries no scope for this API.</span>
              </li>
            ) : null}
          </ul>
        </>
      ) : (
        <p className="notice" role="alert">
          The API refused the request ({answer.status}).
        </p>
      )}

      <p className="onwards">
        <Link href="/reports">Expense reports</Link>
      </p>
    </>
  );
}
