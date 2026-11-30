import Link from "next/link";

import { clavia } from "@/lib/clavia";
import { THEMES, THEME_LABELS, type Theme } from "@/lib/theme";

/**
 * The masthead: where the work is, who is signed in, and the way out.
 *
 * What the access token carries belongs to the account page, not to the chrome of every page: a bar of
 * scopes is a debug drawer by another name, and the pages that act on them say what they are acting on.
 * The person's own name is the link to it, as it is in any tool.
 */
export default async function Masthead({ theme }: { theme: Theme }) {
  const session = await clavia.session();
  const who = session ? (session.person.name ?? session.person.email ?? session.person.sub) : null;

  return (
    <header className="masthead">
      <div className="masthead-inner">
        <nav className="masthead-nav" aria-label="Sections">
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
          {session ? <Link href="/reports">Reports</Link> : null}
        </nav>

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
          {who === null ? null : (
            <Link className="masthead-who" href="/me">
              {who}
            </Link>
          )}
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
  );
}
