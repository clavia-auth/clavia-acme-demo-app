import { LogOut, Monitor, Moon, ReceiptText, Sun, UserRound } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { clavia } from "@/lib/clavia";
import { THEMES, THEME_LABELS, type Theme } from "@/lib/theme";

const THEME_ICONS = { system: Monitor, light: Sun, dark: Moon } as const;

/**
 * The masthead: where the work is, who is signed in, the theme, and the way out. What the access token carries
 * belongs to the account page, which the person's own name links to.
 */
export default async function Masthead({ theme }: { theme: Theme }) {
  const session = await clavia.session();
  const who = session ? (session.person.name ?? session.person.email ?? session.person.sub) : null;

  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center gap-4 px-4 sm:px-6">
        <nav className="flex items-center gap-1" aria-label="Sections">
          {/* Signed in, the wordmark goes where the work is; signed out, to the front door. */}
          <Link
            href={session ? "/reports" : "/"}
            className="mr-2 flex items-center gap-2 font-semibold tracking-tight"
          >
            <span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <ReceiptText className="size-4" aria-hidden />
            </span>
            <span className="hidden sm:inline">Acme Expenses</span>
          </Link>
          {session ? (
            <Button asChild variant="ghost" size="sm">
              <Link href="/reports">Reports</Link>
            </Button>
          ) : null}
          {/* Public: what the model answers can be seen before anybody signs in. */}
          <Button asChild variant="ghost" size="sm">
            <Link href="/model">Model</Link>
          </Button>
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {/* A plain form, as everything here: the choice works with no JavaScript. */}
          <form
            method="post"
            action="/theme"
            role="group"
            aria-label="Theme"
            className="flex items-center rounded-lg border p-0.5"
          >
            {THEMES.map((choice) => {
              const Icon = THEME_ICONS[choice];
              return (
                <Button
                  key={choice}
                  type="submit"
                  name="theme"
                  value={choice}
                  variant="ghost"
                  size="icon-xs"
                  aria-pressed={choice === theme}
                  title={THEME_LABELS[choice]}
                  className="text-muted-foreground aria-pressed:bg-muted aria-pressed:text-foreground"
                >
                  <Icon aria-hidden />
                  <span className="sr-only">{THEME_LABELS[choice]}</span>
                </Button>
              );
            })}
          </form>

          {who === null ? null : (
            <Button asChild variant="ghost" size="sm">
              <Link href="/me">
                <UserRound aria-hidden />
                <span className="hidden max-w-40 truncate sm:inline">{who}</span>
                <span className="sr-only sm:hidden">Your account</span>
              </Link>
            </Button>
          )}
          {session ? (
            <form method="post" action="/auth/sign-out">
              <Button type="submit" variant="outline" size="sm">
                <LogOut aria-hidden />
                <span className="hidden sm:inline">Sign out</span>
                <span className="sr-only sm:hidden">Sign out</span>
              </Button>
            </form>
          ) : null}
        </div>
      </div>
    </header>
  );
}
