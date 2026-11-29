import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

// Used for login only; all data goes through Prisma. Create a new client for every
// request, because it reads that request's cookies.
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Server Components cannot write cookies. This is safe to ignore
            // because src/proxy.ts refreshes the session before they render.
          }
        },
      },
    },
  );
}
