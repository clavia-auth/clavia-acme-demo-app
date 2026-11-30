import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import { cookies } from "next/headers";
import type { ReactNode } from "react";

import Masthead from "./masthead";
import "./globals.css";

import { THEME_COOKIE, parseTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

// The masthead reads the session cookie, so no route is prerendered — and `next build`, which has none of the
// settings, never calls the SDK.
export const dynamic = "force-dynamic";

export const metadata = {
  title: "Acme Expenses",
  description: "A demo of Clavia: sign in, roles, authorization.",
};

export default async function Layout({ children }: { children: ReactNode }) {
  // Rendered on the server from the cookie, so the first paint is already in the chosen theme. "system" sets no
  // class, and the stylesheet follows prefers-color-scheme.
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);

  return (
    <html
      lang="en"
      className={cn(theme !== "system" && theme, GeistSans.variable, GeistMono.variable)}
    >
      <body className="min-h-svh">
        <Masthead theme={theme} />
        <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12">{children}</main>
      </body>
    </html>
  );
}
