import { ArrowRight, KeyRound, LogIn } from "lucide-react";
import Link from "next/link";

import { Code, PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CAST, CAST_PASSWORD, signInHref } from "@/lib/cast";
import { clavia } from "@/lib/clavia";

// Reads the session cookie, so never prerendered.
export const dynamic = "force-dynamic";

export default async function Home() {
  const session = await clavia.session();

  if (session) {
    return (
      <>
        <PageHeader
          title="Try it"
          description="File a report and submit it, then sign out and come back as Bob, who decides what the field team files. Everything you are refused on the way, Clavia and OpenFGA decided."
        />
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link href="/reports">
              Expense reports
              <ArrowRight aria-hidden />
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/me">Your account</Link>
          </Button>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Sign in as somebody"
        description="Each of them holds a different role, so each is told something different about the same expense reports. Pick one: Clavia opens with their address filled in."
        action={
          <Button asChild size="lg">
            {/* A route handler, not a page: a full navigation, so a plain link. */}
            <a href={signInHref()}>
              <LogIn aria-hidden />
              Sign in
            </a>
          </Button>
        }
      />

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {CAST.map((person) => (
          <li key={person.email}>
            {/* The whole card signs in as them: the SDK's route, with their address as a login_hint. A route
                handler, not a page, so a full navigation and a plain link. */}
            <a
              href={signInHref(person.email)}
              aria-label={`Sign in as ${person.name} (${person.role})`}
              className="group block h-full rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <Card className="h-full transition-colors group-hover:bg-accent/40 group-hover:ring-primary/40">
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle>{person.name}</CardTitle>
                    <Badge variant="secondary" className="capitalize">
                      {person.role}
                    </Badge>
                  </div>
                  <CardDescription className="font-mono text-xs">{person.email}</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col justify-between gap-4 text-sm">
                  <p>{person.can}</p>
                  <span className="flex items-center gap-1.5 font-medium text-primary">
                    Sign in as {person.name.split(" ")[0]}
                    <ArrowRight
                      className="size-4 transition-transform group-hover:translate-x-0.5"
                      aria-hidden
                    />
                  </span>
                </CardContent>
              </Card>
            </a>
          </li>
        ))}
      </ul>

      <p className="mt-6 text-sm">
        <Link
          href="/model"
          className="inline-flex items-center gap-1.5 font-medium text-primary underline-offset-4 hover:underline"
        >
          See what the model answers for each of them
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </p>

      <Card className="mt-6 bg-muted/40">
        <CardContent className="flex gap-3 text-sm">
          <KeyRound className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <p>
            Every password is <Code>{CAST_PASSWORD}</Code>. Signing out here signs you out of Clavia
            too, so the next sign-in can be somebody else.
          </p>
        </CardContent>
      </Card>
    </>
  );
}
