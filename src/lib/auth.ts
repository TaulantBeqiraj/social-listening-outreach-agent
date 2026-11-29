import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

// Call this in every protected page, server action and route handler.
// cache() lets the layout and the page share one check per request.
export const requireUser = cache(async () => {
  const supabase = await createClient();
  // getClaims() verifies the token. Never trust getSession() on the server:
  // it only reads the cookie.
  const { data } = await supabase.auth.getClaims();

  if (!data) {
    redirect("/login");
  }

  return { id: data.claims.sub, email: data.claims.email };
});
