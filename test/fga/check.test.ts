import { existsSync, readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { check, explain, parse, reason, type Answer, type Tuple } from "@/lib/fga";
import { TUPLES, REPORTS } from "@/lib/fga/scenario";

const FIXTURE = new URL("./acme.fga", import.meta.url);
const API_MODEL = new URL(
  "../../../clavia-acme-demo-api/resources/authorization/acme.fga",
  import.meta.url,
);

const ACME = parse(readFileSync(FIXTURE, "utf8"));

function ask(
  person: string,
  relation: string,
  reportId: string,
  amount?: number,
  tuples: readonly Tuple[] = TUPLES,
): Answer {
  const report = REPORTS.find((candidate) => candidate.id === reportId);
  return check(ACME, tuples, {
    object: { type: "report", id: reportId },
    relation,
    user: { type: "user", id: person },
    context: { amount: amount ?? report?.amount ?? 0 },
  }).answer;
}

describe("the copy of acme.fga the tests read", () => {
  // The page reads the API's own model at GET /v1/authorization-model. The tests cannot ask a running API, so
  // they read a copy — and wherever the API repository sits beside this one, the copy must be the same file.
  it.runIf(existsSync(API_MODEL))("is the API repository's model, unchanged", () => {
    expect(readFileSync(FIXTURE, "utf8")).toBe(readFileSync(API_MODEL, "utf8"));
  });
});

// docs/scenarios.md, "Relationships, not scopes": what the live demo shows, answered by the evaluator first. When
// the model changes and one of these answers does, this fails here before the demo does.
describe("scenarios 13 to 18", () => {
  it("13: Bob decides Alice's report: he manages her team", () => {
    expect(ask("bob", "decider", "alice-600")).toBe("allowed");
    expect(ask("bob", "decider", "alice-42")).toBe("allowed");
  });

  it("14: Bob does not even see Dave's report: Dave is in back-office", () => {
    // Denied, not below the threshold: no path reaches Bob, conditional or not.
    expect(ask("bob", "viewer", "dave-120")).toBe("denied");
    expect(ask("bob", "decider", "dave-120")).toBe("denied");
  });

  it("15: Carol does not decide a €42 report: finance decides from €500 up", () => {
    expect(ask("carol", "decider", "alice-42")).toBe("condition-false");
    expect(ask("carol", "viewer", "alice-42")).toBe("allowed");
  });

  it("16: Carol decides a €600 report, in either team", () => {
    expect(ask("carol", "decider", "alice-600")).toBe("allowed");
    expect(ask("carol", "decider", "dave-120", 60_000)).toBe("allowed");
  });

  it("17: Charlie decides anything, in any team, at any amount", () => {
    for (const report of REPORTS) {
      expect(ask("charlie", "decider", report.id)).toBe("allowed");
      expect(ask("charlie", "decider", report.id, 1)).toBe("allowed");
    }
  });

  it("18: nobody decides their own, Bob though he manages the team", () => {
    expect(ask("bob", "decider", "bob-80")).toBe("excluded");
    expect(ask("bob", "writer", "bob-80")).toBe("allowed");
  });

  it("an employee writes their own report and nobody else's", () => {
    expect(ask("alice", "writer", "alice-600")).toBe("allowed");
    expect(ask("bob", "writer", "alice-600")).toBe("denied");
    expect(ask("charlie", "writer", "alice-600")).toBe("denied");
  });
});

// docs/model-explorer.md, "Rules it must get right".
describe("rules", () => {
  const model = (definitions: string, conditions = "") =>
    parse(
      `model\n  schema 1.1\ntype user\ntype group\n  relations\n    define member: [user, group#member]\n` +
        `type doc\n  relations\n${definitions}\n${conditions}`,
    );
  const t = (
    object: string,
    relation: string,
    user: string,
    condition?: Tuple["condition"],
  ): Tuple => {
    const [type, id] = object.split(":");
    const [userType, rest] = user.split(":");
    const [userId, userRelation] = rest.split("#");
    return {
      id: `${object}#${relation}@${user}`,
      object: { type, id },
      relation,
      user: userRelation
        ? { type: userType, id: userId, relation: userRelation }
        : { type: userType, id: userId },
      writtenBy: "api",
      ...(condition ? { condition } : {}),
    };
  };
  const question = (relation: string, context: Record<string, number> = {}) => ({
    object: { type: "doc", id: "1" },
    relation,
    user: { type: "user", id: "ada" },
    context,
  });

  it("1: a conditional relationship counts only when its condition is true, its own values winning a clash", () => {
    const m = model(
      "    define reader: [user with over]",
      "condition over(x: int, floor: int) {\n  x >= floor\n}",
    );
    const tuples = [t("doc:1", "reader", "user:ada", { name: "over", context: { floor: 10 } })];

    expect(check(m, tuples, question("reader", { x: 10 })).answer).toBe("allowed");
    expect(check(m, tuples, question("reader", { x: 9 })).answer).toBe("condition-false");
    // The question says floor 0; the relationship says 10, and wins.
    expect(check(m, tuples, question("reader", { x: 9, floor: 0 })).answer).toBe("condition-false");
  });

  it("2: a parameter neither the relationship nor the question gives is missing-context, never denied", () => {
    const m = model(
      "    define reader: [user with over]",
      "condition over(x: int, floor: int) {\n  x >= floor\n}",
    );
    const tuples = [t("doc:1", "reader", "user:ada", { name: "over", context: { floor: 10 } })];

    const result = check(m, tuples, question("reader"));

    expect(result.answer).toBe("missing-context");
    expect(reason(result)).toBe("the question gives no x");
  });

  it("3: `from` follows a plain object, never a userset", () => {
    const m = model(
      "    define parent: [group, group#member]\n    define reader: member from parent",
    );
    const plain = [t("doc:1", "parent", "group:a"), t("group:a", "member", "user:ada")];
    const userset = [t("doc:1", "parent", "group:a#member"), t("group:a", "member", "user:ada")];

    expect(check(m, plain, question("reader")).answer).toBe("allowed");
    expect(check(m, userset, question("reader")).answer).toBe("denied");
  });

  it("4: `but not` is looked at only when the base allows, and says who it removed", () => {
    const m = model(
      "    define owner: [user]\n    define editor: [user]\n    define reader: editor but not owner",
    );

    const neither = check(m, [], question("reader"));
    expect(neither.answer).toBe("denied");
    expect(neither.trace.branches).toHaveLength(1); // the base alone: the exclusion was never evaluated

    const removed = check(
      m,
      [t("doc:1", "editor", "user:ada"), t("doc:1", "owner", "user:ada")],
      question("reader"),
    );
    expect(removed.answer).toBe("excluded");
    expect(
      explain(removed)
        .attempts.flatMap((a) => a.steps)
        .find((s) => s.kind === "exclusion")?.text,
    ).toBe("but not owner: user:ada is the owner");

    const kept = check(
      m,
      [t("doc:1", "editor", "user:ada"), t("doc:1", "owner", "user:bob")],
      question("reader"),
    );
    expect(kept.answer).toBe("allowed");
    expect(explain(kept).path.at(-1)).toMatchObject({
      text: "but not owner: user:ada is not the owner",
      note: "user:bob is",
    });
  });

  it("5: a cycle ends with `cycle` in the trace, not a stack overflow", () => {
    const m = model("    define reader: [group#member]");
    const tuples = [
      t("doc:1", "reader", "group:a#member"),
      t("group:a", "member", "group:b#member"),
      t("group:b", "member", "group:a#member"),
    ];

    const result = check(m, tuples, question("reader"));

    expect(result.answer).toBe("denied");
    expect(
      explain(result)
        .attempts.flatMap((a) => a.steps)
        .some((s) => s.kind === "cycle"),
    ).toBe(true);
  });
});

describe("why", () => {
  it("a yes is the path that got there, each step saying who wrote it", () => {
    const result = check(ACME, TUPLES, {
      object: { type: "report", id: "alice-600" },
      relation: "decider",
      user: { type: "user", id: "bob" },
      context: { amount: 60_000 },
    });

    expect(explain(result).path.map((step) => [step.text, step.note])).toEqual([
      ["report:alice-600 #owner_team → team:field", "written by the API when Alice filed it"],
      ["team:field #manager → user:bob", "written by acme:provision"],
      ["but not employee: user:bob is not the employee", "user:alice is"],
    ]);
    expect(reason(result)).toBe("as manager of team:field");
  });

  it("a no lists every branch tried, and where each stopped", () => {
    const result = check(ACME, TUPLES, {
      object: { type: "report", id: "alice-42" },
      relation: "decider",
      user: { type: "user", id: "carol" },
      context: { amount: 4_200 },
    });
    const attempts = explain(result).attempts;

    expect(attempts.map((attempt) => attempt.label)).toEqual([
      "approver from company",
      "approver from company",
      "manager from owner_team",
    ]);
    expect(attempts[0].steps.map((step) => step.text)).toEqual([
      "report:alice-42 #company → company:acme",
      "company:acme #approver → role:finance#member",
      "role:finance #member → user:carol",
      "large_amount(amount: 4200, threshold: 50000): 4200 >= 50000 is false",
    ]);
    expect(attempts[0].steps.at(-1)?.decisive).toBe(true);
    expect(attempts[2].steps.at(-1)).toMatchObject({
      text: "team:field #manager → user:bob",
      note: "not user:carol",
    });
    expect(reason(result)).toBe("large_amount is false for this question");
  });
});
