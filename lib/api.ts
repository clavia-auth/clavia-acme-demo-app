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
