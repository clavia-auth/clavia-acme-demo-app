import { cookies } from "next/headers";
import type { ReactNode } from "react";

import Masthead from "./masthead";
import "./globals.css";

import { THEME_COOKIE, parseTheme } from "@/lib/theme";

// The masthead reads the session cookie, so no route is prerendered — and `next build`, which has none of the
// settings, never calls the SDK.
export const dynamic = "force-dynamic";

export const metadata = {
  title: "Acme Expenses",
  description: "A demo of Clavia: sign in, roles, authorization.",
};

export default async function Layout({ children }: { children: ReactNode }) {
  // Rendered on the server from the cookie, so the first paint is already in the chosen theme.
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);

  return (
    <html lang="en" data-theme={theme === "system" ? undefined : theme}>
      <body>
        <Masthead theme={theme} />
        <main className="page">{children}</main>
      </body>
    </html>
  );
}
