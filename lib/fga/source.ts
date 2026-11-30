import "server-only";

import { apiUrl } from "@/lib/api";

/**
 * The model the API ships, from `GET /v1/authorization-model`: one source of truth, and no copy here to drift
 * from it. Public, so no token is sent. Null when the API does not answer, which the page says rather than guess.
 */
export async function readModel(): Promise<string | null> {
  try {
    const answer = await fetch(apiUrl("/v1/authorization-model"), { cache: "no-store" });
    return answer.ok ? await answer.text() : null;
  } catch {
    return null;
  }
}
