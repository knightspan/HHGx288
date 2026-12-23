import "server-only";
import { notFound } from "next/navigation";
import { isLocalCopy } from "@/lib/env";
/** Local tools only. Every page and every action here calls this first. */
export function devOnly() { if (!isLocalCopy) notFound(); }
