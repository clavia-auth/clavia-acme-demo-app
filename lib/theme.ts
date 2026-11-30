/**
 * The reader's choice of light or dark, kept in a cookie so the server renders the right one at once: no script,
 * no flash. "system" is no cookie at all, and the operating system's setting decides.
 */
export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

export const THEME_COOKIE = "acme_theme";

/** Kept a year: a preference, not a session. */
export const THEME_MAX_AGE = 60 * 60 * 24 * 365;

export const THEME_LABELS: Record<Theme, string> = {
  system: "System",
  light: "Light",
  dark: "Dark",
};

/** A theme this version knows, or "system" for anything else: a cookie or a form is never trusted as it comes. */
export function parseTheme(value: unknown): Theme {
  return THEMES.includes(value as Theme) ? (value as Theme) : "system";
}

/**
 * Where to send the reader back to after choosing: the path of the page they chose on, from the Referer, and never
 * anywhere else. Only the path is kept, so no other origin can be named, and no query, so a refusal shown once is
 * not shown again. `//host` would be another origin to a browser, so it is refused too.
 */
export function returnPath(referer: string | null): string {
  if (!referer) return "/";
  let path: string;
  try {
    path = new URL(referer).pathname;
  } catch {
    return "/";
  }

  return path.startsWith("/") && !path.startsWith("//") && !path.startsWith("/\\") ? path : "/";
}
