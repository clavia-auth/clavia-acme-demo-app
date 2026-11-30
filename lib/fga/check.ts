/**
 * Answer a question — may this user stand in this relation to this object? — the way OpenFGA answers it, and keep
 * the whole route it took, so the page can say why. Pure: the model, the relationships and the question in, a
 * {@link Trace} out.
 *
 * The rules it keeps, each one a unit test (docs/model-explorer.md, "Rules it must get right"):
 *
 * 1. A conditional relationship counts only when its condition is true. The context merges the relationship's
 *    values with the question's, the relationship's winning on a clash, as in OpenFGA.
 * 2. A condition parameter missing from both is `missing-context`, never `denied`: OpenFGA answers an error there.
 * 3. `from` follows only relationships whose user is a plain object (`team:field`), never a userset.
 * 4. `but not` is evaluated only when the base allows, and its trace says who was removed.
 * 5. A cycle ends with "cycle" in the trace, not a stack overflow; the depth limit is 25, as in OpenFGA.
 */

import { evaluate, fits, paramsOf, render, type Value } from "./condition";
import {
  findCondition,
  findRelation,
  refText,
  sameRef,
  type Model,
  type Ref,
  type Restriction,
  type Rewrite,
  type Tuple,
  type Writer,
} from "./model";

export type Answer = "allowed" | "denied" | "excluded" | "condition-false" | "missing-context";

export interface Step {
  kind: "tuple" | "condition" | "exclusion" | "stop" | "cycle";
  /** The step as the Why panel prints it: `team:field #manager → user:bob`. */
  text: string;
  /** Beside it, in quieter type: who wrote the relationship, or who it was not. */
  note?: string;
  /** The step that decided the answer: the false condition, the exclusion, the dead end. */
  decisive?: boolean;
  tuple?: Tuple;
  /** For a condition step, the condition's name. */
  condition?: string;
  /** For a `missing-context` step, the parameters nobody gave. */
  missing?: string[];
}

export interface Trace {
  /** The expression this node evaluated, as written in the model, or the relationship it followed. */
  rule: string;
  answer: Answer;
  /** What happened at this node, in order, before its branches. */
  steps: Step[];
  branches: Trace[];
  /** What happened after the branches: a userset's condition, tested once the userset reached the user. */
  after?: Step[];
  /**
   * How the branches combine: alternatives (`or`, and a direct relation's relationships), all of them (`and`),
   * a base and what is taken out of it (`but not`), or one hop followed by the next (`then`).
   */
  combinator: "or" | "and" | "but not" | "then" | "leaf";
}

export interface Question {
  object: Ref;
  relation: string;
  user: Ref;
  context: Record<string, Value>;
}

export interface Check {
  question: Question;
  /** The relation's definition, as written: "(approver from company or manager from owner_team) but not employee". */
  definition: string;
  answer: Answer;
  trace: Trace;
}

/** OpenFGA's own limit on how deep a check may go. */
export const MAX_DEPTH = 25;

const WRITERS: Record<Writer, string> = {
  clavia: "written by Clavia",
  provision: "written by acme:provision",
  api: "written by the API",
};

/** Whose data a relationship is, as a step's note says it. */
export function writtenBy(tuple: Tuple): string {
  return tuple.note ? `${WRITERS[tuple.writtenBy]} ${tuple.note}` : WRITERS[tuple.writtenBy];
}

/** Of several alternatives: allowed if any is, and otherwise the most telling of the refusals. */
export function anyOf(answers: Answer[]): Answer {
  for (const answer of ["allowed", "missing-context", "condition-false", "excluded"] as const) {
    if (answers.includes(answer)) return answer;
  }
  return "denied";
}

/** Of several requirements: allowed if all are; a definite no wins over an answer nobody could give. */
export function allOf(answers: Answer[]): Answer {
  if (answers.every((answer) => answer === "allowed")) return "allowed";
  for (const answer of ["denied", "excluded", "condition-false", "missing-context"] as const) {
    if (answers.includes(answer)) return answer;
  }
  return "denied";
}

function leaf(rule: string, answer: Answer, steps: Step[]): Trace {
  return { rule, answer, steps, branches: [], combinator: "leaf" };
}

function tupleText(tuple: Tuple): string {
  return `${refText(tuple.object)} #${tuple.relation} → ${refText(tuple.user)}`;
}

/** Whether a relationship is one the relation's type restrictions allow at all, as OpenFGA checks on write. */
function allowedBy(restrictions: Restriction[], tuple: Tuple): boolean {
  return restrictions.some(
    (restriction) =>
      restriction.type === tuple.user.type &&
      (restriction.relation ?? "") === (tuple.user.relation ?? "") &&
      (restriction.wildcard === true) === (tuple.user.id === "*" && !tuple.user.relation) &&
      (restriction.condition ?? "") === (tuple.condition?.name ?? ""),
  );
}

class Checker {
  private readonly index = new Map<string, Tuple[]>();

  constructor(
    private readonly model: Model,
    tuples: readonly Tuple[],
    private readonly context: Record<string, Value>,
  ) {
    for (const tuple of tuples) {
      const key = `${refText(tuple.object)}#${tuple.relation}`;
      this.index.set(key, [...(this.index.get(key) ?? []), tuple]);
    }
  }

  tuplesOn(object: Ref, relation: string): Tuple[] {
    return this.index.get(`${refText(object)}#${relation}`) ?? [];
  }

  relation(object: Ref, relation: string, user: Ref, stack: readonly string[]): Trace {
    const key = `${refText(object)}#${relation}@${refText(user)}`;
    if (stack.includes(key)) {
      return leaf(key, "denied", [{ kind: "cycle", text: `cycle: ${key} again`, decisive: true }]);
    }
    if (stack.length >= MAX_DEPTH) {
      return leaf(key, "denied", [
        { kind: "stop", text: `depth limit of ${MAX_DEPTH} reached at ${key}`, decisive: true },
      ]);
    }
    const definition = findRelation(this.model, object.type, relation);
    if (!definition) {
      return leaf(key, "denied", [
        {
          kind: "stop",
          text: `\`${object.type}\` has no relation \`${relation}\``,
          decisive: true,
        },
      ]);
    }
    return this.rewrite(definition.rewrite, object, relation, user, [...stack, key]);
  }

  private rewrite(
    rewrite: Rewrite,
    object: Ref,
    relation: string,
    user: Ref,
    stack: readonly string[],
  ): Trace {
    switch (rewrite.kind) {
      case "direct":
        return this.direct(rewrite.text, rewrite.restrictions, object, relation, user, stack);

      case "computed": {
        const child = this.relation(object, rewrite.relation, user, stack);
        return {
          rule: rewrite.text,
          answer: child.answer,
          steps: [],
          branches: [child],
          combinator: "then",
        };
      }

      case "tupleToUserset": {
        // Rule 3: only a plain object is followed. A userset or a wildcard there names no single object.
        const hops = this.tuplesOn(object, rewrite.tupleset).filter(
          (tuple) => !tuple.user.relation && tuple.user.id !== "*",
        );
        if (hops.length === 0) {
          return leaf(rewrite.text, "denied", [
            {
              kind: "stop",
              text: `nothing is written on ${refText(object)} #${rewrite.tupleset}`,
              decisive: true,
            },
          ]);
        }
        const branches = hops.map((tuple): Trace => {
          const next = this.relation(tuple.user, rewrite.relation, user, stack);
          return {
            rule: tupleText(tuple),
            answer: next.answer,
            steps: [{ kind: "tuple", text: tupleText(tuple), note: writtenBy(tuple), tuple }],
            branches: [next],
            combinator: "then",
          };
        });
        return {
          rule: rewrite.text,
          answer: anyOf(branches.map((branch) => branch.answer)),
          steps: [],
          branches,
          combinator: "or",
        };
      }

      case "union":
      case "intersection": {
        const branches = rewrite.children.map((child) =>
          this.rewrite(child, object, relation, user, stack),
        );
        const answers = branches.map((branch) => branch.answer);
        return {
          rule: rewrite.text,
          answer: rewrite.kind === "union" ? anyOf(answers) : allOf(answers),
          steps: [],
          branches,
          combinator: rewrite.kind === "union" ? "or" : "and",
        };
      }

      case "exclusion": {
        const base = this.rewrite(rewrite.base, object, relation, user, stack);
        // Rule 4: what is taken out is only looked at when something is there to take it from.
        if (base.answer !== "allowed") {
          return {
            rule: rewrite.text,
            answer: base.answer,
            steps: [],
            branches: [base],
            combinator: "but not",
          };
        }
        const subtract = this.rewrite(rewrite.subtract, object, relation, user, stack);
        const named =
          rewrite.subtract.kind === "computed" ? `the ${rewrite.subtract.relation}` : null;
        const who = refText(user);
        const step: Step =
          subtract.answer === "allowed"
            ? {
                kind: "exclusion",
                text: `but not ${rewrite.subtract.text}: ${who} ${named ? `is ${named}` : "is taken out"}`,
                decisive: true,
              }
            : subtract.answer === "missing-context"
              ? {
                  kind: "exclusion",
                  text: `but not ${rewrite.subtract.text}: cannot tell without more context`,
                  decisive: true,
                }
              : {
                  kind: "exclusion",
                  text: `but not ${rewrite.subtract.text}: ${who} ${named ? `is not ${named}` : "is not taken out"}`,
                  note: this.holders(rewrite.subtract, object, user),
                };
        return {
          rule: rewrite.text,
          answer:
            subtract.answer === "allowed"
              ? "excluded"
              : subtract.answer === "missing-context"
                ? "missing-context"
                : "allowed",
          steps: [step],
          branches: [base, subtract],
          combinator: "but not",
        };
      }
    }
  }

  /** "user:alice is", for an exclusion that did not remove this user: who it would have removed. */
  private holders(subtract: Rewrite, object: Ref, user: Ref): string | undefined {
    if (subtract.kind !== "computed") return undefined;
    const others = this.tuplesOn(object, subtract.relation)
      .map((tuple) => tuple.user)
      .filter((holder) => !holder.relation && !sameRef(holder, user));
    if (others.length === 0) return undefined;
    return `${others.map(refText).join(", ")} ${others.length === 1 ? "is" : "are"}`;
  }

  private direct(
    rule: string,
    restrictions: Restriction[],
    object: Ref,
    relation: string,
    user: Ref,
    stack: readonly string[],
  ): Trace {
    const written = this.tuplesOn(object, relation);
    if (written.length === 0) {
      return leaf(rule, "denied", [
        {
          kind: "stop",
          text: `nothing is written on ${refText(object)} #${relation}`,
          decisive: true,
        },
      ]);
    }

    const branches = written.map((tuple): Trace => {
      const step: Step = { kind: "tuple", text: tupleText(tuple), note: writtenBy(tuple), tuple };
      if (!allowedBy(restrictions, tuple)) {
        return leaf(tupleText(tuple), "denied", [
          {
            ...step,
            kind: "stop",
            note: `not allowed by ${rule}, so OpenFGA would never hold it`,
            decisive: true,
          },
        ]);
      }

      const isUserset = Boolean(tuple.user.relation);
      const reachesUser =
        !isUserset &&
        tuple.user.type === user.type &&
        (tuple.user.id === user.id || tuple.user.id === "*") &&
        !user.relation;
      if (!isUserset && !reachesUser) {
        return leaf(tupleText(tuple), "denied", [
          { ...step, kind: "stop", note: `not ${refText(user)}`, decisive: true },
        ]);
      }

      if (!isUserset) {
        if (!tuple.condition) {
          return {
            rule: tupleText(tuple),
            answer: "allowed",
            steps: [step],
            branches: [],
            combinator: "leaf",
          };
        }
        const outcome = this.condition(tuple);
        return {
          rule: tupleText(tuple),
          answer: outcome.answer,
          steps: [step, outcome.step],
          branches: [],
          combinator: "leaf",
        };
      }

      // A userset is followed first, and its condition tested only once it reached the user: a condition is the
      // reason for a no only on a path that would otherwise have said yes.
      const userset = { type: tuple.user.type, id: tuple.user.id };
      const next = this.relation(userset, tuple.user.relation as string, user, stack);
      if (next.answer !== "allowed" || !tuple.condition) {
        return {
          rule: tupleText(tuple),
          answer: next.answer,
          steps: [step],
          branches: [next],
          combinator: "then",
        };
      }
      const outcome = this.condition(tuple);
      return {
        rule: tupleText(tuple),
        answer: outcome.answer,
        steps: [step],
        branches: [next],
        after: [outcome.step],
        combinator: "then",
      };
    });

    return {
      rule,
      answer: anyOf(branches.map((branch) => branch.answer)),
      steps: [],
      branches,
      combinator: "or",
    };
  }

  /** Rules 1 and 2: the relationship's values over the question's, and nothing guessed for what neither gives. */
  private condition(tuple: Tuple): { answer: Answer; step: Step } {
    const name = tuple.condition?.name as string;
    const definition = findCondition(this.model, name);
    if (!definition) {
      return {
        answer: "denied",
        step: {
          kind: "stop",
          text: `there is no condition \`${name}\``,
          decisive: true,
          condition: name,
        },
      };
    }
    const values: Record<string, Value> = { ...this.context, ...tuple.condition?.context };
    const used = paramsOf(definition.ast);
    const call = `${name}(${definition.params
      .filter((param) => values[param.name] !== undefined)
      .map((param) => `${param.name}: ${String(values[param.name])}`)
      .join(", ")})`;

    const missing = used.filter((param) => values[param] === undefined);
    if (missing.length > 0) {
      return {
        answer: "missing-context",
        step: {
          kind: "condition",
          text: `${call}: no value for ${missing.join(", ")}`,
          note: "OpenFGA answers an error here, and the API a 503",
          decisive: true,
          condition: name,
          missing,
        },
      };
    }
    const misfit = definition.params.find(
      (param) => values[param.name] !== undefined && !fits(values[param.name], param.type),
    );
    if (misfit) {
      return {
        answer: "missing-context",
        step: {
          kind: "condition",
          text: `${call}: ${misfit.name} is not an ${misfit.type}`,
          decisive: true,
          condition: name,
          missing: [misfit.name],
        },
      };
    }

    let result: Value;
    try {
      result = evaluate(definition.ast, values);
    } catch (error) {
      return {
        answer: "missing-context",
        step: {
          kind: "condition",
          text: `${call}: ${error instanceof Error ? error.message : "cannot be evaluated"}`,
          decisive: true,
          condition: name,
        },
      };
    }
    const holds = result === true;
    return {
      answer: holds ? "allowed" : "condition-false",
      step: {
        kind: "condition",
        text: `${call}: ${render(definition.ast, values)} is ${holds ? "true" : "false"}`,
        decisive: !holds,
        condition: name,
      },
    };
  }
}

/** Ask the model one question against these relationships. */
export function check(model: Model, tuples: readonly Tuple[], question: Question): Check {
  const checker = new Checker(model, tuples, question.context);
  const definition = findRelation(model, question.object.type, question.relation);
  const trace = checker.relation(question.object, question.relation, question.user, []);
  return {
    question,
    definition: definition ? definition.rewrite.text : "",
    answer: trace.answer,
    trace,
  };
}
