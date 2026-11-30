// The theme switch's one endpoint: a plain form posts here, the choice goes in a cookie, and the reader goes back to
// the page they were on. Public, so a visitor without a session can choose too.
import { NextResponse, type NextRequest } from "next/server";

import { THEME_COOKIE, THEME_MAX_AGE, parseTheme, returnPath } from "@/lib/theme";

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const theme = parseTheme(form.get("theme"));

  // A relative Location: behind the proxy this server does not know the origin the browser used.
  const response = new NextResponse(null, {
    status: 303,
    headers: { Location: returnPath(request.headers.get("referer")) },
  });
  if (theme === "system") {
    response.cookies.delete(THEME_COOKIE);
  } else {
    response.cookies.set(THEME_COOKIE, theme, {
      path: "/",
      maxAge: THEME_MAX_AGE,
      sameSite: "lax",
      secure: true,
      httpOnly: true,
    });
  }

  return response;
}
