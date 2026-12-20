"use client";
import { useRouter } from "next/navigation";
import { createContext, useContext, useRef, useState, useTransition, type ReactNode } from "react";
import { z } from "zod/v4";
import type { WordId } from "@/authored/interface-words";
import { Button } from "@/components/ui/button";
import { namesMatching, type CollinsName } from "@/mechanics/collins-names";
import type { DisputeTarget, DisputesView, Thread } from "@/mechanics/dispute";
import { offeredOptions, type DisputeOption } from "@/mechanics/dispute-options";
import type { PilotView } from "@/mechanics/evaluation-report-checks";
import { isTalking, undecided } from "@/mechanics/thread-stands";
import { useWords } from "../language";
import { PulsingDots } from "./pulsing-dots";
import { WaitForChange } from "./wait-for-change";

const Line = z.union([
  z.object({ words: z.string() }),
  z.object({ restart: z.literal(true) }),
  z.object({ word: z.literal("failure.unexpected") }),
]);

interface Live {
  place?: string;
  feedbackId?: string;
  option?: DisputeOption;
  pilot?: string;
  words: string;
  failed?: boolean;
}

interface Talk {
  disputes: DisputesView;
  names: readonly CollinsName[];
  judgments: PilotView["judgments"];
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

export function TalkProvider({
  disputes,
  names,
  judgments,
  children,
}: {
  disputes: DisputesView;
  names: readonly CollinsName[];
  judgments: PilotView["judgments"];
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
    <TalkContext.Provider value={{ disputes, names, judgments, choosing, choose, live, stream, locked }}>
      {children}
    </TalkContext.Provider>
  );
}

function EvaluatorTurn({ text }: { text: string }) {
  const { words } = useWords();
  return (
    <div className="flex flex-col gap-1">
      <h3 className="text-xs font-semibold">{words["voice.evaluator"]}</h3>
      <div className="max-w-[90%] rounded-2xl rounded-ss-md bg-card px-4 py-2.5 text-sm leading-relaxed whitespace-pre-line shadow-sm">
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
        <div className="max-w-[85%] rounded-2xl rounded-ee-md bg-primary px-4 py-2.5 text-sm whitespace-pre-line text-primary-foreground">
          <div dir="auto">{text}</div>
        </div>
      )}
    </div>
  );
}

function InProgress() {
  const { words } = useWords();
  return (
    <p role="status" className="inline-flex w-fit rounded-full bg-card px-4 py-1.5 text-lg leading-none shadow-sm">
      {words["chat.in-progress"]}
    </p>
  );
}

function Streaming({ live }: { live: Live }) {
  const { words, pilotOptionWords } = useWords();
  return (
    <>
      {live.pilot === undefined && live.option === undefined ? null : (
        <PilotTurn text={live.pilot} {...(live.option === undefined ? {} : { label: pilotOptionWords[live.option] })} />
      )}
      {live.failed === true ? (
        <p role="alert" className="text-sm text-muted-foreground">
          {words["failure.unexpected"]}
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

function CollinsPick({ entry, pick }: { entry: CollinsName | null; pick: (entry: CollinsName | null) => void }) {
  const { words } = useWords();
  const { names } = useTalk();
  const [typed, setTyped] = useState("");
  const matching = entry === null ? namesMatching(names, typed) : [];
  return (
    <div className="flex flex-col gap-1">
      <input
        type="text"
        aria-label={words["dispute.collins-pick"]}
        placeholder={words["dispute.collins-pick"]}
        value={entry?.name ?? typed}
        onChange={(event) => {
          pick(null);
          setTyped(event.target.value);
        }}
        className="rounded-xl bg-card px-3 py-2 text-sm outline-none"
      />
      {matching.length === 0 ? null : (
        <ul
          aria-label={words["dispute.collins-pick"]}
          className="max-h-48 overflow-y-auto rounded-xl bg-card shadow-sm"
        >
          {matching.map((n) => (
            <li key={n.nodeId}>
              <button
                type="button"
                onClick={() => {
                  pick(n);
                }}
                className="w-full px-3 py-2 text-start text-sm hover:bg-muted"
              >
                <bdi lang="en">{n.name}</bdi>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Options({ place, target }: { place: string; target: DisputeTarget }) {
  const { words, pilotOptionWords } = useWords();
  const { disputes, judgments, stream } = useTalk();
  const [picked, setPicked] = useState<DisputeOption | null>(null);
  const [entry, setEntry] = useState<CollinsName | null>(null);
  const [sentence, setSentence] = useState("");
  const [started, setStarted] = useState(false);
  const used = new Set(disputes.threads.filter((t) => sameTarget(t.target, target)).map((t) => t.option));
  return (
    <div className="mt-2 flex flex-col gap-3 rounded-2xl bg-muted/60 p-4">
      <div className="grid grid-cols-2 gap-2">
        {offeredOptions(target, judgments).map((o) => (
          <button
            key={o}
            type="button"
            aria-pressed={picked === o}
            disabled={used.has(o)}
            onClick={() => {
              setPicked(o);
            }}
            className="rounded-xl border border-border bg-card px-3 py-2.5 text-start text-sm shadow-sm disabled:opacity-50 aria-pressed:border-primary aria-pressed:ring-2 aria-pressed:ring-primary/30"
          >
            {pilotOptionWords[o]}
          </button>
        ))}
      </div>
      {picked === "collins" ? <CollinsPick entry={entry} pick={setEntry} /> : null}
      <textarea
        aria-label={words["optional-sentence"]}
        placeholder={words["optional-sentence"]}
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
          {words["dispute.start"]}
        </Button>
      </div>
    </div>
  );
}

export function TalkAbout({
  place,
  target,
  word = "dispute.talk-about-this",
}: {
  place: string;
  target: DisputeTarget;
  word?: Extract<WordId, "dispute.talk-about-this" | "dispute.talk-about-missed">;
}) {
  const { words } = useWords();
  const { choosing, choose, locked, live } = useTalk();
  return (
    <div>
      <div className="-ms-3">
        <Button
          variant="ghost"
          className="rounded-lg text-primary"
          disabled={locked}
          aria-expanded={choosing === place}
          onClick={() => {
            choose(choosing === place ? null : place);
          }}
        >
          {words[word]}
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

function Composer({ feedbackId, canSend }: { feedbackId: string; canSend: boolean }) {
  const { words } = useWords();
  const { stream } = useTalk();
  const router = useRouter();
  const [draft, setDraft] = useState("");
  const [, startTransition] = useTransition();
  return (
    <div className="flex items-end gap-2 rounded-xl bg-card p-1.5 shadow-sm">
      <textarea
        aria-label={words["chat.message"]}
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
          {words["chat.send"]}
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
        {words["dispute.im-done"]}
      </Button>
    </div>
  );
}

function TalkFailed({ feedbackId }: { feedbackId: string }) {
  const { words } = useWords();
  const { stream } = useTalk();
  return (
    <div role="alert" className="flex flex-col items-start gap-2 text-sm text-muted-foreground">
      <p>{words["failure.could-not-answer"]}</p>
      <Button
        variant="outline"
        className="rounded-lg"
        onClick={() => {
          stream("/flight/dispute/talk-try-again", {}, { feedbackId });
        }}
      >
        {words["failure.try-again"]}
      </Button>
    </div>
  );
}

// IF-25
function Deciding() {
  const { words } = useWords();
  const { disputes } = useTalk();
  return (
    <>
      <div className="flex items-center gap-3">
        <p role="status" className="text-sm text-muted-foreground">
          {words["dispute.deciding"]}
        </p>
        <PulsingDots />
      </div>
      <WaitForChange stands="begun" awaiting="ended" debrief="shown" dispute={undecided(disputes.threads)} />
    </>
  );
}

function DecisionFailed() {
  const { words } = useWords();
  const [tried, setTried] = useState(false);
  if (tried) return <Deciding />;
  return (
    <div role="alert" className="flex flex-col items-start gap-2 text-sm text-muted-foreground">
      <p>{words["dispute.decision-failed"]}</p>
      <Button
        variant="outline"
        className="rounded-lg"
        onClick={() => {
          setTried(true);
          void fetch("/flight/dispute/try-again", { method: "POST" });
        }}
      >
        {words["failure.try-again"]}
      </Button>
    </div>
  );
}

// IF-25
const ENDED_BY_WORD = {
  pilot: "dispute.ended-by-pilot",
  evaluator: "dispute.ended-by-evaluator",
} as const satisfies Record<NonNullable<Thread["endedBy"]>, WordId>;

function ThreadView({ thread }: { thread: Thread }) {
  const { words, pilotOptionWords } = useWords();
  const { live, disputes } = useTalk();
  const waiting = undecided(disputes.threads);
  const streaming = live !== null && live.feedbackId === thread.feedbackId ? live : null;
  return (
    <div className="mt-2 flex flex-col gap-3 rounded-2xl bg-muted/60 p-4">
      <PilotTurn
        label={pilotOptionWords[thread.option]}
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
      {streaming !== null || thread.endedBy === undefined ? null : (
        <p className="text-center text-xs text-muted-foreground">{words[ENDED_BY_WORD[thread.endedBy]]}</p>
      )}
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
            {words["dispute.cannot-continue"]}
          </p>
          <Composer feedbackId={thread.feedbackId} canSend={false} />
        </>
      ) : thread.stands === "deciding" ? (
        <Deciding />
      ) : thread.stands === "decision failed" ? (
        <DecisionFailed key={thread.nextRetry} />
      ) : thread.stands === "decision cannot" ? (
        <p role="alert" className="text-sm text-muted-foreground">
          {words["dispute.decision-cannot"]}
        </p>
      ) : (
        <div role="group" aria-label={words["dispute.decision"]} className="rounded-xl bg-card p-4 shadow-sm">
          <h3 className="text-xs font-semibold text-muted-foreground">{words["dispute.decision"]}</h3>
          <p className="mt-1 text-sm leading-relaxed whitespace-pre-line">{thread.decision}</p>
        </div>
      )}
    </div>
  );
}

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
