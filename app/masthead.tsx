import Link from "next/link";

import { apiUrl, parseMe } from "@/lib/api";
import { clavia } from "@/lib/clavia";
import { THEMES, THEME_LABELS, type Theme } from "@/lib/theme";

/**
 * The masthead, and under it the pass rail: who the API sees, the scopes the access token carries, and how
 * strongly this person signed in. The demo's subject is authorization, so that belongs where a letterhead goes
 * rather than in a debug drawer. A visitor with no session sees the wordmark and the theme switch alone.
 */
export default async function Masthead({ theme }: { theme: Theme }) {
  const session = await clavia.session();
  const answer = session ? await clavia.fetch(apiUrl("/v1/me")) : null;
  const me = answer?.ok ? parseMe(await answer.json()) : null;

  return (
    <>
      <header className="masthead">
        <div className="masthead-inner">
          {/* Signed in, the wordmark goes where the work is; signed out, to the front door. */}
          {session ? (
            <Link className="wordmark" href="/reports">
              Acme Expenses
            </Link>
          ) : (
            // eslint-disable-next-line @next/next/no-html-link-for-pages
            <a className="wordmark" href="/">
              Acme Expenses
            </a>
          )}
          <div className="masthead-tools">
            {/* A plain form, as everything here: the choice works with no JavaScript. */}
            <form
              className="theme-switch"
              method="post"
              action="/theme"
              role="group"
              aria-label="Theme"
            >
              {THEMES.map((choice) => (
                <button
                  key={choice}
                  className="theme-choice"
                  type="submit"
                  name="theme"
                  value={choice}
                  aria-pressed={choice === theme}
                >
                  {THEME_LABELS[choice]}
                </button>
              ))}
            </form>
            {session ? (
              <form method="post" action="/auth/sign-out">
                <button className="button button-quiet" type="submit">
                  Sign out
                </button>
              </form>
            ) : null}
          </div>
        </div>
      </header>
      {session ? (
        <div className="rail">
          <div className="rail-inner">
            <span className="rail-part">
              <Link href="/me">
                {session.person.name ?? session.person.email ?? session.person.sub}
              </Link>
            </span>
            <span className="rail-part rail-scopes">
              {me
                ? me.scopes.length
                  ? me.scopes.join(" ")
                  : "no scopes"
                : `the API refused the token (${answer?.status})`}
            </span>
            <span className="rail-part">{me?.assurance ?? "one factor"}</span>
          </div>
        </div>
      ) : null}
    </>
  );
}
