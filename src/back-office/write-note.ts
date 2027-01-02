"use server";
import { redirect } from "next/navigation";
import { NewNoteOn } from "@/mechanics/back-office-reading";
import { entryId } from "./entry-address";
import { backOffice } from "./services";

const field = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
};

// #181; ADR 0002
export async function writeNote(form: FormData): Promise<void> {
  const flightId = field(form, "flightId");
  const on = NewNoteOn.parse(JSON.parse(field(form, "on")));
  const number = Number(field(form, "number"));
  const back = new URLSearchParams(field(form, "back"));
  const written = await backOffice().addNote(
    flightId,
    {
      writtenBy: field(form, "by").trim(),
      text: field(form, "text").trim(),
      on,
      ...(Number.isInteger(number) && number > 0 ? { number } : {}),
    },
    { openAnyway: field(form, "open-anyway") === "yes" },
  );
  back.delete("noted");
  back.delete("not-written");
  if (written.kind === "written") back.set("noted", String(written.note.number));
  else back.set("not-written", written.kind === "not written" ? written.reasons.join("; ") : written.kind);
  // #206
  const backTo = written.kind === "written" && on.kind === "an entry" ? `#${entryId(on.entry)}` : "";
  redirect(`/flights/${encodeURIComponent(flightId)}?${back.toString()}${backTo}`);
}
