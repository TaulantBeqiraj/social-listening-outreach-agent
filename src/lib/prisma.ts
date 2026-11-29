import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

function createPrismaClient() {
  const adapter = new PrismaPg({
    // The pooled connection: serverless functions open many short-lived connections.
    // Do not add "sslmode" to this URL: it would replace the ssl settings below.
    connectionString: process.env.DATABASE_URL,
    // Supabase signs its database certificate with its own authority, which Node does
    // not know. We give Node that public certificate so it can verify the server.
    ssl: {
      ca: readFileSync(
        join(process.cwd(), "prisma", "supabase-ca.crt"),
        "utf8",
      ),
      rejectUnauthorized: true,
    },
    // The default is no timeout, so an unreachable database would hang the request.
    connectionTimeoutMillis: 5_000,
  });
  return new PrismaClient({ adapter });
}

// In development every hot reload runs this file again. Keeping the client on
// globalThis stops each reload from opening another set of connections.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
