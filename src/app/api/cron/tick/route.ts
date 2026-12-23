import { env, isProduction } from "@/lib/env";
import { sameText } from "@/lib/tokens";
import { tick } from "@/lib/services/jobs";
export const maxDuration = 60;
async function handle(req: Request) {
  const given = req.headers.get("authorization") ?? "";
  if (env.CRON_SECRET ? !sameText(given, `Bearer ${env.CRON_SECRET}`) : isProduction) return new Response("Not allowed", { status: 401 });
  return Response.json(await tick());
}
export { handle as GET, handle as POST };
