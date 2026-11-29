import { prisma } from "@/lib/prisma";

// Free Supabase projects pause after about a week of low activity. A daily Vercel
// cron (vercel.json) calls this route, which runs one tiny query to count as activity.
//
// No requireUser() here: the cron has no signed-in user. CRON_SECRET protects the
// route instead, and Vercel sends it in the Authorization header.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  // Without the "!secret" check, an unset variable would accept "Bearer undefined".
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ ok: false }, { status: 401 });
  }

  try {
    // Only the activity matters, so the result is not used. An empty table is fine.
    await prisma.search.findFirst({ select: { id: true } });
    return Response.json({ ok: true });
  } catch (error) {
    // The details go to the Vercel logs only, never into the response.
    console.error("Keep-alive query failed", error);
    return Response.json({ ok: false }, { status: 500 });
  }
}
