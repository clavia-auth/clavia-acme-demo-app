import Link from "next/link";
import { fileReport } from "./actions";

import { apiUrl, formatMoney, parseMe, parseReports, personLabel, refusalMessage } from "@/lib/api";
import { clavia } from "@/lib/clavia";

export const dynamic = "force-dynamic";

/** The reports the API lets this person see, and the form that files a new one. */
export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await clavia.requireSession({ returnTo: "/reports" });
  const { error } = await searchParams;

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
    <main>
      <h1>Expense reports</h1>
      <p>
        {seesEverybody
          ? "Your token carries approve:expenses, so this is everybody's queue."
          : "Your token carries read:expenses, so these are your own."}
      </p>
      {error ? <p role="alert">{refusalMessage(Number(error))}</p> : null}

      {listed.ok ? (
        <table>
          <thead>
            <tr>
              <th scope="col">Report</th>
              <th scope="col">Amount</th>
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
                <td>{formatMoney(report.amount, report.currency)}</td>
                <td>{report.status}</td>
                {seesEverybody ? (
                  <td>{personLabel(report.employeeId, report.employeeName)}</td>
                ) : null}
              </tr>
            ))}
            {reports.length === 0 ? (
              <tr>
                <td colSpan={seesEverybody ? 4 : 3}>Nothing yet.</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      ) : (
        <p role="alert">{refusalMessage(listed.status)}</p>
      )}

      {mayFile ? (
        <>
          <h2>File a report</h2>
          <form action={fileReport}>
            <p>
              <label htmlFor="title">What it was for</label>
              <br />
              <input id="title" name="title" maxLength={120} required />
            </p>
            <p>
              <label htmlFor="amount">Amount in euros</label>
              <br />
              <input id="amount" name="amount" type="number" min="0.01" step="0.01" required />
            </p>
            <button type="submit">File it</button>
          </form>
        </>
      ) : (
        <p>Your token does not carry write:expenses, so there is no form.</p>
      )}

      <p>
        <Link href="/me">Your account</Link>
      </p>
    </main>
  );
}
