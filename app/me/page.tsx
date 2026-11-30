import { Code, PageHeader } from "@/components/page-header";
import { Refusal } from "@/components/outcome";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
      <PageHeader
        title="Your account"
        description="Everything the API is told about you, and nothing else: it never asks a directory who you are."
      />

      {me ? (
        <div className="grid gap-6 lg:grid-cols-[2fr_3fr]">
          <Card>
            <CardHeader>
              <CardTitle>Who the API sees</CardTitle>
              <CardDescription>From the access token, as Clavia issued it.</CardDescription>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-4 text-sm">
                <div className="grid gap-1">
                  <dt className="text-muted-foreground">Subject</dt>
                  <dd className="font-mono text-xs break-all">{me.subject}</dd>
                </div>
                <div className="grid gap-1">
                  <dt className="text-muted-foreground">Kind</dt>
                  <dd>{me.kind === "person" ? "A person" : "An application"}</dd>
                </div>
                <div className="grid gap-1">
                  <dt className="text-muted-foreground">Assurance</dt>
                  <dd>{me.assurance ?? "One factor"}</dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>What the token lets you do</CardTitle>
              <CardDescription>Its scopes for this API, and what each permits.</CardDescription>
            </CardHeader>
            <CardContent>
              {me.scopes.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Nothing: the token carries no scope for this API.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Scope</TableHead>
                      <TableHead>Permits</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {me.scopes.map((scope) => (
                      <TableRow key={scope}>
                        <TableCell>
                          <Code>{scope}</Code>
                        </TableCell>
                        <TableCell className="whitespace-normal">
                          {PERMITS[scope] ?? "Something this version has not met."}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        <Refusal message={`The API refused the request (${answer.status}).`} />
      )}
    </>
  );
}
