// GET /model/acme.fga.yaml: the question as it stands on the explorer, as an OpenFGA test file to download and run
// with `fga model test` beside acme.fga in the API. Same query string as the page, same answers.

import type { NextRequest } from "next/server";

import { columnsOf } from "@/lib/fga/columns";
import { parse, ParseError } from "@/lib/fga/parse";
import { PEOPLE, TUPLES } from "@/lib/fga/scenario";
import { readModel } from "@/lib/fga/source";
import { parseState } from "@/lib/fga/state";
import { testFile } from "@/lib/fga/test-file";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<Response> {
  const source = await readModel();
  if (source === null) {
    return new Response("The API did not answer with its model.\n", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  let model;
  try {
    model = parse(source);
  } catch (error) {
    if (!(error instanceof ParseError)) throw error;
    return new Response(`The API's model does not parse here (${error.where()}).\n`, {
      status: 502,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  const state = parseState(Object.fromEntries(request.nextUrl.searchParams));
  const tuples = TUPLES.filter((tuple) => !state.off.includes(tuple.id));
  const relations = columnsOf(model).map((column) => column.relation);

  return new Response(testFile(model, tuples, state, PEOPLE, relations), {
    headers: {
      "Content-Type": "application/yaml; charset=utf-8",
      "Content-Disposition": 'attachment; filename="acme.fga.yaml"',
      "Cache-Control": "no-store",
    },
  });
}
