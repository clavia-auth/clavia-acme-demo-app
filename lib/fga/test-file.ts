/**
 * The question on the page as an OpenFGA test file (https://openfga.dev/docs/modeling/testing), for
 * `fga model test --tests acme.fga.yaml` beside acme.fga in the API: the relationships switched on, and what the
 * evaluator answers for each person. An answer it could not give (`missing-context`) is left out of the assertions,
 * with a comment saying why, since OpenFGA answers an error there and an assertion would only be a guess.
 */

import { check, type Answer } from "./check";
import type { Model, Ref, Tuple } from "./model";
import { refText } from "./model";
import { OBJECT_TYPE, USER_TYPE, type Person } from "./scenario";
import type { ExplorerState } from "./state";
import { euros } from "./words";

/** A string as YAML writes it safely: as JSON, which YAML reads as a double-quoted scalar. */
const quoted = (value: string): string => JSON.stringify(value);

function scalar(value: string | number | boolean): string {
  return typeof value === "string" ? quoted(value) : String(value);
}

function tupleLines(tuple: Tuple): string[] {
  const lines = [
    `  - user: ${quoted(refText(tuple.user))}`,
    `    relation: ${tuple.relation}`,
    `    object: ${quoted(refText(tuple.object))}`,
  ];
  if (tuple.condition) {
    lines.push("    condition:", `      name: ${tuple.condition.name}`, "      context:");
    for (const [name, value] of Object.entries(tuple.condition.context)) {
      lines.push(`        ${name}: ${scalar(value)}`);
    }
  }
  return lines;
}

export function testFile(
  model: Model,
  tuples: readonly Tuple[],
  state: ExplorerState,
  people: readonly Person[],
  relations: readonly string[],
): string {
  const object: Ref = { type: OBJECT_TYPE, id: state.report.id };
  const lines = [
    "# Written by the Acme Expenses model explorer, for `fga model test --tests acme.fga.yaml`.",
    `# The question as it stood on the page: report:${state.report.id} at ${euros(state.amount)}.`,
    `name: ${quoted("Acme Expenses, from the model explorer")}`,
    "model_file: ./acme.fga",
    "tuples:",
    ...tuples.flatMap(tupleLines),
    "tests:",
    `  - name: ${quoted(`${state.report.id} at ${euros(state.amount)}`)}`,
    "    check:",
  ];

  for (const person of people) {
    const user: Ref = { type: USER_TYPE, id: person.id };
    lines.push(
      `      - user: ${quoted(refText(user))}`,
      `        object: ${quoted(refText(object))}`,
      "        context:",
      `          amount: ${state.amount}`,
      "        assertions:",
    );
    for (const relation of relations) {
      const answer: Answer = check(model, tuples, {
        object,
        relation,
        user,
        context: { amount: state.amount },
      }).answer;
      lines.push(
        answer === "missing-context"
          ? `          # ${relation}: left out — the question lacks a value a condition needs, and OpenFGA answers an error`
          : `          ${relation}: ${answer === "allowed"}`,
      );
    }
  }
  return `${lines.join("\n")}\n`;
}
