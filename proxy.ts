// A browser without a session cookie is sent to sign in. A shortcut only: every page still asks for its session.
import { clavia } from "@/lib/clavia";

// The theme switch too: a visitor without a session chooses light or dark like anybody else. And the model
// explorer, a sandbox that needs no session and no token, with its test file.
export const proxy = clavia.proxy({ public: [/^\/$/, /^\/theme$/, /^\/model(\/.*)?$/] });
// Next's own assets (the fonts among them, self-hosted under /_next/static) are never sent to sign in.
export const config = { matcher: ["/((?!_next/|favicon.ico).*)"] };
