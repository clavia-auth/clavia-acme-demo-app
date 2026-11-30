/**
 * The shapes of an OpenFGA authorization model, as far as `acme.fga` uses the language (docs/model-explorer.md,
 * "The evaluator"), and of the relationships a question is asked against.
 */

import type { ConditionExpr, ParamType, Value } from "./condition";

/** An object (`team:field`), a wildcard (`user:*`), or a userset (`role:finance#member`). */
export interface Ref {
  type: string;
  id: string;
  relation?: string;
}

/** Who wrote a relationship: part of the policy is in the data, and the page says whose data it is. */
export type Writer = "clavia" | "provision" | "api";

export interface Tuple {
  /** Stable and URL-safe: the `off` parameter names relationships by it. */
  id: string;
  object: Ref;
  relation: string;
  user: Ref;
  condition?: { name: string; context: Record<string, Value> };
  writtenBy: Writer;
  /** Why it is there, when the writer alone does not say: "when Alice filed it". */
  note?: string;
}

/** One entry of a direct relation's type restrictions: `user`, `user:*`, `role#member`, `role#member with c`. */
export interface Restriction {
  type: string;
  relation?: string;
  wildcard?: boolean;
  condition?: string;
}

/** Where a piece of the model is written, 1-based, for errors and for the source view. */
export interface Position {
  line: number;
  column: number;
}

interface RewriteBase extends Position {
  /** The expression as written: "manager from owner_team". */
  text: string;
}

export type Rewrite =
  | (RewriteBase & { kind: "direct"; restrictions: Restriction[] })
  | (RewriteBase & { kind: "computed"; relation: string })
  | (RewriteBase & { kind: "tupleToUserset"; relation: string; tupleset: string })
  | (RewriteBase & { kind: "union" | "intersection"; children: Rewrite[] })
  | (RewriteBase & { kind: "exclusion"; base: Rewrite; subtract: Rewrite });

export interface RelationDef extends Position {
  name: string;
  rewrite: Rewrite;
}

export interface TypeDef extends Position {
  name: string;
  relations: RelationDef[];
}

export interface ConditionDef extends Position {
  name: string;
  params: { name: string; type: ParamType }[];
  expression: string;
  ast: ConditionExpr;
}

export interface Model {
  schema: string;
  types: TypeDef[];
  conditions: ConditionDef[];
}

export function refText(ref: Ref): string {
  return `${ref.type}:${ref.id}${ref.relation ? `#${ref.relation}` : ""}`;
}

export function sameRef(a: Ref, b: Ref): boolean {
  return a.type === b.type && a.id === b.id && (a.relation ?? "") === (b.relation ?? "");
}

export function findType(model: Model, name: string): TypeDef | undefined {
  return model.types.find((type) => type.name === name);
}

export function findRelation(
  model: Model,
  type: string,
  relation: string,
): RelationDef | undefined {
  return findType(model, type)?.relations.find((definition) => definition.name === relation);
}

export function findCondition(model: Model, name: string): ConditionDef | undefined {
  return model.conditions.find((condition) => condition.name === name);
}
