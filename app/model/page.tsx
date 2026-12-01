import { redirect } from "next/navigation";

import { Refusal } from "@/components/outcome";
import { Explorer } from "@/components/model/explorer";
import { PageHeader } from "@/components/page-header";
import { readModel } from "@/lib/fga/source";
import { fromForm, parseState, toQuery } from "@/lib/fga/state";

// The model is read from the API at every request: what the page explains is what the API ships now.
export const dynamic = "force-dynamic";

export const metadata = { title: "Model explorer · Acme Expenses" };

/**
 * /model: what acme.fga answers for each person of the cast, and why. Public — a sandbox needs no session and no
 * token — and it never changes what is in force.
 */
export default async function ModelPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  // The question form is a plain GET form: what it posts becomes the canonical URL, so every state is a link.
  const posted = fromForm(params);
  if (posted) redirect(`/model${toQuery(posted)}`);

  const state = parseState(params);
  const source = await readModel();

  return (
    // Wider than the other pages: the model and what it answers side by side need the room, up to 2xl.
    <div className="relative left-1/2 w-[min(var(--breakpoint-2xl),calc(100vw-2rem))] -translate-x-1/2">
      {source === null ? (
        <>
          <PageHeader
            title="Model explorer"
            description="What acme.fga answers for each person, and why."
          />
          <Refusal message="The API did not answer with its model. Is it running?" />
        </>
      ) : (
        <Explorer source={source} state={state} />
      )}
    </div>
  );
}
