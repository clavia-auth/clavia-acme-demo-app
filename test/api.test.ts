import { describe, expect, it } from "vitest";

import { parseMe } from "@/lib/api";

describe("parseMe", () => {
  it("reads what the API answers", () => {
    expect(
      parseMe({ kind: "person", subject: "u1", scopes: ["read:expenses"], assurance: null }),
    ).toEqual({
      kind: "person",
      subject: "u1",
      scopes: ["read:expenses"],
      assurance: null,
    });
  });

  it.each([
    null,
    "x",
    { kind: "robot", subject: "u", scopes: [], assurance: null },
    { kind: "person", subject: 1 },
  ])("refuses %j", (body) => {
    expect(() => parseMe(body)).toThrow();
  });

  it("refuses scopes that are not all strings", () => {
    expect(() =>
      parseMe({ kind: "person", subject: "u", scopes: ["a", 1], assurance: null }),
    ).toThrow();
  });
});
