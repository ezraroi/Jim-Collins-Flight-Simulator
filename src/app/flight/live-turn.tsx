"use client";
// IF-09, IF-10, IF-11, IF-12, IF-13, IF-14, IF-29; MVP §11, *How the application runs*: a turn streams in the response to the request that asked for it; the screen keeps no copy of the conversation
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { z } from "zod/v4";
import { WORDS } from "@/authored/interface-words";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import type { Awaiting } from "@/mechanics/conversation";
import { TurnView, type Client } from "./turn-view";
import { WaitForChange } from "./wait-for-change";

// turn-lines.ts
const Line = z.union([
  z.object({ pilot: z.string() }),
  z.object({ voice: z.enum(["client", "simulator"]) }),
  z.object({ words: z.string() }),
  z.object({ restart: z.literal(true) }),
  z.object({ word: z.literal("failure.unexpected") }),
]);

interface Streaming {
  pilot?: string;
  voice?: "client" | "simulator";
  words: string;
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

export function LiveTurn({ awaiting, client }: { awaiting: Awaiting; client: Client }) {
  const router = useRouter();
  const [streaming, setStreaming] = useState<Streaming | null>(null);
  const [draft, setDraft] = useState("");
  const [failure, setFailure] = useState<"failure.unexpected" | null>(null);
  const [, startTransition] = useTransition();
  const begun = useRef(false);
  const ending = useRef(false);
  const [confirming, setConfirming] = useState(false);

  const run = (response: Promise<Response>) => {
    setStreaming({ words: "" });
    setFailure(null);
    void response
      .then((answer) =>
        read(answer, (line) => {
          if (ending.current) return;
          if ("word" in line) setFailure(line.word);
          setStreaming((s) => {
            const current = s ?? { words: "" };
            if ("pilot" in line) return { ...current, pilot: line.pilot };
            if ("voice" in line) return { ...current, voice: line.voice };
            if ("words" in line) return { ...current, words: current.words + line.words };
            if ("restart" in line) return { pilot: current.pilot, words: "" };
            return current;
          });
        }),
      )
      .finally(() => {
        startTransition(() => {
          setStreaming(null);
          router.refresh();
        });
      });
  };

  useEffect(() => {
    if (awaiting !== "scene" || begun.current) return;
    begun.current = true;
    run(fetch("/flight/begin", { method: "POST" }));
  });

  const send = () => {
    const text = draft;
    setDraft("");
    run(
      fetch("/flight/messages", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text }),
      }),
    );
  };

  // IF-14: only the confirmation ends the flight; the words of a stopped turn are not kept
  const end = () => {
    setConfirming(false);
    ending.current = true;
    setStreaming(null);
    void fetch("/flight/end", { method: "POST" }).then((answer) => {
      if (answer.status >= 500) setFailure("failure.unexpected");
      startTransition(() => {
        router.refresh();
      });
    });
  };

  const pilotsTurn = awaiting === "pilot" && streaming === null;
  const inProgress =
    failure === null && (streaming === null ? awaiting === "runtime" || awaiting === "scene" : streaming.words === "");
  return (
    <>
      {streaming?.pilot === undefined ? null : <TurnView from="pilot" text={streaming.pilot} client={client} />}
      {streaming?.voice === undefined || streaming.words === "" ? null : (
        <TurnView from={streaming.voice} text={streaming.words} client={client} />
      )}
      {failure === null ? null : (
        <p role="alert" className="text-muted-foreground">
          {WORDS[failure]}
        </p>
      )}
      {streaming === null && awaiting === "could-not-answer" ? (
        <div role="alert" className="flex flex-col items-start gap-3 text-muted-foreground">
          <p>{WORDS["failure.could-not-answer"]}</p>
          <Button
            variant="outline"
            className="rounded-xl"
            onClick={() => {
              run(fetch("/flight/try-again", { method: "POST" }));
            }}
          >
            {WORDS["failure.try-again"]}
          </Button>
        </div>
      ) : null}
      {streaming === null && awaiting === "cannot-continue" ? (
        <p role="alert" className="text-muted-foreground">
          {WORDS["failure.cannot-continue"]}
        </p>
      ) : null}
      {inProgress ? (
        <p role="status" className="inline-flex w-fit rounded-full bg-card px-4 py-2 text-lg leading-none shadow-sm">
          {WORDS["chat.in-progress"]}
        </p>
      ) : null}
      {streaming === null && awaiting === "runtime" ? <WaitForChange stands="begun" awaiting={awaiting} /> : null}
      <form
        className="fixed inset-x-0 bottom-0 px-6 pb-6"
        onSubmit={(event) => {
          event.preventDefault();
          if (pilotsTurn && draft.trim() !== "") send();
        }}
      >
        <div className="mx-auto flex max-w-3xl items-end gap-2 rounded-2xl bg-card p-2 shadow-lg">
          <Button
            type="button"
            variant="outline"
            className="h-12 shrink-0 rounded-xl"
            onClick={() => {
              setConfirming(true);
            }}
          >
            {WORDS["chat.end-flight"]}
          </Button>
          <textarea
            aria-label={WORDS["chat.message"]}
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
            }}
            rows={2}
            className="min-h-12 flex-1 resize-none bg-transparent px-3 py-2 outline-none"
          />
          <Button
            type="submit"
            className="h-12 rounded-xl transition-none disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
            disabled={!pilotsTurn || draft.trim() === ""}
          >
            {WORDS["chat.send"]}
          </Button>
        </div>
      </form>
      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogTitle>{WORDS["end.confirm"]}</DialogTitle>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setConfirming(false);
              }}
            >
              {WORDS["end.keep-going"]}
            </Button>
            <Button onClick={end}>{WORDS["chat.end-flight"]}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
