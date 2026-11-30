import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { check, parse } from "@/lib/fga";
import { edgesOf, layout, routeOf } from "@/lib/fga/graph";
import { TUPLES } from "@/lib/fga/scenario";

const ACME = parse(readFileSync(new URL("./acme.fga", import.meta.url), "utf8"));

describe("layout", () => {
  it("puts report on top and user at the bottom, from the model rather than by name", () => {
    const { boxes } = layout(ACME);
    const layer = (type: string) => boxes.find((box) => box.type === type)?.layer;

    expect(layer("report")).toBe(0);
    expect(layer("team")).toBe(1);
    expect(layer("company")).toBe(1);
    expect(layer("role")).toBe(2);
    expect(layer("user")).toBe(3);
  });

  it("finds a place for a type added to the model", () => {
    const model = parse(
      readFileSync(new URL("./acme.fga", import.meta.url), "utf8").replace(
        "type report\n",
        "type folder\n  relations\n    define report: [report]\n\ntype report\n",
      ),
    );
    const layer = (type: string) => layout(model).boxes.find((box) => box.type === type)?.layer;

    expect(layer("folder")).toBe(0);
    expect(layer("report")).toBe(1);
    expect(layer("user")).toBe(4);
  });
});

describe("edges", () => {
  it("draws each kind of definition as the doc's table says", () => {
    const edges = edgesOf(ACME).map((edge) => [
      edge.kind,
      edge.id.split(":").slice(1).join(":"),
      edge.label,
    ]);

    expect(edges).toContainEqual(["direct", "report#employee->user", undefined]);
    expect(edges).toContainEqual(["userset", "company#auditor->role#member", "#member"]);
    expect(edges).toContainEqual(["conditional", "company#approver->role#member", "large_amount"]);
    expect(edges).toContainEqual(["from", "report#decider->team#manager", "from owner_team"]);
    expect(edges).toContainEqual(["computed", "report#writer->report#employee", undefined]);
    expect(edges).toContainEqual(["exclusion", "report#decider->report#employee", undefined]);
  });
});

describe("routeOf", () => {
  const ask = (person: string, relation: string, report: string, amount: number) =>
    check(ACME, TUPLES, {
      object: { type: "report", id: report },
      relation,
      user: { type: "user", id: person },
      context: { amount },
    });
  const edges = edgesOf(ACME);
  const ids = (person: string, relation: string, report: string, amount: number) =>
    [...(routeOf(ask(person, relation, report, amount), edges)?.edges ?? [])].sort();

  it("draws Bob's decision through his team, and not the exclusion that let him pass", () => {
    expect(ids("bob", "decider", "alice-600", 60_000)).toEqual([
      "direct:report#owner_team->team",
      "direct:team#manager->user",
      "from:report#decider->team#manager",
    ]);
  });

  it("draws Carol's through her role and the company", () => {
    expect(ids("carol", "decider", "alice-600", 60_000)).toEqual([
      "conditional:company#approver->role#member",
      "direct:report#company->company",
      "direct:role#member->user",
      "from:report#decider->company#approver",
    ]);
  });

  it("draws the exclusion that removed Bob from his own report", () => {
    expect(ids("bob", "decider", "bob-80", 8_000)).toContain(
      "exclusion:report#decider->report#employee",
    );
  });

  it("draws nothing for a plain no", () => {
    expect(routeOf(ask("bob", "viewer", "dave-120", 12_000), edges)).toBeNull();
  });
});
