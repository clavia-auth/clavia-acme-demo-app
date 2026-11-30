import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { parse, ParseError } from "@/lib/fga";
import { evaluate, parseExpression, render } from "@/lib/fga/condition";

const ACME = readFileSync(new URL("./acme.fga", import.meta.url), "utf8");

/** The parse error a model gives, as "line:column message". */
function failure(source: string): string {
  try {
    parse(source);
  } catch (error) {
    if (error instanceof ParseError) return `${error.line}:${error.column} ${error.message}`;
    throw error;
  }
  throw new Error("expected the model not to parse");
}

const HEAD = "model\n  schema 1.1\n";

describe("parse", () => {
  it("reads acme.fga: five types, the three questions, and the condition", () => {
    const model = parse(ACME);

    expect(model.types.map((type) => type.name)).toEqual([
      "user",
      "role",
      "team",
      "company",
      "report",
    ]);
    const report = model.types.find((type) => type.name === "report");
    expect(report?.relations.map((relation) => relation.name)).toEqual([
      "employee",
      "owner_team",
      "company",
      "writer",
      "viewer",
      "decider",
    ]);
    expect(model.conditions.map((condition) => [condition.name, condition.params])).toEqual([
      [
        "large_amount",
        [
          { name: "amount", type: "int" },
          { name: "threshold", type: "int" },
        ],
      ],
    ]);
  });

  it("keeps each definition as written, and its shape", () => {
    const report = parse(ACME).types.find((type) => type.name === "report");
    const decider = report?.relations.find((relation) => relation.name === "decider")?.rewrite;

    expect(decider?.text).toBe(
      "(approver from company or manager from owner_team) but not employee",
    );
    expect(decider?.kind).toBe("exclusion");
    if (decider?.kind !== "exclusion") return;
    expect(decider.base.kind).toBe("union");
    expect(decider.base.text).toBe("(approver from company or manager from owner_team)");
    expect(decider.subtract).toMatchObject({ kind: "computed", relation: "employee" });
  });

  it("reads restrictions: plain, wildcard, userset and conditional", () => {
    const model = parse(
      HEAD +
        "type user\ntype role\n  relations\n    define member: [user]\n" +
        "type doc\n  relations\n    define reader: [user, user:*, role#member, role#member with c]\n" +
        "condition c(x: int) {\n  x > 1\n}\n",
    );
    const reader = model.types[2].relations[0].rewrite;

    expect(
      reader.kind === "direct" &&
        reader.restrictions.map(({ type, relation, wildcard, condition }) => ({
          type,
          relation,
          wildcard,
          condition,
        })),
    ).toEqual([
      { type: "user", relation: undefined, wildcard: undefined, condition: undefined },
      { type: "user", relation: undefined, wildcard: true, condition: undefined },
      { type: "role", relation: "member", wildcard: undefined, condition: undefined },
      { type: "role", relation: "member", wildcard: undefined, condition: "c" },
    ]);
  });

  it.each([
    ["model\n  schema 1.0\n", "2:3 schema 1.0 is not supported here: use 1.1"],
    ["type user\n", "1:1 a model starts with `model`"],
    [
      HEAD + "type user\n  relations\n    define a: [user] or b and c\n",
      "5:27 mixing `or` and `and` needs parentheses",
    ],
    [HEAD + "type user\n  relations\n    define a: [nobody]\n", "5:16 there is no type `nobody`"],
    [
      HEAD + "type user\n  relations\n    define a: missing\n",
      "5:15 `missing` is not a relation of `user`",
    ],
    [HEAD + "type doc\n  relations\n    define a: \n", "5:14 expected a definition"],
    [HEAD + "type doc\n  relations\n    define a: [doc\n", "5:19 expected `]` or `,`"],
    [HEAD + "module acme\n", "3:1 modules and `extend type` are not supported here"],
    [
      HEAD + "condition c(at: ipaddress) {\n  true\n}\n",
      "3:17 `ipaddress` conditions are not supported here",
    ],
    [HEAD + "condition c(x: int) {\n  x > y\n}\n", "4:7 `y` is not a parameter of this condition"],
    [
      HEAD + "condition c(x: int) {\n  size(x) > 1\n}\n",
      "4:3 functions (`size()`) are not supported in a condition here",
    ],
    [
      HEAD + "type a\n  relations\n    define r: [a]\n    define s: x from r\n",
      "6:15 none of the types `r` holds has a relation `x`",
    ],
    [
      HEAD + "type a\n  relations\n    define r: [a]\n    define c: r\n    define s: r from c\n",
      "7:15 `c` must be written directly (`[type]`) to be followed with `from`",
    ],
  ])("refuses %j with the line and column: %s", (source, expected) => {
    expect(failure(source)).toBe(expected);
  });

  it("says where in a broken model the problem is, for the editor's banner", () => {
    try {
      parse(HEAD + "type user\n  relations\n    define : [user]\n");
    } catch (error) {
      expect(error).toBeInstanceOf(ParseError);
      expect((error as ParseError).where()).toMatch(/^line 5: /);
    }
  });
});

describe("conditions", () => {
  it("evaluates the comparisons, arithmetic and logic the subset has", () => {
    const params = ["a", "b", "s"];
    const run = (source: string, values: Record<string, number | string | boolean>) =>
      evaluate(parseExpression(source, params), values);

    expect(run("a >= b", { a: 4200, b: 50000 })).toBe(false);
    expect(run("a * 2 + 1 == b", { a: 3, b: 7 })).toBe(true);
    expect(run("!(a < b) || s == 'x'", { a: 1, b: 2, s: "x" })).toBe(true);
    expect(run("a / b", { a: 7, b: 2 })).toBe(3);
    expect(run("-a < 0 && a % 2 == 1", { a: 3, b: 0 })).toBe(true);
  });

  it("renders the expression with the values in it, as the Why panel shows it", () => {
    expect(
      render(parseExpression("amount >= threshold", ["amount", "threshold"]), {
        amount: 4200,
        threshold: 50000,
      }),
    ).toBe("4200 >= 50000");
  });
});
