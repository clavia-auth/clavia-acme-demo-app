import Link from "next/link";

import ActionButton from "../action-button";
import { fileReport } from "./actions";

import {
  type Attempt,
  DONE,
  apiUrl,
  formatMoney,
  parseMe,
  parseReports,
  personLabel,
  refusalMessage,
} from "@/lib/api";
import { clavia } from "@/lib/clavia";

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
      <h1>Expense reports</h1>
      <p className="lede">
        {seesEverybody ? (
          <>
            Your token carries <span className="machine">approve:expenses</span>, so this is
            everybody&rsquo;s queue.
          </>
        ) : (
          <>
            Your token carries <span className="machine">read:expenses</span>, so these are your
            own.
          </>
        )}
      </p>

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

      {listed.ok ? (
        <div className="ledger-scroll">
          <table className="ledger">
            <colgroup>
              <col className="col-report" />
              <col className="col-amount" />
              <col className="col-status" />
              {seesEverybody ? <col /> : null}
            </colgroup>
            <thead>
              <tr>
                <th scope="col">Report</th>
                <th scope="col" className="amount">
                  Amount
                </th>
                <th scope="col">Status</th>
                {seesEverybody ? <th scope="col">Employee</th> : null}
              </tr>
            </thead>
            <tbody>
              {reports.map((report) => (
                <tr key={report.id}>
                  <td>
                    <Link href={`/reports/${report.id}`}>{report.title}</Link>
                  </td>
                  <td className="amount">{formatMoney(report.amount, report.currency)}</td>
                  <td className={`status-${report.status}`}>{report.status}</td>
                  {seesEverybody ? (
                    <td className={report.employeeName ? "who" : "who machine"}>
                      {personLabel(report.employeeId, report.employeeName)}
                    </td>
                  ) : null}
                </tr>
              ))}
              {reports.length === 0 ? (
                <tr>
                  <td className="nothing" colSpan={seesEverybody ? 4 : 3}>
                    {mayFile
                      ? "No reports yet. File the first one below."
                      : "No report here is yours to read yet."}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="notice" role="alert">
          {refusalMessage(listed.status)}
        </p>
      )}

      {mayFile ? (
        <>
          <h2>File a report</h2>
          <form action={fileReport}>
            <label className="field" htmlFor="title">
              <span>What it was for</span>
              <input id="title" name="title" maxLength={120} required />
            </label>
            <label className="field field-short" htmlFor="amount">
              <span>Amount in euros</span>
              <input id="amount" name="amount" type="number" min="0.01" step="0.01" required />
            </label>
            {/* The model's own rule, where it is useful: above the threshold only finance decides. */}
            <p className="hint">
              Up to €500 your manager decides it. Above that, only finance can.
            </p>
            <ActionButton busy="Filing…">File it</ActionButton>
          </form>
        </>
      ) : (
        <p>
          Your token does not carry <span className="machine">write:expenses</span>, so there is no
          form.
        </p>
      )}

      <p className="onwards">
        <Link href="/me">What your token says</Link>
      </p>
    </>
  );
}
