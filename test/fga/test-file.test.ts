import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { parse } from "@/lib/fga";
import { PEOPLE, TUPLES } from "@/lib/fga/scenario";
import { parseState } from "@/lib/fga/state";
import { testFile } from "@/lib/fga/test-file";

const ACME = parse(readFileSync(new URL("./acme.fga", import.meta.url), "utf8"));
const RELATIONS = ["writer", "viewer", "decider"];

describe("testFile", () => {
  it("writes the question as it stands: the relationships on, and each person's answers", () => {
    const state = parseState({ report: "alice-42" });
    const yaml = testFile(ACME, TUPLES, state, PEOPLE, RELATIONS);

    expect(yaml).toContain('name: "Acme Expenses, from the model explorer"');
    expect(yaml).toContain("model_file: ./acme.fga");
    expect(yaml).toContain(
      [
        '  - user: "role:finance#member"',
        "    relation: approver",
        '    object: "company:acme"',
        "    condition:",
        "      name: large_amount",
        "      context:",
        "        threshold: 50000",
      ].join("\n"),
    );
    expect(yaml).toContain('  - name: "alice-42 at €42"');
    // Carol, below the threshold at €42.
    expect(yaml).toContain(
      [
        '      - user: "user:carol"',
        '        object: "report:alice-42"',
        "        context:",
        "          amount: 4200",
        "        assertions:",
        "          writer: false",
        "          viewer: true",
        "          decider: false",
      ].join("\n"),
    );
  });

  it("leaves out a relationship switched off", () => {
    const yaml = testFile(
      ACME,
      TUPLES.filter((tuple) => tuple.id !== "team-field-manager-user-bob"),
      parseState({}),
      PEOPLE,
      RELATIONS,
    );

    expect(yaml).not.toContain("relation: manager");
  });

  it("leaves an answer nobody could give out of the assertions, and says why", () => {
    const model = parse(
      "model\n  schema 1.1\ntype user\ntype report\n  relations\n    define reader: [user with c]\n" +
        "condition c(x: int) {\n  x > 1\n}\n",
    );
    const tuples = [
      {
        id: "r",
        object: { type: "report", id: "alice-600" },
        relation: "reader",
        user: { type: "user", id: "alice" },
        condition: { name: "c", context: {} },
        writtenBy: "api" as const,
      },
    ];

    const yaml = testFile(model, tuples, parseState({}), PEOPLE.slice(0, 1), ["reader"]);

    expect(yaml).toContain("# reader: left out");
    expect(yaml).not.toMatch(/^ {10}reader:/m);
  });
});
