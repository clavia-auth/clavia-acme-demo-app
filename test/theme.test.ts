import { describe, expect, it } from "vitest";

import { parseTheme, returnPath } from "@/lib/theme";

describe("parseTheme", () => {
  it.each(["system", "light", "dark"])("keeps %s", (theme) => {
    expect(parseTheme(theme)).toBe(theme);
  });

  it.each([undefined, null, "", "sepia", "DARK", 1])("reads %j as system", (value) => {
    expect(parseTheme(value)).toBe("system");
  });
});

describe("returnPath", () => {
  it("goes back to the page the choice was made on", () => {
    expect(returnPath("https://app.acme.test/reports/9f4a61d7")).toBe("/reports/9f4a61d7");
  });

  it("drops the query, so a refusal is not shown twice", () => {
    expect(returnPath("https://app.acme.test/reports?error=403")).toBe("/reports");
  });

  it("never names another origin", () => {
    expect(returnPath("https://evil.test/phish")).toBe("/phish");
    expect(returnPath("https://app.acme.test//evil.test/phish")).toBe("/");
    expect(returnPath("https://app.acme.test/\\evil.test")).toBe("/");
  });

  it.each([null, "", "not a url"])("falls back to the front door for %j", (referer) => {
    expect(returnPath(referer)).toBe("/");
  });
});
