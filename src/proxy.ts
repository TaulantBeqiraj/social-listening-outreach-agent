import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Only keeps the session fresh. It does not block anyone: requireUser() in
// src/lib/auth.ts is the one place that decides who may see a page.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          // The new cookies go on the request, so this page render sees them,
          // and on the response, so the browser stores them.
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          // No-cache headers: a cached response could give one user's session to another.
          Object.entries(headers).forEach(([key, value]) =>
            response.headers.set(key, value),
          );
        },
      },
    },
  );

  // This call is what refreshes an expiring session. Do not remove it.
  await supabase.auth.getClaims();

  return response;
}

export const config = {
  // Everything except static files, which need no session.
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
