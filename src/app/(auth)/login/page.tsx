import { Check } from "lucide-react";
import type { Metadata } from "next";
import { LoginForm } from "@/components/login-form";
import { LogoMark } from "@/components/logo-mark";

export const metadata: Metadata = { title: "Sign in" };

// What a first-time visitor should know before signing in. Each line is a
// product rule from CLAUDE.md, so it must stay true.
const POINTS = [
  "Only public posts, through the official API",
  "Sensitive posts are flagged, some are never contacted",
  "Nothing is ever sent automatically",
];

export default function LoginPage() {
  return (
    <main className="motion-safe:animate-page-in flex flex-1 flex-wrap">
      {/* The brand panel. On a phone only the logo above the form is shown. */}
      <section className="bg-brand-panel text-primary-foreground hidden flex-[1_1_420px] flex-col justify-between gap-10 p-14 md:flex">
        <div className="flex items-center gap-2.5 text-base font-semibold">
          <LogoMark large />
          Outreach Agent
        </div>
        <div className="flex max-w-110 flex-col gap-5">
          {/* Not a heading: this panel is hidden on a phone, and "Sign in" is the
              page's h1 on every screen. */}
          <p className="text-4xl leading-[1.15] font-semibold tracking-[-0.02em]">
            Find the moments that matter, and reply like a person.
          </p>
          <p className="text-brand-panel-text text-[15px]">
            Search public Bluesky posts about life events. The AI suggests a
            reply, and a person reviews every message before anything is sent.
          </p>
          <ul className="text-brand-panel-text flex flex-col gap-2.5">
            {POINTS.map((point) => (
              <li key={point} className="flex items-center gap-2.5">
                <Check
                  aria-hidden="true"
                  strokeWidth={2.5}
                  className="text-brand-panel-muted size-4 shrink-0"
                />
                {point}
              </li>
            ))}
          </ul>
        </div>
        <span className="text-brand-panel-muted text-[13px]">Demo build</span>
      </section>

      <section className="flex flex-[1_1_420px] flex-col items-center justify-center gap-6 px-6 py-12">
        <div className="flex items-center gap-2.5 text-base font-semibold md:hidden">
          <LogoMark large />
          Outreach Agent
        </div>
        <div className="bg-card shadow-login flex w-full max-w-95 flex-col gap-5 rounded-2xl border p-8">
          <div>
            <h1 className="text-[22px] font-semibold tracking-[-0.01em]">
              Sign in
            </h1>
            <p className="text-muted-foreground mt-1">
              Use the demo account you were given.
            </p>
          </div>
          <LoginForm />
        </div>
      </section>
    </main>
  );
}
