import { describe, expect, it } from "vitest";

import { CAST, signInHref } from "@/lib/cast";

describe("signInHref", () => {
  it("signs anybody in, back to the reports", () => {
    expect(signInHref()).toBe("/auth/sign-in?return_to=/reports");
  });

  it("names the person it signs in, as a hint", () => {
    const url = new URL(signInHref("alice@acme.test"), "https://app.acme.test");

    expect(url.pathname).toBe("/auth/sign-in");
    expect(url.searchParams.get("return_to")).toBe("/reports");
    expect(url.searchParams.get("login_hint")).toBe("alice@acme.test");
  });

  it("gives every person of the cast a link of their own", () => {
    const hrefs = new Set(CAST.map((person) => signInHref(person.email)));

    expect(hrefs.size).toBe(CAST.length);
  });
});
