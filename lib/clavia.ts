// The application's Clavia: one per process, shared by its routes, its server components and its proxy.
// The issuer, client, secret, origin and session key come from the environment (.env.example).

import { redisAttemptStore, redisReplayCache, redisSessionStore } from "@clavia-auth/core/redis";
import { createClavia } from "@clavia-auth/next";
import { Redis } from "ioredis";

// Connected at the first command, not when `next build` loads this module.
const redis = new Redis(process.env.REDIS_URL ?? "redis://127.0.0.1:6379", { lazyConnect: true });

/** Every error in a `cause` chain as `name: message (code)`, so a `fetch failed` shows its TLS or network reason. */
function causeChain(error: Error): string[] {
  const chain: string[] = [];
  for (
    let cause: unknown = error.cause;
    cause instanceof Error && chain.length < 5;
    cause = cause.cause
  ) {
    const code = "code" in cause && typeof cause.code === "string" ? ` (${cause.code})` : "";
    chain.push(`${cause.name}: ${cause.message}${code}`);
  }
  return chain;
}

export const clavia = createClavia({
  sessions: redisSessionStore(redis),
  attempts: redisAttemptStore(redis),
  // Back-channel logout tokens, each accepted once, on the Redis every process shares.
  replayCache: redisReplayCache(redis),
  // The page says no more than "Sign-in failed." (an issuer's words never reach a page); the server log says why.
  signInFailed: (error) => {
    console.error("[clavia] sign-in refused", {
      reason: error.reason,
      code: error.code,
      causes: causeChain(error),
    });
    return new Response("Sign-in failed.", {
      status: error.status,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  },
  // The one API the access token is for, and what to ask of it.
  ...(process.env.CLAVIA_AUDIENCE ? { audience: process.env.CLAVIA_AUDIENCE } : {}),
  ...(process.env.CLAVIA_SCOPES ? { scopes: process.env.CLAVIA_SCOPES.split(" ") } : {}),
});
