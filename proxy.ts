// A browser without a session cookie is sent to sign in. A shortcut only: every page still asks for its session.
import { clavia } from "@/lib/clavia";

// The theme switch too: a visitor without a session chooses light or dark like anybody else.
export const proxy = clavia.proxy({ public: [/^\/$/, /^\/theme$/] });
// Next's own assets (the fonts among them, self-hosted under /_next/static) are never sent to sign in.
export const config = { matcher: ["/((?!_next/|favicon.ico).*)"] };
