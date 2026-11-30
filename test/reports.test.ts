import { describe, expect, it } from "vitest";

import { formatMoney, parseReport, parseReports, refusalMessage } from "@/lib/api";

const answered = {
  id: "9f4a61d7-5976-48e8-aed7-043494a797b8",
  employee: "alice",
  title: "Taxi to the airport",
  amount: 4200,
  currency: "EUR",
  status: "draft",
  filed_at: "2026-03-04T09:00:00+00:00",
  updated_at: "2026-03-04T09:00:00+00:00",
  decided_by: null,
  decided_at: null,
};

describe("parseReport", () => {
  it("reads the API's snake_case into the app's own shape", () => {
    expect(parseReport(answered)).toEqual({
      id: "9f4a61d7-5976-48e8-aed7-043494a797b8",
      employee: "alice",
      title: "Taxi to the airport",
      amount: 4200,
      currency: "EUR",
      status: "draft",
      filedAt: "2026-03-04T09:00:00+00:00",
      updatedAt: "2026-03-04T09:00:00+00:00",
      decidedBy: null,
      decidedAt: null,
    });
  });

  it("keeps who decided it, once somebody has", () => {
    const decided = parseReport({
      ...answered,
      status: "approved",
      decided_by: "bob",
      decided_at: "2026-03-05T09:00:00+00:00",
    });

    expect(decided.status).toBe("approved");
    expect(decided.decidedBy).toBe("bob");
  });

  it.each([
    null,
    "x",
    { ...answered, status: "filed" },
    { ...answered, amount: 42.5 },
    { ...answered, amount: "4200" },
    { ...answered, id: 1 },
    { ...answered, decided_by: 7 },
  ])("refuses %j", (body) => {
    expect(() => parseReport(body)).toThrow();
  });
});

describe("parseReports", () => {
  it("reads the items", () => {
    expect(parseReports({ items: [answered] })).toHaveLength(1);
  });

  it.each([null, {}, { items: {} }, { items: [null] }])("refuses %j", (body) => {
    expect(() => parseReports(body)).toThrow();
  });
});

describe("formatMoney", () => {
  it("writes the API's cents as money", () => {
    expect(formatMoney(4200, "EUR")).toContain("42");
  });
});

describe("refusalMessage", () => {
  it("says what to do next, and never what was sent", () => {
    expect(refusalMessage(403)).toMatch(/not yours/);
    expect(refusalMessage(503)).toMatch(/Nobody could say/);
    expect(refusalMessage(409)).toMatch(/Reload/);
    expect(refusalMessage(418)).toContain("418");
  });
});
