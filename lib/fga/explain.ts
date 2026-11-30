/**
 * A {@link Trace} as people read it (docs/model-explorer.md, "Why"): for a yes, the one path that got there, as
 * numbered steps; for a no, each branch the model tried and where it stopped.
 */

import type { Answer, Check, Step, Trace } from "./check";
import { refText } from "./model";

export interface Attempt {
  /** The branch of the definition this attempt went down: "approver from company". */
  label: string;
  steps: Step[];
}

export interface Explanation {
  answer: Answer;
  definition: string;
  /** For a yes (and for an exclusion): the path, then the step that decided. */
  path: Step[];
  /** For a no: every attempt, grouped by the branch it went down. */
  attempts: Attempt[];
}

/** The steps of the route that allowed it. Only meaningful on a trace whose answer is `allowed`. */
export function pathOf(trace: Trace): Step[] {
  switch (trace.combinator) {
    case "leaf":
      return trace.steps;
    case "then":
      return [...trace.steps, ...pathOf(trace.branches[0]), ...(trace.after ?? [])];
    case "or": {
      const taken = trace.branches.find((branch) => branch.answer === "allowed");
      return [...trace.steps, ...(taken ? pathOf(taken) : [])];
    }
    case "and":
      return [...trace.steps, ...trace.branches.flatMap(pathOf)];
    case "but not":
      return [...pathOf(trace.branches[0]), ...trace.steps];
  }
}

/**
 * Every way the model tried, each to where it stopped. The first `or` met names the branches; under it, an
 * attempt keeps the name of the branch it belongs to, so "approver from company" groups both of its roles.
 */
export function attemptsOf(trace: Trace, label: string | null = null): Attempt[] {
  switch (trace.combinator) {
    case "leaf":
      return [{ label: label ?? trace.rule, steps: trace.steps }];
    case "then": {
      if (trace.branches.length === 0) return [{ label: label ?? trace.rule, steps: trace.steps }];
      const [child] = trace.branches;
      // The hop got through, and what came after it (a condition) is what said no.
      if (child.answer === "allowed") {
        return [
          {
            label: label ?? trace.rule,
            steps: [...trace.steps, ...pathOf(child), ...(trace.after ?? [])],
          },
        ];
      }
      return attemptsOf(child, label ?? trace.rule).map((attempt) => ({
        label: attempt.label,
        steps: [...trace.steps, ...attempt.steps],
      }));
    }
    case "or":
      return trace.branches.flatMap((branch) => attemptsOf(branch, label ?? branch.rule));
    case "and":
      return trace.branches
        .filter((branch) => branch.answer !== "allowed")
        .flatMap((branch) => attemptsOf(branch, label ?? branch.rule));
    case "but not":
      if (trace.answer === "excluded" || trace.answer === "missing-context") {
        if (trace.branches[0]?.answer === "allowed") {
          return [
            { label: label ?? trace.rule, steps: [...pathOf(trace.branches[0]), ...trace.steps] },
          ];
        }
      }
      return attemptsOf(trace.branches[0], label);
  }
}

export function explain(result: Check): Explanation {
  const { answer, trace, definition } = result;
  if (answer === "allowed") return { answer, definition, path: pathOf(trace), attempts: [] };
  return { answer, definition, path: [], attempts: attemptsOf(trace) };
}

/** The last relationship on a path, which is what makes this person who they are to the object. */
function lastTuple(steps: Step[]): Step | undefined {
  return [...steps].reverse().find((step) => step.kind === "tuple" && step.tuple);
}

/**
 * The short reason a grid cell's link says, after "yes" or "no": "as manager of team:field",
 * "large_amount is false for this amount". The Why panel says the rest.
 */
export function reason(result: Check): string {
  const explanation = explain(result);
  switch (explanation.answer) {
    case "allowed": {
      const tuple = lastTuple(explanation.path)?.tuple;
      return tuple ? `as ${tuple.relation} of ${refText(tuple.object)}` : "";
    }
    case "excluded": {
      const exclusion = explanation.attempts
        .flatMap((attempt) => attempt.steps)
        .find((step) => step.kind === "exclusion" && step.decisive);
      return exclusion ? `excluded: ${exclusion.text.replace(/^but not [^:]+: /, "")}` : "excluded";
    }
    case "condition-false": {
      const condition = explanation.attempts
        .flatMap((attempt) => attempt.steps)
        .find((step) => step.kind === "condition" && step.decisive);
      return `${condition?.condition ?? "a condition"} is false for this question`;
    }
    case "missing-context": {
      const missing = explanation.attempts
        .flatMap((attempt) => attempt.steps)
        .flatMap((step) => step.missing ?? []);
      return missing.length > 0
        ? `the question gives no ${[...new Set(missing)].join(", ")}`
        : "cannot tell";
    }
    case "denied":
      return "no path reaches them";
  }
}
