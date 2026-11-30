import Link from "next/link";

import ActionButton from "../../action-button";
import { approveReport, rejectReport, submitReport } from "../actions";

import {
  type Attempt,
  DONE,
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
        <h1>Expense report</h1>
        <p className="notice" role="alert">
          {refusalMessage(read.status, on as Attempt | undefined)}
        </p>
        <p className="onwards">
          <Link href="/reports">Back to the reports</Link>
        </p>
      </>
    );
  }

  const report = parseReport(await read.json());
  const me = mine.ok ? parseMe(await mine.json()) : null;
  const isTheirs = me?.subject === report.employeeId;
  const decided = report.status === "approved" || report.status === "rejected";
  // A draft is the employee's to submit; a submitted report is somebody else's to decide. The API decides again.
  const maySubmit =
    isTheirs && report.status === "draft" && (me?.scopes.includes("write:expenses") ?? false);
  const mayDecide =
    !isTheirs &&
    report.status === "submitted" &&
    (me?.scopes.includes("approve:expenses") ?? false);

  return (
    <>
      <span className="crumb">
        <Link href="/reports">Expense reports</Link>
      </span>
      <h1>{report.title}</h1>
      <p className="docket-amount">{formatMoney(report.amount, report.currency)}</p>

      {decided ? (
        <p className="decision">
          <span className={`stamp stamp-${report.status}`}>{report.status}</span>
        </p>
      ) : null}

      {done && DONE[done] ? (
        <p className="notice notice-done" role="status">
          {DONE[done]}
        </p>
      ) : null}
      {error ? (
        <p className="notice" role="alert">
          {refusalMessage(Number(error), on as Attempt | undefined)}
        </p>
      ) : null}

      <dl className="facts">
        {decided ? null : (
          <>
            <dt>Status</dt>
            <dd className={`status-${report.status}`}>{report.status}</dd>
          </>
        )}
        <dt>Employee</dt>
        <dd className={isTheirs || report.employeeName ? undefined : "machine"}>
          {isTheirs ? "you" : personLabel(report.employeeId, report.employeeName)}
        </dd>
        <dt>Filed</dt>
        <dd>{formatDate(report.filedAt)}</dd>
        {report.decidedById ? (
          <>
            <dt>Decided by</dt>
            <dd className={report.decidedByName ? undefined : "machine"}>
              {report.decidedById === me?.subject
                ? "you"
                : personLabel(report.decidedById, report.decidedByName)}
            </dd>
          </>
        ) : null}
        <dt>Report</dt>
        <dd className="machine">{report.id}</dd>
      </dl>

      {maySubmit ? (
        <form className="actions" action={submitReport}>
          <input type="hidden" name="id" value={report.id} />
          <ActionButton busy="Submitting…">Submit it</ActionButton>
        </form>
      ) : null}

      {mayDecide ? (
        <div className="actions">
          <form action={approveReport}>
            <input type="hidden" name="id" value={report.id} />
            <ActionButton busy="Approving…">Approve</ActionButton>
          </form>
          <form action={rejectReport}>
            <input type="hidden" name="id" value={report.id} />
            <ActionButton className="button button-against" busy="Rejecting…">
              Reject
            </ActionButton>
          </form>
        </div>
      ) : null}

      {!maySubmit && !mayDecide ? <p>{waitingOn(report, me, isTheirs)}</p> : null}
    </>
  );
}
