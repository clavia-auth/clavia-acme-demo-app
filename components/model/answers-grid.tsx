import Link from "next/link";

import type { Answer, Check } from "@/lib/fga/check";
import { reason } from "@/lib/fga/explain";
import type { Person } from "@/lib/fga/scenario";
import { toQuery, type ExplorerState } from "@/lib/fga/state";
import { mayDo } from "@/lib/fga/words";
import { cn } from "@/lib/utils";

/** How each answer looks: glyph and underline differ, not only colour (docs/model-explorer.md, "Accessibility"). */
const LOOK: Record<Answer, { glyph: string; className: string; word: string }> = {
  allowed: { glyph: "✓", className: "bg-success/12 text-success font-semibold", word: "yes" },
  denied: { glyph: "✗", className: "text-muted-foreground/70", word: "no" },
  excluded: {
    glyph: "✗",
    className: "text-destructive underline decoration-dashed decoration-2 underline-offset-4",
    word: "no",
  },
  "condition-false": { glyph: "✗", className: "text-warning", word: "no" },
  "missing-context": { glyph: "?", className: "text-warning font-semibold", word: "cannot tell" },
};

export interface Column {
  relation: string;
  definition: string;
}

/**
 * The cast down the side, the questions the API asks across the top. Every cell is a link that selects it, and the
 * selected one is ringed; a whole column of greens is what a presenter points at, so nothing else competes.
 */
export function AnswersGrid({
  state,
  people,
  columns,
  checks,
}: {
  state: ExplorerState;
  people: Person[];
  columns: Column[];
  checks: Map<string, Check>;
}) {
  return (
    <table className="w-full table-fixed border-separate border-spacing-1 text-sm">
      <caption className="sr-only">
        What the model answers for each person and report:{state.report.id}
      </caption>
      <thead>
        <tr>
          <th scope="col" className="w-[38%]">
            <span className="sr-only">Person</span>
          </th>
          {columns.map((column) => (
            <th
              key={column.relation}
              scope="col"
              title={`${column.relation}: ${column.definition}`}
              className="cursor-help pb-1 text-center font-mono text-xs font-medium text-muted-foreground underline decoration-dotted underline-offset-4"
            >
              {column.relation}
              <span className="sr-only">: {column.definition}</span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {people.map((person) => (
          <tr key={person.id}>
            <th scope="row" className="truncate py-1 pr-2 text-left font-medium">
              {person.name.split(" ")[0]}
              <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                {person.role}
              </span>
            </th>
            {columns.map((column) => {
              const result = checks.get(`${person.id}.${column.relation}`);
              if (!result) return <td key={column.relation} />;
              const look = LOOK[result.answer];
              const selected =
                state.cell?.person === person.id && state.cell.relation === column.relation;
              const condition =
                result.answer === "condition-false" ? reason(result).split(" ")[0] : null;
              return (
                <td key={column.relation} className="p-0">
                  <Link
                    href={`/model${toQuery(state, { cell: { person: person.id, relation: column.relation } })}`}
                    scroll={false}
                    aria-current={selected ? "true" : undefined}
                    className={cn(
                      "flex h-10 flex-col items-center justify-center rounded-md text-base leading-none transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
                      look.className,
                      selected && "ring-2 ring-primary",
                    )}
                  >
                    <span aria-hidden>{look.glyph}</span>
                    {condition ? (
                      <span
                        aria-hidden
                        className="mt-0.5 rounded bg-warning/15 px-1 text-[0.6rem] leading-tight font-normal no-underline"
                      >
                        {condition}
                      </span>
                    ) : null}
                    <span className="sr-only">
                      {`${person.name.split(" ")[0]} may ${mayDo(column.relation)} ${state.report.id}: ${look.word}, ${reason(result)}`}
                    </span>
                  </Link>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The legend under the grid: what each mark means, in the words of the doc. */
export function Legend() {
  const items: [Answer, string][] = [
    ["allowed", "allowed"],
    ["denied", "no path reaches them"],
    ["excluded", "excluded by `but not`"],
    ["condition-false", "below a condition"],
    ["missing-context", "the question lacks a value"],
  ];
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {items.map(([answer, text]) => (
        <li key={answer} className="flex items-center gap-1.5">
          <span
            aria-hidden
            className={cn(
              "inline-flex size-5 items-center justify-center rounded",
              LOOK[answer].className,
            )}
          >
            {LOOK[answer].glyph}
          </span>
          {text}
        </li>
      ))}
    </ul>
  );
}
