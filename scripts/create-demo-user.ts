// Creates the demo login. Run once: npx tsx --env-file=.env scripts/create-demo-user.ts
import { createClient } from "@supabase/supabase-js";

function readEnv(name: string) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing ${name} in .env`);
  }
  return value;
}

async function main() {
  process.loadEnvFile();

  // The secret key has full access to the project, so it is only used in scripts.
  const supabase = createClient(
    readEnv("NEXT_PUBLIC_SUPABASE_URL"),
    readEnv("SUPABASE_SECRET_KEY"),
    { auth: { autoRefreshToken: false, persistSession: false } },
  );

  const { error } = await supabase.auth.admin.createUser({
    email: readEnv("DEMO_USER_EMAIL"),
    password: readEnv("DEMO_USER_PASSWORD"),
    // No confirmation email: the account can sign in right away.
    email_confirm: true,
  });

  if (error?.code === "email_exists") {
    console.log("The demo user already exists. Its password was not changed.");
  } else if (error) {
    console.error("Failed:", error.status, error.code, error.message);
    process.exitCode = 1;
  } else {
    console.log("Demo user created.");
  }
}

main();
