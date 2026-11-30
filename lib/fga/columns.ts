import type { Model } from "./model";
import { OBJECT_TYPE } from "./scenario";

/** A question across the top of the grid: a relation of the report, and its definition as written. */
export interface Column {
  relation: string;
  definition: string;
}

/**
 * The questions the explorer asks: the report's relations that are worked out rather than written (`writer`,
 * `viewer`, `decider`), so an edited model that adds or renames one gets its column.
 */
export function columnsOf(model: Model): Column[] {
  const type = model.types.find((candidate) => candidate.name === OBJECT_TYPE);
  return (type?.relations ?? [])
    .filter((relation) => relation.rewrite.kind !== "direct")
    .map((relation) => ({ relation: relation.name, definition: relation.rewrite.text }));
}
