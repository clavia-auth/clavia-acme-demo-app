// A browser without a session cookie is sent to sign in. A shortcut only: every page still asks for its session.
import { clavia } from "@/lib/clavia";

export const proxy = clavia.proxy({ public: [/^\/$/] });
export const config = { matcher: ["/((?!_next/|favicon.ico).*)"] };
