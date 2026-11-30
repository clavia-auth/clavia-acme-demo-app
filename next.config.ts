import type { NextConfig } from "next";

const config: NextConfig = {
  // ioredis is a Node.js client: loaded as it is, not bundled.
  serverExternalPackages: ["ioredis"],
  // The demo is served at https://app.acme.test by Caddy; Next's dev server must accept that origin.
  allowedDevOrigins: ["app.acme.test"],
};

export default config;
