// Settings for the Prisma CLI (migrate, generate, studio). The app does not use this file.
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "prisma/config";

// Prisma 7 does not read .env by itself. Vercel has no .env file, so only load it if present.
if (existsSync(".env")) {
  process.loadEnvFile(".env");
}

// Adds the TLS settings for the CLI to the URL. Done here and not in .env, so the
// rule is in Git and cannot be forgotten.
function withTls(connectionString: string | undefined) {
  if (!connectionString) return undefined;
  const url = new URL(connectionString);
  url.searchParams.set("sslmode", "require");
  // KNOWN WEAKNESS, CLI only: encrypted, but the server is NOT verified.
  // With "strict", the CLI on macOS rejected Supabase's real certificate (P1011),
  // probably because of Apple's certificate rules (not tested). So run migrations
  // only from a trusted network. The app (src/lib/prisma.ts) does verify.
  url.searchParams.set("sslaccept", "accept_invalid_certs");
  // Has no protective effect while invalid certificates are accepted.
  url.searchParams.set("sslcert", resolve("prisma/supabase-ca.crt"));
  return url.toString();
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Migrations need a session connection, not the transaction pooler the app uses.
    // Plain process.env (not Prisma's env() helper) so "prisma generate" also works without it.
    url: withTls(process.env.DIRECT_URL),
  },
});
