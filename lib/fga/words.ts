/** How the explorer says things: a relation as a verb, an amount in euros, a relationship as OpenFGA writes it. */

import { refText, type Tuple } from "./model";

const VERBS: Record<string, string> = {
  writer: "change",
  viewer: "see",
  decider: "decide",
};

/** "Bob may decide alice-600": the API's three questions as verbs, anything else as the relation itself. */
export function mayDo(relation: string): string {
  return VERBS[relation] ?? `be ${relation} of`;
}

/** "a decider", "an auditor". */
export function aOrAn(word: string): string {
  return /^[aeiou]/i.test(word) ? `an ${word}` : `a ${word}`;
}

const EUROS = new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR" });
const WHOLE_EUROS = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});

/** Cents as euros, without the cents when there are none: €600, €42.50. */
export function euros(cents: number): string {
  return cents % 100 === 0 ? WHOLE_EUROS.format(cents / 100) : EUROS.format(cents / 100);
}

/** `report:alice-600#employee@user:alice`, as OpenFGA writes a relationship. */
export function relationshipText(tuple: Tuple): string {
  return `${refText(tuple.object)}#${tuple.relation}@${refText(tuple.user)}`;
}

/** `large_amount · threshold 50000`, the chip after a conditional relationship. */
export function conditionChip(tuple: Tuple): string | null {
  if (!tuple.condition) return null;
  const values = Object.entries(tuple.condition.context).map(
    ([name, value]) => `${name} ${String(value)}`,
  );
  return [tuple.condition.name, ...values].join(" · ");
}
