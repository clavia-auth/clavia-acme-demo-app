import { describe, expect, it } from "vitest";

import { formatMoney, parseReport, parseReports, personLabel, refusalMessage } from "@/lib/api";

const answered = {
  id: "9f4a61d7-5976-48e8-aed7-043494a797b8",
  employee_id: "alice",
  employee_name: "Alice Martin",
  title: "Taxi to the airport",
  amount: 4200,
  currency: "EUR",
  status: "draft",
  filed_at: "2026-03-04T09:00:00+00:00",
  updated_at: "2026-03-04T09:00:00+00:00",
  decided_by_id: null,
  decided_by_name: null,
  decided_at: null,
};

describe("parseReport", () => {
  it("reads the API's snake_case into the app's own shape", () => {
    expect(parseReport(answered)).toEqual({
      id: "9f4a61d7-5976-48e8-aed7-043494a797b8",
      employeeId: "alice",
      employeeName: "Alice Martin",
      title: "Taxi to the airport",
      amount: 4200,
      currency: "EUR",
      status: "draft",
      filedAt: "2026-03-04T09:00:00+00:00",
      updatedAt: "2026-03-04T09:00:00+00:00",
      decidedById: null,
      decidedByName: null,
      decidedAt: null,
    });
  });

  it("keeps who decided it, once somebody has", () => {
    const decided = parseReport({
      ...answered,
      status: "approved",
      decided_by_id: "bob",
      decided_by_name: "Bob Durand",
      decided_at: "2026-03-05T09:00:00+00:00",
    });

    expect(decided.status).toBe("approved");
    expect(decided.decidedById).toBe("bob");
    expect(decided.decidedByName).toBe("Bob Durand");
  });

  it("takes a report the API could not name anybody on", () => {
    const nameless = parseReport({ ...answered, employee_name: null });

    expect(nameless.employeeName).toBeNull();
  });

  it.each([
    null,
    "x",
    { ...answered, status: "filed" },
    { ...answered, amount: 42.5 },
    { ...answered, amount: "4200" },
    { ...answered, id: 1 },
    { ...answered, decided_by_id: 7 },
    { ...answered, employee_name: 7 },
    { ...answered, employee_id: undefined },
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

describe("personLabel", () => {
  it("shows the name, and the id when there is none", () => {
    expect(personLabel("9f4a61d7", "Alice Martin")).toBe("Alice Martin");
    expect(personLabel("9f4a61d7", null)).toBe("9f4a61d7");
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

  it("names the rule that was in the way, where the page knows what it asked for", () => {
    expect(refusalMessage(403, "approve")).toMatch(/relationships/);
    expect(refusalMessage(403, "delete")).toMatch(/while it is a draft/);
    // Thrown away a moment too late: it is somebody else's to act on now.
    expect(refusalMessage(409, "delete")).toMatch(/record now/);
  });
});
