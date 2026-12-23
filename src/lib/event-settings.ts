import { z } from "zod";

/* Everything that differs between events lives here, so a new event never needs new code. */
export const eventSettings = z.object({
  entry: z.enum(["rsvp", "application"]).default("rsvp"),
  approvalAfterNoShows: z.coerce.number().int().min(1).max(10).default(2),
  waitlistOfferHours: z.coerce.number().int().min(1).max(168).default(24),
  confirmWithinHours: z.coerce.number().int().min(1).max(336).default(72),
  demoSlots: z.coerce.number().int().min(0).max(30).default(0),
  teams: z.boolean().default(false),
  teamSize: z.coerce.number().int().min(1).max(6).default(3),
  judging: z.boolean().default(false),
  judgesPerProject: z.coerce.number().int().min(1).max(9).default(3),
  finalists: z.coerce.number().int().min(1).max(20).default(8),
  demoMinutes: z.coerce.number().min(1).max(15).default(4),
  overnight: z.boolean().default(false),
  doubles: z.boolean().default(false),
  openTables: z.boolean().default(true),
  certificates: z.boolean().default(true),
  /* Wording of the sign-up questions. Empty means the standard question. */
  askBuilding: z.string().trim().max(120).default(""),
  askBuild: z.string().trim().max(120).default(""),
  askHard: z.string().trim().max(120).default(""),
  askShip: z.string().trim().max(120).default(""),
});
export type EventSettings = z.infer<typeof eventSettings>;

export const settingsFor = (type: "meetup" | "hackathon" | "house"): EventSettings =>
  eventSettings.parse(
    type === "meetup"
      ? { demoSlots: 5, doubles: true }
      : type === "hackathon"
        ? { teams: true, judging: true }
        : { entry: "application", teams: true, judging: true, overnight: true, doubles: true },
  );
