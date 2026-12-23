import "server-only";
import { notFound } from "next/navigation";
import { env } from "@/lib/env";
/** Local tools only. Every page and every action here calls this first. */
export function devOnly() { if (!["development", "test"].includes(env.APP_ENV)) notFound(); }
