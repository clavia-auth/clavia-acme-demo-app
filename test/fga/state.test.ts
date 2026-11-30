import { describe, expect, it } from "vitest";

import { TUPLES } from "@/lib/fga/scenario";
import { fromForm, parseState, toQuery } from "@/lib/fga/state";

const everyId = TUPLES.map((tuple) => tuple.id);

describe("parseState", () => {
  it("reads a bookmarked beat of the demo", () => {
    const state = parseState({ report: "dave-120", cell: "bob.viewer" });

    expect(state.report.id).toBe("dave-120");
    expect(state.amount).toBe(12_000);
    expect(state.cell).toEqual({ person: "bob", relation: "viewer" });
    expect(state.off).toEqual([]);
  });

  it("replaces what it cannot use with the default, and refuses nothing", () => {
    const state = parseState({
      report: "nobody-1",
      amount: "-5",
      cell: "mallory.decider",
      off: "not-an-id,,role-finance-member-user-carol",
    });

    expect(state.report.id).toBe("alice-600");
    expect(state.amount).toBe(60_000);
    expect(state.cell).toBeNull();
    expect(state.off).toEqual(["role-finance-member-user-carol"]);
  });
});

describe("fromForm", () => {
  const base = { form: "1", report: "alice-600", previous: "alice-600", was: "60000", on: everyId };

  it("is null for a URL that did not come from the form", () => {
    expect(fromForm({ report: "alice-600" })).toBeNull();
  });

  it("takes the slider when it moved, and the exact field otherwise", () => {
    expect(fromForm({ ...base, slider: "40000", amount: "60000" })?.amount).toBe(40_000);
    expect(fromForm({ ...base, slider: "60000", amount: "61234" })?.amount).toBe(61_234);
  });

  it("does not read an untouched slider as a move: it shows the amount snapped and capped", () => {
    const on42 = { ...base, report: "alice-42", previous: "alice-42", was: "4200" };
    expect(
      fromForm({ ...on42, slider: "4000", amount: "4200", on: everyId.slice(1) })?.amount,
    ).toBe(4_200);
    const high = { ...base, was: "150000" };
    expect(fromForm({ ...high, slider: "100000", amount: "150000" })?.amount).toBe(150_000);
  });

  it("brings the new report's own amount when only the report changed", () => {
    expect(
      fromForm({ ...base, report: "alice-42", slider: "60000", amount: "60000" })?.amount,
    ).toBe(4_200);
  });

  it("writes every relationship whose box is not ticked as switched off", () => {
    const state = fromForm({
      ...base,
      on: everyId.filter((id) => id !== "team-field-manager-user-bob"),
    });

    expect(state?.off).toEqual(["team-field-manager-user-bob"]);
  });
});

describe("toQuery", () => {
  it("leaves the defaults out, so the plain page is /model", () => {
    expect(toQuery(parseState({}))).toBe("");
  });

  it("writes off as the doc does, a comma-separated list", () => {
    const state = parseState({ report: "alice-42", amount: "50000", cell: "carol.decider" });

    expect(toQuery(state, { off: ["a", "b"] })).toBe(
      "?report=alice-42&amount=50000&cell=carol.decider&off=a,b",
    );
  });

  it("round-trips through parseState", () => {
    const state = parseState({
      report: "bob-80",
      amount: "123",
      cell: "bob.decider",
      off: everyId[0],
    });

    expect(parseState(Object.fromEntries(new URLSearchParams(toQuery(state).slice(1))))).toEqual(
      state,
    );
  });
});
