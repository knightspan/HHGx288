import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { EventSettings } from "../lib/event-settings";

/* Conventions: UUID keys, timestamptz in UTC, money in integer paise.
   Row-level security lives in drizzle/0001_security.sql, next to the functions it uses. */

const id = () => uuid("id").primaryKey().defaultRandom();
const at = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => at("created_at").notNull().defaultNow();
const updatedAt = () => at("updated_at").notNull().defaultNow();
const oneOf = (column: AnyPgColumn, values: readonly string[]) =>
  sql`${column} in (${sql.raw(values.map((v) => `'${v}'`).join(","))})`;

export const EVENT_TYPES = ["meetup", "hackathon", "house"] as const;
export const EVENT_STATUSES = ["draft", "announced", "open", "closed", "live", "ended", "archived", "cancelled"] as const;
export const ROLES = ["organiser", "volunteer", "reviewer", "judge", "mentor", "safety"] as const;
export const REGISTRATION_STATUSES = ["pending", "confirmed", "waitlisted", "offered", "cancelled", "declined", "checked_in", "no_show"] as const;
export const APPLICATION_STATUSES = [
  "draft", "submitted", "in_review", "accepted", "waitlisted", "declined",
  "confirmed", "expired", "withdrawn", "checked_in", "no_show", "cancelled",
] as const;
export const PARTNER_STAGES = ["lead", "contacted", "proposal", "committed", "paid", "lost"] as const;
export const FOOD_CHOICES = ["veg", "nonveg", "vegan", "jain", "egg"] as const;

/* ---------- People ---------- */

export const profiles = pgTable("profiles", {
  id: id(),
  authUserId: uuid("auth_user_id").unique(),
  email: text("email").notNull(),
  emailVerifiedAt: at("email_verified_at"),
  name: text("name").notNull().default(""),
  phone: text("phone"),
  city: text("city"),
  handle: text("handle").unique(),
  bio: text("bio"),
  link: text("link"),
  isPublic: boolean("is_public").notNull().default(false),
  isAdmin: boolean("is_admin").notNull().default(false),
  marketingOptIn: boolean("marketing_opt_in").notNull().default(false),
  noShowCount: integer("no_show_count").notNull().default(0),
  mergedInto: uuid("merged_into"),
  deletedAt: at("deleted_at"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  uniqueIndex("profiles_email_key").on(sql`lower(${t.email})`),
  check("profiles_handle_shape", sql`${t.handle} is null or ${t.handle} ~ '^[a-z0-9-]{3,30}$'`),
]);

export const profileSkills = pgTable("profile_skills", {
  profileId: uuid("profile_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  skill: text("skill").notNull(),
}, (t) => [primaryKey({ columns: [t.profileId, t.skill] })]);

export const consents = pgTable("consents", {
  id: id(),
  profileId: uuid("profile_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  version: text("version").notNull(),
  granted: boolean("granted").notNull(),
  partnerId: uuid("partner_id"),
  eventId: uuid("event_id"),
  createdAt: createdAt(),
}, (t) => [index("consents_profile_idx").on(t.profileId)]);

/* Sessions and links. Only hashes are stored: a leaked table opens nothing. */
export const accessTokens = pgTable("access_tokens", {
  id: id(),
  tokenHash: text("token_hash").notNull().unique(),
  /* session: browser cookie. pass: reusable link in email. login: one-use sign-in link. crew: event helper link. */
  kind: text("kind").notNull(),
  mode: text("mode").notNull().default("member"),
  profileId: uuid("profile_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  eventId: uuid("event_id").references((): AnyPgColumn => events.id, { onDelete: "cascade" }),
  verified: boolean("verified").notNull().default(false),
  label: text("label"),
  expiresAt: at("expires_at").notNull(),
  usedAt: at("used_at"),
  revokedAt: at("revoked_at"),
  createdBy: uuid("created_by"),
  createdAt: createdAt(),
}, (t) => [
  index("access_tokens_profile_idx").on(t.profileId),
  check("access_tokens_kind", oneOf(t.kind, ["session", "pass", "login", "crew"])),
  check("access_tokens_mode", oneOf(t.mode, ["guest", "member", "crew"])),
]);

/* ---------- Events ---------- */

export const events = pgTable("events", {
  id: id(),
  slug: text("slug").notNull().unique(),
  type: text("type", { enum: EVENT_TYPES }).notNull(),
  status: text("status", { enum: EVENT_STATUSES }).notNull().default("draft"),
  title: text("title").notNull(),
  tagline: text("tagline").notNull().default(""),
  pitch: text("pitch").notNull().default(""),
  startsAt: at("starts_at").notNull(),
  endsAt: at("ends_at").notNull(),
  applyOpensAt: at("apply_opens_at"),
  applyClosesAt: at("apply_closes_at"),
  submissionsCloseAt: at("submissions_close_at"),
  venueName: text("venue_name").notNull().default("Two88"),
  venueAddress: text("venue_address").notNull().default("288, Sector 45, Gurugram"),
  capacity: integer("capacity").notNull(),
  depositPaise: integer("deposit_paise").notNull().default(0),
  budgetTargetPaise: integer("budget_target_paise").notNull().default(0),
  resultsPublishedAt: at("results_published_at"),
  settings: jsonb("settings").$type<EventSettings>().notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  check("events_type", oneOf(t.type, EVENT_TYPES)),
  check("events_status", oneOf(t.status, EVENT_STATUSES)),
  check("events_capacity", sql`${t.capacity} > 0`),
  check("events_dates", sql`${t.endsAt} > ${t.startsAt}`),
  check("events_deposit", sql`${t.depositPaise} >= 0`),
]);

const eventId = () => uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" });
const profileId = () => uuid("profile_id").notNull().references(() => profiles.id, { onDelete: "cascade" });

/* Wi-Fi details are kept out of `events` so a public read can never return them. */
export const eventPrivate = pgTable("event_private", {
  eventId: uuid("event_id").primaryKey().references(() => events.id, { onDelete: "cascade" }),
  wifiName: text("wifi_name"),
  wifiPassword: text("wifi_password"),
  helpContacts: text("help_contacts"),
});

export const eventRoles = pgTable("event_roles", {
  id: id(),
  eventId: eventId(),
  profileId: profileId(),
  role: text("role", { enum: ROLES }).notNull(),
  grantedBy: uuid("granted_by"),
  createdAt: createdAt(),
}, (t) => [unique("event_roles_once").on(t.eventId, t.profileId, t.role), check("event_roles_role", oneOf(t.role, ROLES))]);

export const tracks = pgTable("tracks", {
  id: id(), eventId: eventId(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  sort: integer("sort").notNull().default(0),
});

export const sessions = pgTable("sessions", {
  id: id(), eventId: eventId(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  startsAt: at("starts_at").notNull(),
  endsAt: at("ends_at"),
  room: text("room"),
  speaker: text("speaker"),
  trackId: uuid("track_id").references(() => tracks.id, { onDelete: "set null" }),
  highlight: boolean("highlight").notNull().default(true),
});

export const partners = pgTable("partners", {
  id: id(),
  name: text("name").notNull(),
  website: text("website"),
  logoUrl: text("logo_url"),
  isPublic: boolean("is_public").notNull().default(false),
  notes: text("notes"),
  createdAt: createdAt(),
});

export const challenges = pgTable("challenges", {
  id: id(), eventId: eventId(),
  partnerId: uuid("partner_id").references(() => partners.id, { onDelete: "set null" }),
  trackId: uuid("track_id").references(() => tracks.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  brief: text("brief").notNull().default(""),
  prize: text("prize"),
});

export const eventPeople = pgTable("event_people", {
  id: id(), eventId: eventId(),
  profileId: uuid("profile_id").references(() => profiles.id, { onDelete: "set null" }),
  kind: text("kind").notNull(),
  name: text("name").notNull(),
  title: text("title").notNull().default(""),
  photoUrl: text("photo_url"),
  link: text("link"),
  sort: integer("sort").notNull().default(0),
}, (t) => [check("event_people_kind", oneOf(t.kind, ["speaker", "mentor", "judge"]))]);

export const faqs = pgTable("faqs", {
  id: id(),
  eventId: uuid("event_id").references(() => events.id, { onDelete: "cascade" }),
  question: text("question").notNull(),
  answer: text("answer").notNull(),
  sort: integer("sort").notNull().default(0),
});

export const announcements = pgTable("announcements", {
  id: id(), eventId: eventId(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  audience: text("audience").notNull().default("everyone"),
  byEmail: boolean("by_email").notNull().default(false),
  createdBy: uuid("created_by"),
  createdAt: createdAt(),
}, (t) => [check("announcements_audience", oneOf(t.audience, ["everyone", "checked_in", "confirmed", "waitlisted", "crew"]))]);

/* ---------- Entry ---------- */

export const registrations = pgTable("registrations", {
  id: id(), eventId: eventId(), profileId: profileId(),
  status: text("status", { enum: REGISTRATION_STATUSES }).notNull(),
  building: text("building").notNull().default(""),
  isMinor: boolean("is_minor").notNull().default(false),
  guardianConsentReceived: boolean("guardian_consent_received").notNull().default(false),
  waitlistedAt: at("waitlisted_at"),
  cancelledAt: at("cancelled_at"),
  reminded3dAt: at("reminded_3d_at"),
  reminded3hAt: at("reminded_3h_at"),
  feedbackSentAt: at("feedback_sent_at"),
  createdAt: createdAt(), updatedAt: updatedAt(),
}, (t) => [
  unique("registrations_one_per_event").on(t.eventId, t.profileId),
  index("registrations_event_status_idx").on(t.eventId, t.status),
  check("registrations_status", oneOf(t.status, REGISTRATION_STATUSES)),
]);

export const tickets = pgTable("tickets", {
  id: id(), eventId: eventId(), profileId: profileId(),
  registrationId: uuid("registration_id").notNull().unique().references(() => registrations.id, { onDelete: "cascade" }),
  kind: text("kind").notNull().default("builder"),
  /* Random value printed in the QR. It is a bearer code, so the door list ships only its hash. */
  code: text("code").notNull().unique(),
  codeHash: text("code_hash").notNull().unique(),
  voidedAt: at("voided_at"),
  createdAt: createdAt(),
});

export const checkIns = pgTable("check_ins", {
  id: id(), eventId: eventId(),
  ticketId: uuid("ticket_id").notNull().references(() => tickets.id, { onDelete: "cascade" }),
  clientId: uuid("client_id").notNull().unique(),
  scannedAt: at("scanned_at").notNull(),
  device: text("device"),
  byProfileId: uuid("by_profile_id"),
  createdAt: createdAt(),
}, (t) => [unique("check_ins_one_per_ticket").on(t.ticketId)]);

export const checkInConflicts = pgTable("check_in_conflicts", {
  id: id(), eventId: eventId(),
  ticketId: uuid("ticket_id"),
  clientId: uuid("client_id").notNull().unique(),
  reason: text("reason").notNull(),
  device: text("device"),
  scannedAt: at("scanned_at").notNull(),
  resolvedAt: at("resolved_at"),
  createdAt: createdAt(),
});

export const waitlistOffers = pgTable("waitlist_offers", {
  id: id(), eventId: eventId(),
  registrationId: uuid("registration_id").notNull().references(() => registrations.id, { onDelete: "cascade" }),
  expiresAt: at("expires_at").notNull(),
  outcome: text("outcome"),
  createdAt: createdAt(),
}, (t) => [
  uniqueIndex("waitlist_offers_one_open").on(t.registrationId).where(sql`${t.outcome} is null`),
  check("waitlist_offers_outcome", sql`${t.outcome} is null or ${t.outcome} in ('accepted','declined','expired')`),
]);

export const demoProposals = pgTable("demo_proposals", {
  id: id(), eventId: eventId(), profileId: profileId(),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  link: text("link"),
  status: text("status").notNull().default("proposed"),
  slot: integer("slot"),
  createdAt: createdAt(),
}, (t) => [
  unique("demo_proposals_one").on(t.eventId, t.profileId),
  unique("demo_proposals_slot").on(t.eventId, t.slot),
  check("demo_proposals_status", oneOf(t.status, ["proposed", "picked", "declined"])),
]);

/* ---------- Applications ---------- */

export const applications = pgTable("applications", {
  id: id(), eventId: eventId(), profileId: profileId(),
  status: text("status", { enum: APPLICATION_STATUSES }).notNull().default("draft"),
  buildLink: text("build_link").notNull().default(""),
  hardPart: text("hard_part").notNull().default(""),
  willShip: text("will_ship").notNull().default(""),
  teammates: text("teammates").notNull().default(""),
  city: text("city").notNull().default(""),
  needsBed: boolean("needs_bed").notNull().default(false),
  needsWaiver: boolean("needs_waiver").notNull().default(false),
  isAdult: boolean("is_adult").notNull().default(false),
  waiverGranted: boolean("waiver_granted").notNull().default(false),
  confirmBy: at("confirm_by"),
  submittedAt: at("submitted_at"),
  decidedAt: at("decided_at"),
  depositRemindedAt: at("deposit_reminded_at"),
  createdAt: createdAt(), updatedAt: updatedAt(),
}, (t) => [
  unique("applications_one_per_event").on(t.eventId, t.profileId),
  index("applications_event_status_idx").on(t.eventId, t.status),
  check("applications_status", oneOf(t.status, APPLICATION_STATUSES)),
  check("applications_adult", sql`${t.status} = 'draft' or ${t.isAdult}`),
]);

export const applicationReviews = pgTable("application_reviews", {
  id: id(),
  applicationId: uuid("application_id").notNull().references(() => applications.id, { onDelete: "cascade" }),
  reviewerId: uuid("reviewer_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  works: integer("works"), hard: integer("hard"), realistic: integer("realistic"),
  note: text("note").notNull().default(""),
  tags: text("tags").notNull().default(""),
  isTieBreak: boolean("is_tie_break").notNull().default(false),
  submittedAt: at("submitted_at"),
  createdAt: createdAt(),
}, (t) => [
  unique("application_reviews_one").on(t.applicationId, t.reviewerId),
  check("application_reviews_range", sql`(${t.works} is null or ${t.works} between 1 and 5) and (${t.hard} is null or ${t.hard} between 1 and 5) and (${t.realistic} is null or ${t.realistic} between 1 and 5)`),
]);

export const applicationDecisions = pgTable("application_decisions", {
  id: id(),
  applicationId: uuid("application_id").notNull().references(() => applications.id, { onDelete: "cascade" }),
  fromStatus: text("from_status").notNull(),
  toStatus: text("to_status").notNull(),
  decidedBy: uuid("decided_by"),
  reason: text("reason"),
  createdAt: createdAt(),
}, (t) => [index("application_decisions_app_idx").on(t.applicationId)]);

/* ---------- Teams and projects ---------- */

export const teams = pgTable("teams", {
  id: id(), eventId: eventId(),
  name: text("name").notNull(),
  captainId: uuid("captain_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  tableNumber: integer("table_number"),
  createdAt: createdAt(),
}, (t) => [unique("teams_name_per_event").on(t.eventId, t.name), unique("teams_table_per_event").on(t.eventId, t.tableNumber)]);

export const teamMembers = pgTable("team_members", {
  id: id(), eventId: eventId(), profileId: profileId(),
  teamId: uuid("team_id").notNull().references(() => teams.id, { onDelete: "cascade" }),
  createdAt: createdAt(),
}, (t) => [unique("team_members_one_team_per_event").on(t.eventId, t.profileId)]);

export const teamInvites = pgTable("team_invites", {
  id: id(),
  teamId: uuid("team_id").notNull().references(() => teams.id, { onDelete: "cascade" }),
  code: text("code").notNull().unique(),
  revokedAt: at("revoked_at"),
  createdAt: createdAt(),
});

export const teamPosts = pgTable("team_posts", {
  id: id(), eventId: eventId(), profileId: profileId(),
  offers: text("offers").notNull(),
  wants: text("wants").notNull(),
  idea: text("idea").notNull().default(""),
  createdAt: createdAt(),
}, (t) => [unique("team_posts_one").on(t.eventId, t.profileId)]);

export const projects = pgTable("projects", {
  id: id(), eventId: eventId(),
  teamId: uuid("team_id").notNull().unique().references(() => teams.id, { onDelete: "cascade" }),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull().default(""),
  summary: text("summary").notNull().default(""),
  description: text("description").notNull().default(""),
  trackId: uuid("track_id").references(() => tracks.id, { onDelete: "set null" }),
  challengeId: uuid("challenge_id").references(() => challenges.id, { onDelete: "set null" }),
  demoUrl: text("demo_url"), repoUrl: text("repo_url"), videoUrl: text("video_url"),
  existedBefore: text("existed_before").notNull().default(""),
  aiUse: text("ai_use").notNull().default(""),
  wantsStage: boolean("wants_stage").notNull().default(true),
  submittedAt: at("submitted_at"),
  extendedUntil: at("extended_until"),
  demoOrder: integer("demo_order"),
  isFinalist: boolean("is_finalist").notNull().default(false),
  createdAt: createdAt(), updatedAt: updatedAt(),
});

export const projectMedia = pgTable("project_media", {
  id: id(),
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  path: text("path").notNull(),
  alt: text("alt").notNull().default(""),
  width: integer("width").notNull(), height: integer("height").notNull(),
  createdAt: createdAt(),
});

export const pledges = pgTable("pledges", {
  id: id(), eventId: eventId(),
  teamId: uuid("team_id").notNull().unique().references(() => teams.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  kept: boolean("kept"),
  createdAt: createdAt(),
}, (t) => [check("pledges_length", sql`char_length(${t.body}) between 5 and 200`)]);

/* ---------- Judging ---------- */

export const rubricCriteria = pgTable("rubric_criteria", {
  id: id(), eventId: eventId(),
  name: text("name").notNull(),
  hint: text("hint").notNull().default(""),
  weight: integer("weight").notNull(),
  sort: integer("sort").notNull().default(0),
}, (t) => [check("rubric_weight", sql`${t.weight} between 1 and 100`)]);

export const judgeAssignments = pgTable("judge_assignments", {
  id: id(), eventId: eventId(),
  judgeId: uuid("judge_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  note: text("note").notNull().default(""),
  submittedAt: at("submitted_at"),
  createdAt: createdAt(),
}, (t) => [unique("judge_assignments_one").on(t.judgeId, t.projectId)]);

export const judgeConflicts = pgTable("judge_conflicts", {
  id: id(),
  judgeId: uuid("judge_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  createdAt: createdAt(),
}, (t) => [unique("judge_conflicts_one").on(t.judgeId, t.projectId)]);

export const scores = pgTable("scores", {
  id: id(),
  judgeId: uuid("judge_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  criterionId: uuid("criterion_id").notNull().references(() => rubricCriteria.id, { onDelete: "cascade" }),
  value: integer("value").notNull(),
  updatedAt: updatedAt(),
}, (t) => [
  unique("scores_one").on(t.judgeId, t.projectId, t.criterionId),
  check("scores_range", sql`${t.value} between 1 and 5`),
]);

export const awards = pgTable("awards", {
  id: id(), eventId: eventId(),
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  citation: text("citation").notNull().default(""),
  sort: integer("sort").notNull().default(0),
  createdAt: createdAt(),
});

/* ---------- House ---------- */

export const logistics = pgTable("logistics", {
  id: id(), eventId: eventId(), profileId: profileId(),
  arrival: at("arrival"), departure: at("departure"),
  needsBed: boolean("needs_bed").notNull().default(false),
  womenOnlyRoom: boolean("women_only_room").notNull().default(false),
  roommateRequest: text("roommate_request").notNull().default(""),
  food: text("food", { enum: FOOD_CHOICES }).notNull().default("veg"),
  tshirt: text("tshirt").notNull().default(""),
  /* The next three are deleted 30 days after the event. */
  allergies: text("allergies"), accessNeeds: text("access_needs"), emergencyContact: text("emergency_contact"),
  purgedAt: at("purged_at"),
  updatedAt: updatedAt(),
}, (t) => [unique("logistics_one").on(t.eventId, t.profileId), check("logistics_food", oneOf(t.food, FOOD_CHOICES))]);

export const rooms = pgTable("rooms", {
  id: id(), eventId: eventId(),
  name: text("name").notNull(),
  address: text("address").notNull().default(""),
  beds: integer("beds").notNull(),
  womenOnly: boolean("women_only").notNull().default(false),
}, (t) => [check("rooms_beds", sql`${t.beds} > 0`)]);

export const bedAssignments = pgTable("bed_assignments", {
  id: id(), eventId: eventId(), profileId: profileId(),
  roomId: uuid("room_id").notNull().references(() => rooms.id, { onDelete: "cascade" }),
  assignedBy: uuid("assigned_by"),
  createdAt: createdAt(),
}, (t) => [unique("bed_assignments_one").on(t.eventId, t.profileId)]);

export const meals = pgTable("meals", {
  id: id(), eventId: eventId(),
  name: text("name").notNull(),
  servedAt: at("served_at").notNull(),
});

export const mealChecks = pgTable("meal_checks", {
  id: id(), eventId: eventId(),
  mealId: uuid("meal_id").notNull().references(() => meals.id, { onDelete: "cascade" }),
  ticketId: uuid("ticket_id").notNull().references(() => tickets.id, { onDelete: "cascade" }),
  clientId: uuid("client_id").notNull().unique(),
  scannedAt: at("scanned_at").notNull(),
}, (t) => [unique("meal_checks_one").on(t.mealId, t.ticketId)]);

export const progressReviews = pgTable("progress_reviews", {
  id: id(), eventId: eventId(),
  teamId: uuid("team_id").notNull().references(() => teams.id, { onDelete: "cascade" }),
  checkpoint: integer("checkpoint").notNull(),
  mentorId: uuid("mentor_id"),
  status: text("status").notNull(),
  blocker: text("blocker").notNull().default(""),
  note: text("note").notNull().default(""),
  updatedAt: updatedAt(),
}, (t) => [
  unique("progress_reviews_one").on(t.teamId, t.checkpoint),
  check("progress_reviews_status", oneOf(t.status, ["red", "amber", "green"])),
  check("progress_reviews_checkpoint", sql`${t.checkpoint} between 1 and 3`),
]);

export const mentorSlots = pgTable("mentor_slots", {
  id: id(), eventId: eventId(),
  mentorName: text("mentor_name").notNull(),
  topic: text("topic").notNull().default(""),
  startsAt: at("starts_at").notNull(),
  room: text("room").notNull().default(""),
});

export const mentorBookings = pgTable("mentor_bookings", {
  id: id(), eventId: eventId(),
  slotId: uuid("slot_id").notNull().references(() => mentorSlots.id, { onDelete: "cascade" }),
  teamId: uuid("team_id").notNull().references(() => teams.id, { onDelete: "cascade" }),
  question: text("question").notNull().default(""),
  status: text("status").notNull().default("active"),
  createdAt: createdAt(),
}, (t) => [
  uniqueIndex("mentor_bookings_slot_once").on(t.slotId).where(sql`${t.status} <> 'cancelled'`),
  uniqueIndex("mentor_bookings_one_active").on(t.teamId).where(sql`${t.status} = 'active'`),
  check("mentor_bookings_status", oneOf(t.status, ["active", "done", "cancelled"])),
]);

export const doublesEntries = pgTable("doubles_entries", {
  id: id(), eventId: eventId(), profileId: profileId(),
  pair: integer("pair"),
  eliminatedRound: integer("eliminated_round"),
  createdAt: createdAt(),
}, (t) => [unique("doubles_entries_one").on(t.eventId, t.profileId)]);

export const incidents = pgTable("incidents", {
  id: id(), eventId: eventId(),
  reporterId: uuid("reporter_id").references(() => profiles.id, { onDelete: "set null" }),
  kind: text("kind").notNull(),
  location: text("location").notNull().default(""),
  body: text("body").notNull(),
  contactOk: boolean("contact_ok").notNull().default(true),
  status: text("status").notNull().default("new"),
  createdAt: createdAt(),
}, (t) => [
  check("incidents_kind", oneOf(t.kind, ["help", "medical", "conduct", "facility"])),
  check("incidents_status", oneOf(t.status, ["new", "handling", "closed"])),
]);

export const incidentNotes = pgTable("incident_notes", {
  id: id(),
  incidentId: uuid("incident_id").notNull().references(() => incidents.id, { onDelete: "cascade" }),
  authorId: uuid("author_id"),
  body: text("body").notNull(),
  createdAt: createdAt(),
});

export const goNoGoItems = pgTable("go_no_go_items", {
  id: id(), eventId: eventId(),
  key: text("key").notNull(),
  label: text("label").notNull(),
  done: boolean("done").notNull().default(false),
  detail: text("detail").notNull().default(""),
  updatedAt: updatedAt(),
}, (t) => [unique("go_no_go_one").on(t.eventId, t.key)]);

/* People pitch their own table or talk, a habit borrowed from the Chaos Communication Congress. */
export const openTables = pgTable("open_tables", {
  id: id(), eventId: eventId(), profileId: profileId(),
  title: text("title").notNull(),
  spot: text("spot").notNull().default(""),
  startsAt: at("starts_at").notNull(),
  hidden: boolean("hidden").notNull().default(false),
  createdAt: createdAt(),
});

export const crewShifts = pgTable("crew_shifts", {
  id: id(), eventId: eventId(),
  title: text("title").notNull(),
  startsAt: at("starts_at").notNull(),
  endsAt: at("ends_at").notNull(),
  people: integer("people").notNull().default(1),
  briefing: text("briefing").notNull().default(""),
});

export const crewShiftClaims = pgTable("crew_shift_claims", {
  id: id(), profileId: profileId(),
  shiftId: uuid("shift_id").notNull().references(() => crewShifts.id, { onDelete: "cascade" }),
  createdAt: createdAt(),
}, (t) => [unique("crew_shift_claims_one").on(t.shiftId, t.profileId)]);

/* ---------- Money ---------- */

export const payments = pgTable("payments", {
  id: id(), eventId: eventId(), profileId: profileId(),
  applicationId: uuid("application_id").references(() => applications.id, { onDelete: "set null" }),
  provider: text("provider").notNull().default("razorpay"),
  orderId: text("order_id").notNull().unique(),
  paymentId: text("payment_id").unique(),
  amountPaise: integer("amount_paise").notNull(),
  status: text("status").notNull().default("created"),
  paidAt: at("paid_at"),
  note: text("note"),
  createdAt: createdAt(),
}, (t) => [
  check("payments_amount", sql`${t.amountPaise} > 0`),
  check("payments_status", oneOf(t.status, ["created", "paid", "failed", "refund_due", "refunding", "refunded"])),
]);

export const refunds = pgTable("refunds", {
  id: id(),
  paymentId: uuid("payment_id").notNull().unique().references(() => payments.id, { onDelete: "restrict" }),
  refundId: text("refund_id").unique(),
  amountPaise: integer("amount_paise").notNull(),
  status: text("status").notNull().default("requested"),
  approvedBy: uuid("approved_by").notNull(),
  error: text("error"),
  createdAt: createdAt(), updatedAt: updatedAt(),
}, (t) => [check("refunds_status", oneOf(t.status, ["requested", "sent", "processed", "failed"]))]);

export const webhookEvents = pgTable("webhook_events", {
  id: text("id").primaryKey(),
  provider: text("provider").notNull(),
  type: text("type").notNull(),
  receivedAt: at("received_at").notNull().defaultNow(),
});

export const budgetLines = pgTable("budget_lines", {
  id: id(), eventId: eventId(),
  label: text("label").notNull(),
  category: text("category").notNull().default("other"),
  plannedPaise: integer("planned_paise").notNull().default(0),
  actualPaise: integer("actual_paise").notNull().default(0),
  note: text("note").notNull().default(""),
});

/* ---------- Partners ---------- */

export const partnerContacts = pgTable("partner_contacts", {
  id: id(),
  partnerId: uuid("partner_id").notNull().references(() => partners.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  email: text("email"), phone: text("phone"), role: text("role"),
});

export const sponsorships = pgTable("sponsorships", {
  id: id(), eventId: eventId(),
  partnerId: uuid("partner_id").notNull().references(() => partners.id, { onDelete: "cascade" }),
  stage: text("stage", { enum: PARTNER_STAGES }).notNull().default("lead"),
  packageName: text("package_name").notNull().default(""),
  amountPaise: integer("amount_paise").notNull().default(0),
  nextStep: text("next_step").notNull().default(""),
  updatedAt: updatedAt(),
}, (t) => [unique("sponsorships_one").on(t.eventId, t.partnerId), check("sponsorships_stage", oneOf(t.stage, PARTNER_STAGES))]);

export const deliverables = pgTable("deliverables", {
  id: id(),
  sponsorshipId: uuid("sponsorship_id").notNull().references(() => sponsorships.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  dueOn: date("due_on"),
  done: boolean("done").notNull().default(false),
});

export const partnerEnquiries = pgTable("partner_enquiries", {
  id: id(),
  company: text("company").notNull(), name: text("name").notNull(), email: text("email").notNull(),
  packageName: text("package_name").notNull().default(""),
  message: text("message").notNull(),
  handledAt: at("handled_at"),
  createdAt: createdAt(),
});

/* ---------- System ---------- */

export const emailTemplates = pgTable("email_templates", {
  id: id(),
  eventId: uuid("event_id").references(() => events.id, { onDelete: "cascade" }),
  key: text("key").notNull(),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  updatedAt: updatedAt(),
}, (t) => [unique("email_templates_one").on(t.eventId, t.key).nullsNotDistinct()]);

export const emailLog = pgTable("email_log", {
  id: id(),
  eventId: uuid("event_id").references(() => events.id, { onDelete: "set null" }),
  profileId: uuid("profile_id").references(() => profiles.id, { onDelete: "set null" }),
  toEmail: text("to_email").notNull(),
  template: text("template").notNull(),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  actionLabel: text("action_label"), actionUrl: text("action_url"), unsubscribeUrl: text("unsubscribe_url"),
  category: text("category").notNull().default("essential"),
  status: text("status").notNull().default("queued"),
  sendAt: at("send_at").notNull().defaultNow(),
  attempts: integer("attempts").notNull().default(0),
  providerId: text("provider_id"),
  error: text("error"),
  dedupeKey: text("dedupe_key").unique(),
  sentAt: at("sent_at"),
  createdAt: createdAt(),
}, (t) => [
  index("email_log_queue_idx").on(t.status, t.sendAt),
  check("email_log_status", oneOf(t.status, ["queued", "sending", "sent", "captured", "delivered", "bounced", "failed"])),
  check("email_log_category", oneOf(t.category, ["essential", "marketing"])),
]);

export const feedback = pgTable("feedback", {
  id: id(), eventId: eventId(), profileId: profileId(),
  score: integer("score").notNull(),
  best: text("best").notNull().default(""),
  fix: text("fix").notNull().default(""),
  met: text("met").notNull().default(""),
  createdAt: createdAt(),
}, (t) => [unique("feedback_one").on(t.eventId, t.profileId), check("feedback_score", sql`${t.score} between 0 and 10`)]);

export const certificates = pgTable("certificates", {
  id: id(), eventId: eventId(), profileId: profileId(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  createdAt: createdAt(),
}, (t) => [unique("certificates_one").on(t.eventId, t.profileId)]);

export const auditLog = pgTable("audit_log", {
  id: id(),
  actorId: uuid("actor_id"),
  actorName: text("actor_name").notNull().default("system"),
  eventId: uuid("event_id"),
  action: text("action").notNull(),
  subject: text("subject").notNull().default(""),
  detail: jsonb("detail").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: createdAt(),
}, (t) => [index("audit_log_event_idx").on(t.eventId, t.createdAt)]);

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  resetAt: at("reset_at").notNull(),
});

export const jobRuns = pgTable("job_runs", {
  name: text("name").primaryKey(),
  ranAt: at("ran_at").notNull(),
  result: text("result").notNull().default(""),
  durationMs: real("duration_ms").notNull().default(0),
});
