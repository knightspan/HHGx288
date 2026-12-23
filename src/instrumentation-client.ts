import { initBotId } from "botid/client/core";

/* Vercel's bot check adds a proof to these requests, and adapters/bots.ts reads it. Every page whose form calls mustBeHuman() must be listed here. */
if (process.env.NEXT_PUBLIC_BOT_CHECK === "vercel") initBotId({ protect: ["/events/*/apply", "/partners", "/signin"].map((path) => ({ path, method: "POST" })) });
