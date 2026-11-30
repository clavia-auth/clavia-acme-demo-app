import Link from "next/link";
import { approveReport, rejectReport, submitReport } from "../actions";

import { apiUrl, formatMoney, parseMe, parseReport, personLabel, refusalMessage } from "@/lib/api";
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
      <main>
        <h1>Expense report</h1>
        <p role="alert">{refusalMessage(read.status)}</p>
        <p>
          <Link href="/reports">Back to the reports</Link>
        </p>
      </main>
    );
  }

  const report = parseReport(await read.json());
  const me = mine.ok ? parseMe(await mine.json()) : null;
  const isTheirs = me?.subject === report.employeeId;
  // A draft is the employee's to submit; a submitted report is somebody else's to decide. The API decides again.
  const maySubmit =
    isTheirs && report.status === "draft" && (me?.scopes.includes("write:expenses") ?? false);
  const mayDecide =
    !isTheirs &&
    report.status === "submitted" &&
    (me?.scopes.includes("approve:expenses") ?? false);

  return (
    <main>
      <h1>{report.title}</h1>
      {error ? <p role="alert">{refusalMessage(Number(error))}</p> : null}
      <dl>
        <dt>Amount</dt>
        <dd>{formatMoney(report.amount, report.currency)}</dd>
        <dt>Status</dt>
        <dd>{report.status}</dd>
        <dt>Employee</dt>
        <dd>{isTheirs ? "you" : personLabel(report.employeeId, report.employeeName)}</dd>
        <dt>Filed</dt>
        <dd>{report.filedAt}</dd>
        {report.decidedById ? (
          <>
            <dt>Decided by</dt>
            <dd>
              {report.decidedById === me?.subject
                ? "you"
                : personLabel(report.decidedById, report.decidedByName)}
            </dd>
          </>
        ) : null}
      </dl>

      {maySubmit ? (
        <form action={submitReport}>
          <input type="hidden" name="id" value={report.id} />
          <button type="submit">Submit it</button>
        </form>
      ) : null}

      {mayDecide ? (
        <>
          <form action={approveReport}>
            <input type="hidden" name="id" value={report.id} />
            <button type="submit">Approve</button>
          </form>
          <form action={rejectReport}>
            <input type="hidden" name="id" value={report.id} />
            <button type="submit">Reject</button>
          </form>
        </>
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

      <p>
        <Link href="/reports">Back to the reports</Link>
      </p>
    </main>
  );
}
