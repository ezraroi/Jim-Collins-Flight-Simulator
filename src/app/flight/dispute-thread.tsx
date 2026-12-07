"use client";
// IF-20 to IF-26, IF-29, IF-31; MVP §11, *How the application runs*: a talk turn streams in the response to the request that asked for it; the screen keeps no copy of the conversation; #85, look E
import { useRouter } from "next/navigation";
import { createContext, useContext, useRef, useState, useTransition, type ReactNode } from "react";
import { z } from "zod/v4";
import { PILOT_OPTIONS } from "@/authored/feedback-record.schema";
import { PILOT_OPTION_WORDS, WORDS, type WordId } from "@/authored/interface-words";
import { Button } from "@/components/ui/button";
import { namesMatching, type CollinsName } from "@/mechanics/collins-names";
import type { DisputeTarget, DisputesView, Thread } from "@/mechanics/dispute";
import { isTalking, undecided } from "@/mechanics/thread-stands";
import { WaitForChange } from "./wait-for-change";

type OptionId = keyof typeof PILOT_OPTIONS;
const isOption = (option: string): option is OptionId => option in PILOT_OPTIONS;

// IF-21; feedback-record.schema.ts, `PILOT_OPTIONS`: the four options that open a conversation
const OPTIONS = Object.keys(PILOT_OPTIONS)
  .filter(isOption)
  .filter((o) => PILOT_OPTIONS[o].disputeType !== "experience authority");

// talk-lines.ts; route-handler.ts, `streamedResponse`
const Line = z.union([
  z.object({ words: z.string() }),
  z.object({ restart: z.literal(true) }),
  z.object({ word: z.literal("failure.unexpected") }),
]);

interface Live {
  place?: string;
  feedbackId?: string;
  option?: OptionId;
  pilot?: string;
  words: string;
  failed?: boolean;
}

interface Talk {
  disputes: DisputesView;
  names: readonly CollinsName[];
  choosing: string | null;
  choose: (place: string | null) => void;
  live: Live | null;
  stream: (url: string, body: object, live: Omit<Live, "words">) => void;
  locked: boolean;
}

const TalkContext = createContext<Talk | null>(null);

function useTalk(): Talk {
  const talk = useContext(TalkContext);
  if (talk === null) throw new Error("a talk control sits inside the debrief's provider");
  return talk;
}

async function read(response: Response, onLine: (line: z.infer<typeof Line>) => void): Promise<void> {
  const reader = response.body?.pipeThrough(new TextDecoderStream()).getReader();
  if (reader === undefined) return;
  let buffered = "";
  for (;;) {
    const { done, value } = await reader.read();
    buffered += done ? "\n" : value;
    const lines = buffered.split("\n");
    buffered = lines.pop() ?? "";
    for (const text of lines.filter((l) => l.trim() !== "")) {
      const line = Line.safeParse(JSON.parse(text));
      if (line.success) onLine(line.data);
    }
    if (done) return;
  }
}

// IF-24: one thread open at a time
export function TalkProvider({
  disputes,
  names,
  children,
}: {
  disputes: DisputesView;
  names: readonly CollinsName[];
  children: ReactNode;
}) {
  const router = useRouter();
  const [choosing, choose] = useState<string | null>(null);
  const [live, setLive] = useState<Live | null>(null);
  const [, startTransition] = useTransition();
  const running = useRef(0);
  const stream = (url: string, body: object, started: Omit<Live, "words">) => {
    if (running.current === 0) setLive({ ...started, words: "" });
    running.current++;
    choose(null);
    void fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
      .then((answer) =>
        read(answer, (line) => {
          setLive((l) => {
            const current = l ?? { words: "" };
            if ("words" in line) return { ...current, words: current.words + line.words };
            if ("restart" in line) return { ...current, words: "" };
            return { ...current, failed: true };
          });
        }),
      )
      .finally(() => {
        running.current--;
        if (running.current > 0) return;
        startTransition(() => {
          setLive(null);
          router.refresh();
        });
      });
  };
  const locked = live !== null || disputes.threads.some(isTalking);
  return (
    <TalkContext.Provider value={{ disputes, names, choosing, choose, live, stream, locked }}>
      {children}
    </TalkContext.Provider>
  );
}

function EvaluatorTurn({ text }: { text: string }) {
  return (
    <div className="flex flex-col gap-1">
      <h3 className="text-xs font-semibold">{WORDS["voice.evaluator"]}</h3>
      <div className="max-w-[90%] rounded-2xl rounded-tl-md bg-card px-4 py-2.5 text-sm leading-relaxed whitespace-pre-line shadow-sm">
        {text}
      </div>
    </div>
  );
}

function PilotTurn({ text, label }: { text?: string; label?: string }) {
  return (
    <div className="flex flex-col items-end gap-1">
      {label === undefined ? null : <p className="text-xs text-muted-foreground">{label}</p>}
      {text === undefined ? null : (
        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-sm whitespace-pre-line text-primary-foreground">
          {text}
        </div>
      )}
    </div>
  );
}

function InProgress() {
  return (
    <p role="status" className="inline-flex w-fit rounded-full bg-card px-4 py-1.5 text-lg leading-none shadow-sm">
      {WORDS["chat.in-progress"]}
    </p>
  );
}

// IF-24, IF-31: what streams now, under the Evaluator's label
function Streaming({ live }: { live: Live }) {
  return (
    <>
      {live.pilot === undefined && live.option === undefined ? null : (
        <PilotTurn
          text={live.pilot}
          {...(live.option === undefined ? {} : { label: PILOT_OPTION_WORDS[live.option] })}
        />
      )}
      {live.failed === true ? (
        <p role="alert" className="text-sm text-muted-foreground">
          {WORDS["failure.unexpected"]}
        </p>
      ) : live.words === "" ? (
        <InProgress />
      ) : (
        <EvaluatorTurn text={live.words} />
      )}
    </>
  );
}

const sameTarget = (a: DisputeTarget, b: DisputeTarget) =>
  a.kind === "judgment"
    ? b.kind === "judgment" && a.judgmentId === b.judgmentId
    : b.kind === "debrief" && a.about === b.about;

// IF-22; CG-27: an optional type-ahead over every node's name, which matches names only and judges nothing
function CollinsPick({ entry, pick }: { entry: CollinsName | null; pick: (entry: CollinsName | null) => void }) {
  const { names } = useTalk();
  const [typed, setTyped] = useState("");
  const matching = entry === null ? namesMatching(names, typed) : [];
  return (
    <div className="flex flex-col gap-1">
      <input
        type="text"
        aria-label={WORDS["dispute.collins-pick"]}
        placeholder={WORDS["dispute.collins-pick"]}
        value={entry?.name ?? typed}
        onChange={(event) => {
          pick(null);
          setTyped(event.target.value);
        }}
        className="rounded-xl bg-card px-3 py-2 text-sm outline-none"
      />
      {matching.length === 0 ? null : (
        <ul
          aria-label={WORDS["dispute.collins-pick"]}
          className="max-h-48 overflow-y-auto rounded-xl bg-card shadow-sm"
        >
          {matching.map((n) => (
            <li key={n.nodeId}>
              <button
                type="button"
                onClick={() => {
                  pick(n);
                }}
                className="w-full px-3 py-2 text-left text-sm hover:bg-muted"
              >
                {n.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// IF-21, IF-22, IF-26: the four options, none preselected, an option already used about this target disabled
function Options({ place, target }: { place: string; target: DisputeTarget }) {
  const { disputes, stream } = useTalk();
  const [picked, setPicked] = useState<OptionId | null>(null);
  const [entry, setEntry] = useState<CollinsName | null>(null);
  const [sentence, setSentence] = useState("");
  const [started, setStarted] = useState(false);
  const used = new Set(disputes.threads.filter((t) => sameTarget(t.target, target)).map((t) => t.option));
  return (
    <div className="mt-2 flex flex-col gap-3 rounded-2xl bg-muted/60 p-4">
      <div className="grid grid-cols-2 gap-2">
        {OPTIONS.map((o) => (
          <button
            key={o}
            type="button"
            aria-pressed={picked === o}
            disabled={used.has(o)}
            onClick={() => {
              setPicked(o);
            }}
            className="rounded-xl border border-border bg-card px-3 py-2.5 text-left text-sm shadow-sm disabled:opacity-50 aria-pressed:border-primary aria-pressed:ring-2 aria-pressed:ring-primary/30"
          >
            {PILOT_OPTION_WORDS[o]}
          </button>
        ))}
      </div>
      {picked === "collins" ? <CollinsPick entry={entry} pick={setEntry} /> : null}
      <textarea
        aria-label={WORDS["optional-sentence"]}
        placeholder={WORDS["optional-sentence"]}
        value={sentence}
        onChange={(event) => {
          setSentence(event.target.value);
        }}
        rows={2}
        className="resize-none rounded-xl bg-card px-3 py-2 text-sm outline-none"
      />
      <div>
        <Button
          className="rounded-xl"
          disabled={picked === null || started}
          onClick={() => {
            if (picked === null) return;
            setStarted(true);
            const pilotText = sentence.trim() === "" ? undefined : sentence;
            const pick = picked === "collins" && entry !== null ? { collinsEntryNodeId: entry.nodeId } : {};
            stream(
              "/flight/dispute/open",
              { target, option: picked, ...(pilotText === undefined ? {} : { pilotText }), ...pick },
              { place, option: picked, ...(pilotText === undefined ? {} : { pilot: pilotText }) },
            );
          }}
        >
          {WORDS["dispute.start"]}
        </Button>
      </div>
    </div>
  );
}

// IF-20: a control that opens a conversation about its target, and the options where it was pressed
export function TalkAbout({
  place,
  target,
  word = "dispute.talk-about-this",
}: {
  place: string;
  target: DisputeTarget;
  word?: Extract<WordId, "dispute.talk-about-this" | "dispute.talk-about-missed">;
}) {
  const { choosing, choose, locked, live } = useTalk();
  return (
    <div>
      <div className="-ml-3">
        <Button
          variant="ghost"
          className="rounded-lg text-primary"
          disabled={locked}
          aria-expanded={choosing === place}
          onClick={() => {
            choose(choosing === place ? null : place);
          }}
        >
          {WORDS[word]}
        </Button>
      </div>
      {choosing === place ? <Options place={place} target={target} /> : null}
      {live !== null && live.feedbackId === undefined && live.place === place ? (
        <div className="mt-2 flex flex-col gap-3 rounded-2xl bg-muted/60 p-4">
          <Streaming live={live} />
        </div>
      ) : null}
    </div>
  );
}

// IF-24: the pilot's turn in an open talk, and the talk's end
function Composer({ feedbackId, canSend }: { feedbackId: string; canSend: boolean }) {
  const { stream } = useTalk();
  const router = useRouter();
  const [draft, setDraft] = useState("");
  const [, startTransition] = useTransition();
  return (
    <div className="flex items-end gap-2 rounded-xl bg-card p-1.5 shadow-sm">
      <textarea
        aria-label={WORDS["chat.message"]}
        value={draft}
        onChange={(event) => {
          setDraft(event.target.value);
        }}
        rows={1}
        className="min-h-9 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm outline-none"
      />
      {canSend ? (
        <Button
          className="rounded-lg"
          disabled={draft.trim() === ""}
          onClick={() => {
            const text = draft;
            setDraft("");
            stream("/flight/dispute/messages", { text }, { feedbackId, pilot: text });
          }}
        >
          {WORDS["chat.send"]}
        </Button>
      ) : null}
      <Button
        variant="ghost"
        className="rounded-lg"
        onClick={() => {
          void fetch("/flight/dispute/im-done", { method: "POST" }).then(() => {
            startTransition(() => {
              router.refresh();
            });
          });
        }}
      >
        {WORDS["dispute.im-done"]}
      </Button>
    </div>
  );
}

// IF-12, IF-29: a talk turn that could not answer; try again writes no event, and the turn streams in its response
function TalkFailed({ feedbackId }: { feedbackId: string }) {
  const { stream } = useTalk();
  return (
    <div role="alert" className="flex flex-col items-start gap-2 text-sm text-muted-foreground">
      <p>{WORDS["failure.could-not-answer"]}</p>
      <Button
        variant="outline"
        className="rounded-lg"
        onClick={() => {
          stream("/flight/dispute/talk-try-again", {}, { feedbackId });
        }}
      >
        {WORDS["failure.try-again"]}
      </Button>
    </div>
  );
}

// IF-25: try again writes no event; the thread waits again until the record changes
function DecisionFailed() {
  const { disputes } = useTalk();
  const [tried, setTried] = useState(false);
  if (tried)
    return (
      <>
        <p role="status" className="text-sm text-muted-foreground">
          {WORDS["dispute.deciding"]}
        </p>
        <WaitForChange stands="begun" awaiting="ended" debrief="shown" dispute={undecided(disputes.threads)} />
      </>
    );
  return (
    <div role="alert" className="flex flex-col items-start gap-2 text-sm text-muted-foreground">
      <p>{WORDS["dispute.decision-failed"]}</p>
      <Button
        variant="outline"
        className="rounded-lg"
        onClick={() => {
          setTried(true);
          void fetch("/flight/dispute/try-again", { method: "POST" });
        }}
      >
        {WORDS["failure.try-again"]}
      </Button>
    </div>
  );
}

// IF-24, IF-25: the thread as the record holds it; the pilot sees the decision's explanation, never its outcome
function ThreadView({ thread }: { thread: Thread }) {
  const { live, disputes } = useTalk();
  const waiting = undecided(disputes.threads);
  const streaming = live !== null && live.feedbackId === thread.feedbackId ? live : null;
  return (
    <div className="mt-2 flex flex-col gap-3 rounded-2xl bg-muted/60 p-4">
      <PilotTurn
        label={PILOT_OPTION_WORDS[thread.option]}
        {...(thread.pilotText === undefined ? {} : { text: thread.pilotText })}
      />
      {thread.turns.map((t) =>
        t.speaker === "evaluator" ? (
          <EvaluatorTurn key={t.turnIndex} text={t.text} />
        ) : (
          <PilotTurn key={t.turnIndex} text={t.text} />
        ),
      )}
      {streaming === null ? null : <Streaming live={streaming} />}
      {streaming !== null ? null : thread.stands === "evaluator" ? (
        <>
          <InProgress />
          <WaitForChange stands="begun" awaiting="ended" debrief="shown" dispute={waiting} />
          <Composer feedbackId={thread.feedbackId} canSend={false} />
        </>
      ) : thread.stands === "pilot" ? (
        <Composer feedbackId={thread.feedbackId} canSend />
      ) : thread.stands === "talk failed" ? (
        <>
          <TalkFailed feedbackId={thread.feedbackId} />
          <Composer feedbackId={thread.feedbackId} canSend={false} />
        </>
      ) : thread.stands === "talk cannot continue" ? (
        <>
          <p role="alert" className="text-sm text-muted-foreground">
            {WORDS["dispute.cannot-continue"]}
          </p>
          <Composer feedbackId={thread.feedbackId} canSend={false} />
        </>
      ) : thread.stands === "deciding" ? (
        <>
          <p role="status" className="text-sm text-muted-foreground">
            {WORDS["dispute.deciding"]}
          </p>
          <WaitForChange stands="begun" awaiting="ended" debrief="shown" dispute={waiting} />
        </>
      ) : thread.stands === "decision failed" ? (
        <DecisionFailed />
      ) : (
        <div role="group" aria-label={WORDS["dispute.decision"]} className="rounded-xl bg-card p-4 shadow-sm">
          <h3 className="text-xs font-semibold text-muted-foreground">{WORDS["dispute.decision"]}</h3>
          <p className="mt-1 text-sm leading-relaxed whitespace-pre-line">{thread.decision}</p>
        </div>
      )}
    </div>
  );
}

// IF-24: the threads about one target, under it
export function Threads({ about }: { about: DisputeTarget }) {
  const { disputes } = useTalk();
  return (
    <>
      {disputes.threads
        .filter((t) => sameTarget(t.target, about))
        .map((t) => (
          <ThreadView key={t.feedbackId} thread={t} />
        ))}
    </>
  );
}
