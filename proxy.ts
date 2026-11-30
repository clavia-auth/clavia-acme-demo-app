// A browser without a session cookie is sent to sign in. A shortcut only: every page still asks for its session.
import { clavia } from "@/lib/clavia";

export const proxy = clavia.proxy({ public: [/^\/$/] });
// The fonts are public files the sign-in page itself needs: sending them to sign in would strip the
// typeface from the one page a visitor without a session sees.
export const config = { matcher: ["/((?!_next/|fonts/|favicon.ico).*)"] };
