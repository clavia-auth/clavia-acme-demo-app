import Link from "next/link";

import { approveReport, rejectReport, submitReport } from "../actions";

import {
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

/** One report, with what this caller may do to it next. */
export default async function ReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  await clavia.requireSession({ returnTo: `/reports/${id}` });
  const { error } = await searchParams;

  const [read, mine] = await Promise.all([
    clavia.fetch(apiUrl(`/v1/reports/${id}`)),
    clavia.fetch(apiUrl("/v1/me")),
  ]);
  if (!read.ok) {
    return (
      <>
        <h1>Expense report</h1>
        <p className="notice" role="alert">
          {refusalMessage(read.status)}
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

      {error ? (
        <p className="notice" role="alert">
          {refusalMessage(Number(error))}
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
          <button className="button" type="submit">
            Submit it
          </button>
        </form>
      ) : null}

      {mayDecide ? (
        <div className="actions">
          <form action={approveReport}>
            <input type="hidden" name="id" value={report.id} />
            <button className="button" type="submit">
              Approve
            </button>
          </form>
          <form action={rejectReport}>
            <input type="hidden" name="id" value={report.id} />
            <button className="button button-against" type="submit">
              Reject
            </button>
          </form>
        </div>
      ) : null}

      {!maySubmit && !mayDecide ? (
        <p>
          {report.status === "draft" && !isTheirs
            ? "Somebody else's draft: there is nothing to do here until they submit it."
            : report.status === "submitted" && isTheirs
              ? "Submitted. Nobody decides their own report, so somebody else takes it from here."
              : "Nothing left to do."}
        </p>
      ) : null}
    </>
  );
}
