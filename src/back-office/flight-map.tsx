"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PARTICIPANTS, SECTIONS, type Participant } from "@/mechanics/flight-participants";
import { Button } from "@/components/ui/button";
import { PARTICIPANT_WORDS } from "./flight-words";
import type { MapStep } from "./map-steps";
import { Mark } from "./marks";

const LABEL = 210;
const UNIT = 26;
const LANE = 46;
const RUNTIME_LANE = 70;
const TOP = 30;

const laneTops = (() => {
  const tops = new Map<Participant, { y: number; h: number }>();
  let y = TOP;
  for (const p of PARTICIPANTS) {
    const h = p === "Runtime" ? RUNTIME_LANE : LANE;
    tops.set(p, { y, h });
    y += h;
  }
  return { tops, bottom: y };
})();

const laneOf = (p: Participant) => laneTops.tops.get(p) ?? { y: TOP, h: LANE };

const yOf = (s: MapStep) => {
  const lane = laneOf(s.participant);
  if (s.participant !== "Runtime") return lane.y + lane.h / 2;
  return lane.y + lane.h * (s.voice === "simulator" ? 0.72 : 0.28);
};

function placed(steps: readonly MapStep[], open: boolean) {
  const talk = steps.filter((s) => s.talk).length;
  const folded = !open && talk > 4;
  const xs = new Map<string, number>();
  let units = 0.5;
  steps.forEach((s, i) => {
    const before = steps[i - 1];
    if (before !== undefined && before.section !== s.section) units += 0.8;
    const weight = folded && s.talk ? 6 / talk : 1;
    xs.set(s.key, LABEL + 12 + (units + weight / 2) * UNIT);
    units += weight;
  });
  return { xs, width: LABEL + 24 + units * UNIT, folded, talk };
}

const notesCount = (n: number) => (n === 1 ? "1 note" : `${String(n)} notes`);

const curve = (x1: number, y1: number, x2: number, y2: number) => {
  if (y1 === y2) {
    const lift = Math.min(18, (x2 - x1) * 0.35);
    return `M${String(x1)} ${String(y1)}C${String(x1 + (x2 - x1) * 0.25)} ${String(y1 - lift)} ${String(x2 - (x2 - x1) * 0.25)} ${String(y2 - lift)} ${String(x2)} ${String(y2)}`;
  }
  const d = Math.max(14, Math.min(90, (x2 - x1) * 0.5));
  return `M${String(x1)} ${String(y1)}C${String(x1 + d)} ${String(y1)} ${String(x2 - d)} ${String(y2)} ${String(x2)} ${String(y2)}`;
};

// #178: the map. One lane for each participant, one mark for each step in recorded order.
// #179: picking a mark opens its step, at the address `picked` gives for it.
export function FlightMap({
  steps,
  selected = null,
  picked = {},
}: {
  steps: MapStep[];
  selected?: string | null;
  picked?: Record<string, string>;
}) {
  const router = useRouter();
  // #180: a turn picked in the conversation opens the map's conversation, so its mark can be seen.
  const [open, setOpen] = useState(() => steps.some((s) => s.key === selected && s.talk));
  const [hovered, setHovered] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(selected);
  const pick = (key: string) => {
    setPinned(key);
    const href = picked[key];
    if (href !== undefined) router.push(href, { scroll: false });
  };
  const { xs, width, folded, talk } = placed(steps, open);
  const byKey = new Map(steps.map((s) => [s.key, s]));
  const x = (key: string) => xs.get(key) ?? 0;
  const focus = byKey.get(hovered ?? pinned ?? "");
  const into =
    focus === undefined ? [] : [...focus.given, ...focus.follows, ...(focus.retryOf === null ? [] : [focus.retryOf])];
  const onward = focus?.passedTo ?? [];
  const near = new Set([focus?.key, ...into, ...onward]);
  const followedBy = onward.filter((k) => focus !== undefined && byKey.get(k)?.follows.includes(focus.key) === true);
  const recordedOnward = onward.filter((k) => !followedBy.includes(k));
  const height = laneTops.bottom + 12;
  const radius = (s: MapStep) => (folded && s.talk ? Math.max(2.4, (6 / talk) * UNIT * 0.3) : 8);
  const talkSteps = steps.filter((s) => s.talk);
  const firstTalk = talkSteps[0];
  const lastTalk = talkSteps.at(-1);
  const names = (keys: readonly string[]) =>
    [...new Set(keys.map((k) => byKey.get(k)?.name ?? k))].slice(0, 6).join("; ");

  return (
    <div className="space-y-2">
      {talk > 4 ? (
        <Button
          variant="outline"
          onClick={() => {
            setOpen(!open);
          }}
        >
          {open ? "Fold the conversation" : `Open the conversation (${String(talk)} steps)`}
        </Button>
      ) : null}
      <div className="relative overflow-x-auto">
        <svg
          width={width}
          height={height}
          role="group"
          aria-label="The map of the flight"
          className="block select-none"
        >
          {SECTIONS.map((section) => {
            const inSection = steps.filter((s) => s.section === section);
            const first = inSection[0];
            const last = inSection.at(-1);
            if (first === undefined || last === undefined) return null;
            const a = x(first.key) - UNIT * 0.45;
            const z = x(last.key) + UNIT * 0.45;
            return (
              <g key={section}>
                <rect
                  x={a}
                  y={TOP - 4}
                  width={z - a}
                  height={laneTops.bottom - TOP + 8}
                  rx={10}
                  className="fill-muted"
                  opacity={0.6}
                />
                <text x={a + 6} y={18} fontSize={12.5} fontWeight={600} className="fill-foreground">
                  {section.charAt(0).toUpperCase() + section.slice(1)}
                </text>
              </g>
            );
          })}
          {PARTICIPANTS.map((p) => {
            const lane = laneOf(p);
            return (
              <g key={p}>
                <line x1={LABEL - 4} x2={width} y1={lane.y + lane.h} y2={lane.y + lane.h} className="stroke-border" />
                <text x={8} y={lane.y + lane.h / 2 - 2} fontSize={13} fontWeight={600} className="fill-foreground">
                  {PARTICIPANT_WORDS[p].name}
                </text>
                <text x={8} y={lane.y + lane.h / 2 + 14} fontSize={11.5} className="fill-muted-foreground">
                  {PARTICIPANT_WORDS[p].does}
                </text>
              </g>
            );
          })}
          {folded && firstTalk !== undefined && lastTalk !== undefined ? (
            <rect
              x={x(firstTalk.key) - 8}
              y={laneOf("pilot").y + 3}
              width={x(lastTalk.key) - x(firstTalk.key) + 16}
              height={laneOf("Runtime").y + RUNTIME_LANE - laneOf("pilot").y - 6}
              rx={8}
              className="fill-card stroke-border"
            />
          ) : null}
          {steps.flatMap((s) =>
            s.retryOf === null || byKey.get(s.retryOf) === undefined
              ? []
              : [
                  <path
                    key={`retry ${s.key}`}
                    d={curve(x(s.retryOf), yOf(byKey.get(s.retryOf) ?? s), x(s.key), yOf(s))}
                    className="fill-none stroke-destructive"
                    strokeDasharray="3 3"
                    strokeWidth={1.25}
                  />,
                ],
          )}
          {focus === undefined
            ? null
            : [
                ...into.map((k) => {
                  const from = byKey.get(k);
                  return from === undefined ? null : (
                    <path
                      key={`into ${k}`}
                      d={curve(x(k), yOf(from), x(focus.key), yOf(focus))}
                      className="fill-none stroke-primary"
                      strokeWidth={1.75}
                    />
                  );
                }),
                ...onward.map((k) => {
                  const to = byKey.get(k);
                  return to === undefined ? null : (
                    <path
                      key={`onward ${k}`}
                      d={curve(x(focus.key), yOf(focus), x(k), yOf(to))}
                      className="fill-none stroke-hero"
                      strokeDasharray="5 3"
                      strokeWidth={1.5}
                    />
                  );
                }),
              ]}
          {steps.map((s) => (
            <g
              key={s.key}
              role="button"
              tabIndex={0}
              aria-label={s.notes.length === 0 ? s.sentence : `${s.sentence} (${notesCount(s.notes.length)})`}
              aria-pressed={pinned === s.key}
              className="cursor-pointer outline-none"
              opacity={focus !== undefined && !near.has(s.key) ? 0.35 : 1}
              onMouseEnter={() => {
                setHovered(s.key);
              }}
              onMouseLeave={() => {
                setHovered(null);
              }}
              onFocus={() => {
                setHovered(s.key);
              }}
              onBlur={() => {
                setHovered(null);
              }}
              onClick={() => {
                pick(s.key);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") pick(s.key);
              }}
            >
              <rect x={x(s.key) - 10} y={yOf(s) - 12} width={20} height={24} className="fill-transparent" />
              {focus?.key === s.key ? (
                <circle
                  cx={x(s.key)}
                  cy={yOf(s)}
                  r={radius(s) + 5}
                  className="fill-none stroke-foreground"
                  strokeWidth={1.5}
                />
              ) : null}
              <Mark mark={s} x={x(s.key)} y={yOf(s)} r={radius(s)} />
              {s.notes.length === 0 ? null : (
                <g aria-hidden="true">
                  <rect
                    x={x(s.key) + radius(s) - 1}
                    y={yOf(s) - radius(s) - 9}
                    width={10}
                    height={10}
                    rx={2}
                    className="fill-hero stroke-card"
                  />
                  <text
                    x={x(s.key) + radius(s) + 4}
                    y={yOf(s) - radius(s) - 1.5}
                    fontSize={8}
                    textAnchor="middle"
                    className="fill-card"
                  >
                    {s.notes.length}
                  </text>
                </g>
              )}
            </g>
          ))}
        </svg>
        {focus === undefined ? null : (
          <div
            role="status"
            className="pointer-events-none absolute z-10 w-80 space-y-1 rounded-lg border border-border bg-popover p-3 text-sm shadow-lg"
            style={{ left: Math.max(0, Math.min(x(focus.key) - 150, width - 330)), top: yOf(focus) + 20 }}
          >
            <p className="font-semibold">{focus.sentence}</p>
            <p className="text-muted-foreground">
              {focus.name} · {focus.at}
              {focus.model === null ? "" : ` · ${focus.model}`}
            </p>
            {focus.parts === null ? null : (
              <p>
                Was given {focus.parts.count} parts, naming {focus.parts.stepsNamed} steps of this flight
                {focus.given.length > 0 ? `: ${names(focus.given)}` : ""}.
              </p>
            )}
            {focus.follows.length > 0 ? (
              <p>
                Comes after {names(focus.follows)}{" "}
                <span className="italic text-muted-foreground">
                  (inferred: not recorded, read from the order our code runs steps)
                </span>
                .
              </p>
            ) : null}
            {focus.retryOf === null ? null : <p>Tries again after {names([focus.retryOf])}.</p>}
            {recordedOnward.length > 0 ? <p>Passed on to {names(recordedOnward)}.</p> : null}
            {followedBy.length > 0 ? (
              <p>
                Followed by {names(followedBy)}{" "}
                <span className="italic text-muted-foreground">
                  (inferred: not recorded, read from the order our code runs steps)
                </span>
                .
              </p>
            ) : null}
            {onward.length === 0 ? <p>Passed on to no later step.</p> : null}
            {focus.notes.map((note) => (
              <p key={note.number} className="border-t border-border pt-1">
                <span className="text-muted-foreground">
                  Note {note.number}, by {note.writtenBy}:{" "}
                </span>
                <span dir="auto" className="whitespace-pre-wrap">
                  {note.text}
                </span>
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
