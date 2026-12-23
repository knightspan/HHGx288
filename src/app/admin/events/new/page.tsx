import { createEventAction } from "../../actions";
import { ActionForm } from "@/components/ui/form";
import { requireStaffPage } from "@/lib/server";
export const metadata = { title: "New event" };
export default async function New() {
  await requireStaffPage(null);
  return <><h1 className="mb-2">New event</h1><p className="mb-6 max-w-[70ch]">Running last month&apos;s event again? Open it and press Duplicate: that copies the programme, FAQs, shifts and emails, and takes under a minute.</p><div className="card max-w-[640px]"><ActionForm action={createEventAction} submit="Create as a draft" fields={[{ name: "type", label: "Kind", type: "radio", options: [{ value: "meetup", label: "Meetup" }, { value: "hackathon", label: "Hackathon" }, { value: "house", label: "Hacker house" }], why: "Sets sensible defaults. You can change every one of them after." }, { name: "title", label: "Title" }, { name: "startsAt", label: "Starts (Indian time)", type: "datetime-local", half: true }, { name: "endsAt", label: "Ends", type: "datetime-local", half: true }, { name: "capacity", label: "Places", type: "number", defaultValue: 50, half: true }]} /></div></>;
}
