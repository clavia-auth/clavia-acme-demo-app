import type { ReactNode } from "react";

import Masthead from "./masthead";
import "./globals.css";

// The masthead reads the session cookie, so no route is prerendered — and `next build`, which has none of the
// settings, never calls the SDK.
export const dynamic = "force-dynamic";

export const metadata = {
  title: "Acme Expenses",
  description: "A demo of Clavia: sign in, roles, authorization.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Masthead />
        <main className="page">{children}</main>
      </body>
    </html>
  );
}
