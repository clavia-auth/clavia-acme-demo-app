// The application's Clavia: one per process, shared by its routes, its server components and its proxy.
// The issuer, client, secret, origin and session key come from the environment (.env.example).

import { redisAttemptStore, redisReplayCache, redisSessionStore } from "@clavia-auth/core/redis";
import { createClavia } from "@clavia-auth/next";
import { Redis } from "ioredis";

// Connected at the first command, not when `next build` loads this module.
const redis = new Redis(process.env.REDIS_URL ?? "redis://127.0.0.1:6379", { lazyConnect: true });

export const clavia = createClavia({
  sessions: redisSessionStore(redis),
  attempts: redisAttemptStore(redis),
  // Back-channel logout tokens, each accepted once, on the Redis every process shares.
  replayCache: redisReplayCache(redis),
  // The one API the access token is for, and what to ask of it.
  ...(process.env.CLAVIA_AUDIENCE ? { audience: process.env.CLAVIA_AUDIENCE } : {}),
  ...(process.env.CLAVIA_SCOPES ? { scopes: process.env.CLAVIA_SCOPES.split(" ") } : {}),
});
