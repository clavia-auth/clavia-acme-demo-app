import { Plus } from "lucide-react";
import Link from "next/link";

import ActionButton from "../action-button";
import { fileReport } from "./actions";

import { Outcome, Refusal } from "@/components/outcome";
import { Code, PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { apiUrl, formatMoney, parseMe, parseReports, personLabel, refusalMessage } from "@/lib/api";
import { clavia } from "@/lib/clavia";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

/** The reports the API lets this person see, and the form that files a new one. */
export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; on?: string; done?: string }>;
}) {
  await clavia.requireSession({ returnTo: "/reports" });
  const { error, on, done } = await searchParams;

  const [listed, mine] = await Promise.all([
    clavia.fetch(apiUrl("/v1/reports")),
    clavia.fetch(apiUrl("/v1/me")),
  ]);
  const reports = listed.ok ? parseReports(await listed.json()) : [];
  const me = mine.ok ? parseMe(await mine.json()) : null;
  // The token's scopes, not the page's wishes, decide what is offered: the API refuses the rest anyway.
  const mayFile = me?.scopes.includes("write:expenses") ?? false;
  const seesEverybody = me?.scopes.includes("approve:expenses") ?? false;

  return (
    <>
      <PageHeader
        title="Expense reports"
        description={
          seesEverybody ? (
            <>
              Your token carries <Code>approve:expenses</Code>, so this is everybody&rsquo;s queue.
            </>
          ) : (
            <>
              Your token carries <Code>read:expenses</Code>, so these are your own.
            </>
          )
        }
      />

      <Outcome done={done} error={error} on={on} />

      <div className={cn("grid gap-6", mayFile && "lg:grid-cols-[1fr_20rem] lg:items-start")}>
        <Card className="py-0">
          {listed.ok ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4">Report</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Status</TableHead>
                  {seesEverybody ? <TableHead className="pr-4">Employee</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {reports.map((report) => (
                  <TableRow key={report.id}>
                    <TableCell className="pl-4 font-medium">
                      <Link
                        href={`/reports/${report.id}`}
                        className="underline-offset-4 hover:text-primary hover:underline"
                      >
                        {report.title}
                      </Link>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(report.amount, report.currency)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={report.status} />
                    </TableCell>
                    {seesEverybody ? (
                      <TableCell
                        className={cn(
                          "pr-4 text-muted-foreground",
                          !report.employeeName && "font-mono text-xs",
                        )}
                      >
                        {personLabel(report.employeeId, report.employeeName)}
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
                {reports.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={seesEverybody ? 4 : 3}
                      className="h-24 text-center text-muted-foreground"
                    >
                      {mayFile
                        ? "No reports yet. File the first one."
                        : "No report here is yours to read yet."}
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          ) : (
            <CardContent className="py-6">
              <Refusal message={refusalMessage(listed.status)} />
            </CardContent>
          )}
        </Card>

        {mayFile ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Plus className="size-4 text-primary" aria-hidden />
                File a report
              </CardTitle>
              {/* The model's own rule, where it is useful: above the threshold only finance decides. */}
              <CardDescription>
                Up to €500 your manager decides it. Above that, only finance can.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form action={fileReport} className="grid gap-3">
                {/* No visible labels: the placeholder says what to write, and aria-label names it. */}
                <Input
                  id="title"
                  name="title"
                  maxLength={120}
                  required
                  placeholder="What it was for, e.g. a taxi to the airport"
                  aria-label="What it was for"
                />
                {/* One field: what it is, dimmed on the left, and a short figure in euros on the right. */}
                <InputGroup>
                  <InputGroupAddon>
                    <Label htmlFor="amount" className="font-normal text-muted-foreground">
                      Amount
                    </Label>
                  </InputGroupAddon>
                  <InputGroupInput
                    id="amount"
                    name="amount"
                    type="number"
                    min="0.01"
                    step="0.01"
                    inputMode="decimal"
                    required
                    placeholder="0.00"
                    className="ml-auto w-24 flex-none text-right tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  />
                  <InputGroupAddon align="inline-end">
                    <InputGroupText>€</InputGroupText>
                  </InputGroupAddon>
                </InputGroup>
                <ActionButton busy="Filing…">File it</ActionButton>
              </form>
            </CardContent>
          </Card>
        ) : null}
      </div>

      {mayFile ? null : (
        <p className="mt-6 text-sm text-muted-foreground">
          Your token does not carry <Code>write:expenses</Code>, so there is no form.
        </p>
      )}
    </>
  );
}
