/** What `GET /v1/me` of the Acme Expenses API answers (docs/openapi/acme-api.yaml, schema `Me`). */
export interface Me {
  kind: "person" | "application";
  subject: string;
  scopes: string[];
  assurance: string | null;
}

/** Reads the API's answer as a `Me`, or throws: a server component must not render what it cannot trust. */
export function parseMe(body: unknown): Me {
  if (typeof body !== "object" || body === null)
    throw new Error("The API's answer is not an object.");
  const { kind, subject, scopes, assurance } = body as Record<string, unknown>;
  if (kind !== "person" && kind !== "application") throw new Error("The API's answer has no kind.");
  if (typeof subject !== "string") throw new Error("The API's answer has no subject.");
  if (!Array.isArray(scopes) || !scopes.every((scope) => typeof scope === "string")) {
    throw new Error("The API's answer has no scopes.");
  }
  if (assurance !== null && typeof assurance !== "string")
    throw new Error("The API's answer has a bad assurance.");

  return { kind, subject, scopes, assurance };
}

/** The API's origin, as this server reaches it. */
export function apiUrl(path: string): string {
  const base = process.env.ACME_API_URL;
  if (!base) throw new Error("ACME_API_URL is not set.");

  return new URL(path, base).toString();
}

/** A report's status, as the API writes it (docs/openapi/acme-api.yaml, schema `Report`). */
export type ReportStatus = "draft" | "submitted" | "approved" | "rejected";

/** One expense report, as `GET /v1/reports/{id}` answers it, with the API's snake_case read into camelCase. */
export interface Report {
  id: string;
  /** The employee's `sub`: what the API decides on, and what the page compares with the caller's. */
  employeeId: string;
  /** Their name at Clavia, for showing only; null when the API could not get it. */
  employeeName: string | null;
  title: string;
  /** In the currency's minor unit (cents): the API deals in whole numbers only. */
  amount: number;
  currency: string;
  status: ReportStatus;
  filedAt: string;
  updatedAt: string;
  decidedById: string | null;
  decidedByName: string | null;
  decidedAt: string | null;
}

const STATUSES: ReportStatus[] = ["draft", "submitted", "approved", "rejected"];

function text(from: Record<string, unknown>, key: string): string {
  const value = from[key];
  if (typeof value !== "string") throw new Error(`The API's report has no ${key}.`);
  return value;
}

function textOrNull(from: Record<string, unknown>, key: string): string | null {
  const value = from[key];
  if (value !== null && typeof value !== "string")
    throw new Error(`The API's report has a bad ${key}.`);
  return value;
}

/** Reads the API's answer as a `Report`, or throws: a server component must not render what it cannot trust. */
export function parseReport(body: unknown): Report {
  if (typeof body !== "object" || body === null)
    throw new Error("The API's answer is not an object.");
  const from = body as Record<string, unknown>;
  const status = from.status;
  if (typeof status !== "string" || !STATUSES.includes(status as ReportStatus)) {
    throw new Error("The API's report has no status this version knows.");
  }
  if (typeof from.amount !== "number" || !Number.isInteger(from.amount)) {
    throw new Error("The API's report has no whole amount.");
  }

  return {
    id: text(from, "id"),
    employeeId: text(from, "employee_id"),
    employeeName: textOrNull(from, "employee_name"),
    title: text(from, "title"),
    amount: from.amount,
    currency: text(from, "currency"),
    status: status as ReportStatus,
    filedAt: text(from, "filed_at"),
    updatedAt: text(from, "updated_at"),
    decidedById: textOrNull(from, "decided_by_id"),
    decidedByName: textOrNull(from, "decided_by_name"),
    decidedAt: textOrNull(from, "decided_at"),
  };
}

/** Reads `GET /v1/reports`, whose answer is `{ items }`. */
export function parseReports(body: unknown): Report[] {
  if (typeof body !== "object" || body === null)
    throw new Error("The API's answer is not an object.");
  const { items } = body as Record<string, unknown>;
  if (!Array.isArray(items)) throw new Error("The API's answer has no items.");

  return items.map(parseReport);
}

/** Who somebody is, as a person reads it: their name, or their id when the API could not give one. */
export function personLabel(id: string, name: string | null): string {
  return name ?? id;
}

/** What each of the API's scopes permits, in the words its permissions carry (AcmeBlueprint::PERMISSIONS). */
export const PERMITS: Record<string, string> = {
  "read:expenses": "Read the expense reports you may see.",
  "write:expenses": "Create and edit your own expense reports.",
  "approve:expenses": "Approve or reject expense reports.",
  "export:expenses": "Export approved expense reports to accounting.",
  openid: "Prove who you are: this one is Clavia's, not the API's.",
  profile: "Release your name to this application.",
  email: "Release your address to this application.",
  offline_access: "Keep you signed in while you are away.",
};

/** A date a person reads, from the API's instant. In UTC, so the server and the page never disagree. */
export function formatDate(instant: string): string {
  const when = new Date(instant);
  if (Number.isNaN(when.getTime())) return instant;

  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(when);
}

/** The amount as a person reads it: the API's cents, in the report's own currency. */
export function formatMoney(amount: number, currency: string): string {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(amount / 100);
}

/** The action a page asked the API for, carried through the redirect so a refusal can say what was refused. */
export type Attempt = "file" | "submit" | "approve" | "reject" | "delete";

/**
 * What the API's refusal means, in words a page can show. Never its body: a problem document may name a report the
 * person is not meant to know about. The attempt is the page's own, so a refusal can say which rule was in the way
 * — the token's scopes, or the relationships behind them.
 */
export function refusalMessage(status: number, on?: Attempt): string {
  switch (status) {
    case 400:
      return "That request was not built right.";
    case 403:
      // The scope is the API's first gate and the relationship graph its second, so a 403 on a decision means the
      // relationships refused: the team the report belongs to, or the amount it is worth.
      switch (on) {
        case "approve":
        case "reject":
          return "Refused. A scope lets you ask for a decision; the relationships make it — this report is not one of yours to decide.";
        case "submit":
          return "Refused. A report is the employee's to submit, and only while it is a draft.";
        case "delete":
          return "Refused. A report is the employee's to throw away, and only while it is a draft.";
        case "file":
          return "Refused. Filing a report needs write:expenses.";
        default:
          return "That is not yours to do.";
      }
    case 404:
      return "No such report.";
    case 409:
      return on === "delete"
        ? "It has been submitted, so it is a record now: somebody else has been asked to act on it."
        : "The report has moved on. Reload the page.";
    case 422:
      return "The title or the amount was refused.";
    case 503:
      // Clavia or OpenFGA could not answer. A decision engine that says nothing is never a yes.
      return "Nobody could say whether that is allowed. Try again in a moment.";
    default:
      return `The API refused the request (${status}).`;
  }
}

/** What a page says back once the API has done it, and what it means for the report now. */
export const DONE: Record<string, string> = {
  filed: "Filed. It stays a draft until you submit it.",
  submitted: "Submitted. Nobody decides their own report, so it is somebody else's now.",
  approved: "Approved. Whoever filed it sees the decision at once.",
  rejected: "Rejected. Whoever filed it sees the decision at once.",
  deleted: "Thrown away. Nothing of it is kept, here or at Clavia.",
};
