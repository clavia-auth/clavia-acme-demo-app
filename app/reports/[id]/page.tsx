import { ArrowLeft, Check, Send, X } from "lucide-react";
import Link from "next/link";

import ActionButton from "../../action-button";
import { approveReport, deleteReport, rejectReport, submitReport } from "../actions";

import { Outcome, Refusal } from "@/components/outcome";
import { Stamp } from "@/components/stamp";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  type Attempt,
  type Me,
  type Report,
  apiUrl,
  formatDate,
  formatMoney,
  parseMe,
  parseReport,
  personLabel,
  refusalMessage,
} from "@/lib/api";
import { clavia } from "@/lib/clavia";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

/**
 * What happens to this report next, when there is nothing for this person to do about it. The API decides again
 * whatever this says, so it explains rather than promises.
 */
function waitingOn(report: Report, me: Me | null, isTheirs: boolean): string {
  const carries = (scope: string): boolean => me?.scopes.includes(scope) ?? false;

  if (report.status === "draft") {
    return isTheirs
      ? "A draft is yours to submit, but your token does not carry write:expenses."
      : "Somebody else's draft. Nothing happens to it until they submit it.";
  }
  if (report.status === "submitted") {
    return isTheirs
      ? "Waiting on somebody who can decide it: nobody decides their own report."
      : carries("approve:expenses")
        ? "Waiting on somebody whose relationships cover this report."
        : "Waiting on a decision. Your token does not carry approve:expenses.";
  }

  return "Decided. Nothing more happens to it.";
}

function BackToReports() {
  return (
    <Button asChild variant="ghost" size="sm" className="-ml-2.5 mb-4 text-muted-foreground">
      <Link href="/reports">
        <ArrowLeft aria-hidden />
        Expense reports
      </Link>
    </Button>
  );
}

/** One report, with what this caller may do to it next. */
export default async function ReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; on?: string; done?: string }>;
}) {
  const { id } = await params;
  await clavia.requireSession({ returnTo: `/reports/${id}` });
  const { error, on, done } = await searchParams;

  const [read, mine] = await Promise.all([
    clavia.fetch(apiUrl(`/v1/reports/${id}`)),
    clavia.fetch(apiUrl("/v1/me")),
  ]);
  if (!read.ok) {
    return (
      <>
        <BackToReports />
        <h1 className="mb-6 text-2xl font-semibold tracking-tight">Expense report</h1>
        <Refusal message={refusalMessage(read.status, on as Attempt | undefined)} />
      </>
    );
  }

  const report = parseReport(await read.json());
  const me = mine.ok ? parseMe(await mine.json()) : null;
  const isTheirs = me?.subject === report.employeeId;
  const decided = report.status === "approved" || report.status === "rejected";
  // A draft is the employee's to submit, or to throw away; a submitted report is somebody else's to decide. The
  // API decides again.
  const maySubmit =
    isTheirs && report.status === "draft" && (me?.scopes.includes("write:expenses") ?? false);
  const mayDecide =
    !isTheirs &&
    report.status === "submitted" &&
    (me?.scopes.includes("approve:expenses") ?? false);

  const facts: { label: string; value: string; machine?: boolean }[] = [
    {
      label: "Employee",
      value: isTheirs ? "You" : personLabel(report.employeeId, report.employeeName),
      machine: !isTheirs && !report.employeeName,
    },
    { label: "Filed", value: formatDate(report.filedAt) },
    ...(report.decidedById
      ? [
          {
            label: "Decided by",
            value:
              report.decidedById === me?.subject
                ? "You"
                : personLabel(report.decidedById, report.decidedByName),
            machine: report.decidedById !== me?.subject && !report.decidedByName,
          },
        ]
      : []),
    ...(report.decidedAt ? [{ label: "Decided", value: formatDate(report.decidedAt) }] : []),
    { label: "Report", value: report.id, machine: true },
  ];

  return (
    <>
      <BackToReports />

      {/* What the report is, what it is worth, and what can be done about it — in that order, across. */}
      <div className="mb-8 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{report.title}</h1>
            {/* Decided, the stamp says it; until then, a quiet badge. */}
            {decided ? null : <StatusBadge status={report.status} />}
          </div>
          <p className="text-4xl font-semibold tracking-tight tabular-nums">
            {formatMoney(report.amount, report.currency)}
          </p>
        </div>

        {decided ? (
          <Stamp
            status={report.status as "approved" | "rejected"}
            className="self-start sm:mr-2 sm:mb-2 sm:self-auto"
          />
        ) : null}

        {maySubmit || mayDecide ? (
          <div className="flex flex-wrap gap-2">
            {/* A draft is the employee's own note, and theirs to throw away: submitted, it is a record. */}
            {maySubmit ? (
              <>
                <form action={deleteReport}>
                  <input type="hidden" name="id" value={report.id} />
                  <ActionButton variant="destructive" busy="Throwing away…">
                    Throw it away
                  </ActionButton>
                </form>
                <form action={submitReport}>
                  <input type="hidden" name="id" value={report.id} />
                  <ActionButton busy="Submitting…">Submit it</ActionButton>
                </form>
              </>
            ) : null}
            {mayDecide ? (
              <>
                <form action={rejectReport}>
                  <input type="hidden" name="id" value={report.id} />
                  <ActionButton variant="destructive" busy="Rejecting…">
                    Reject
                  </ActionButton>
                </form>
                <form action={approveReport}>
                  <input type="hidden" name="id" value={report.id} />
                  <ActionButton busy="Approving…">Approve</ActionButton>
                </form>
              </>
            ) : null}
          </div>
        ) : null}
      </div>

      <Outcome done={done} error={error} on={on} />

      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
            {facts.map((fact) => (
              <div key={fact.label} className="grid gap-1">
                <dt className="text-muted-foreground">{fact.label}</dt>
                <dd className={cn(fact.machine && "font-mono text-xs break-all")}>{fact.value}</dd>
              </div>
            ))}
          </dl>

          {!maySubmit && !mayDecide ? (
            <>
              <Separator className="my-6" />
              <p className="flex items-start gap-2 text-sm text-muted-foreground">
                <StatusIcon status={report.status} />
                {waitingOn(report, me, isTheirs)}
              </p>
            </>
          ) : null}
        </CardContent>
      </Card>
    </>
  );
}

function StatusIcon({ status }: { status: Report["status"] }) {
  const Icon = status === "approved" ? Check : status === "rejected" ? X : Send;
  return (
    <Icon
      aria-hidden
      className={cn(
        "mt-0.5 size-4 shrink-0",
        status === "approved" && "text-success",
        status === "rejected" && "text-destructive",
      )}
    />
  );
}
