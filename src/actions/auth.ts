"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const credentialsSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});

export type SignInState = { error: string; email: string };

// The only server action without requireUser(): the person is not signed in yet.
export async function signIn(
  _previousState: SignInState,
  formData: FormData,
): Promise<SignInState> {
  // Sent back with an error so the form can keep what was typed.
  const email = String(formData.get("email") ?? "");

  const credentials = credentialsSchema.safeParse(Object.fromEntries(formData));
  if (!credentials.success) {
    return { error: "Enter a valid email and a password.", email };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(credentials.data);

  if (error) {
    // Same message for an unknown email and a wrong password, so nobody can
    // find out which accounts exist.
    if (error.code === "invalid_credentials") {
      return { error: "Wrong email or password.", email };
    }
    if (error.status === 429) {
      return {
        error: "Too many attempts. Wait a minute and try again.",
        email,
      };
    }
    console.error("Sign-in failed:", error.status, error.code);
    return { error: "Could not sign in. Please try again.", email };
  }

  redirect("/");
}

export async function signOut() {
  await requireUser();

  const supabase = await createClient();
  // "local" ends only this browser's session. The default would also sign out
  // everyone else who is using the same demo login.
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) {
    console.error("Sign-out failed:", error.status, error.code);
  }

  redirect("/login");
}
