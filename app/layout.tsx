import type { ReactNode } from "react";

export const metadata = {
  title: "Acme Expenses",
  description: "A demo of Clavia: sign in, roles, authorization.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body
        style={{
          fontFamily: "system-ui, sans-serif",
          margin: "0 auto",
          maxWidth: 720,
          padding: "2rem 1rem",
        }}
      >
        {children}
      </body>
    </html>
  );
}
