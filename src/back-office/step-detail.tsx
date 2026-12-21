import Link from "next/link";
import type { ReactNode } from "react";
import type { ComparedPart, Link as StepLink, OpenedStep } from "@/mechanics/back-office-reading";
import { PARTICIPANT_WORDS, sizeInWords, startedInWords, stepName, stepSentence } from "./flight-words";
import { AsRecorded, Readable } from "./readable";
import { LINK_WORDS, OUTCOME_HEADINGS, SINCE_WORDS, stepHeading } from "./step-words";

// #179: one step in full: what went in, the call, what came out and who received it next. It is drawn from the step
// alone and the links it is given, so the conversation's panel (#180) can show the same detail beside the turns.
// #181: the notes on the step, and the form to write one, sit under its heading.
export function StepDetail({
  opened,
  hrefOf,
  notes = null,
}: {
  opened: OpenedStep;
  hrefOf: (number: number) => string;
  notes?: ReactNode;
}) {
  const { step, context, call, timing, came, recordedObject, event } = opened;
  return (
    <section aria-label="The step" className="space-y-5 rounded-xl border border-border bg-card p-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">
            {PARTICIPANT_WORDS[step.participant].name} · recorded {startedInWords(timing.at)}
          </p>
          <h2 className="text-xl font-semibold">{stepHeading(opened)}</h2>
          <p>{stepSentence(step)}</p>
          <p className="font-mono text-xs text-muted-foreground">{step.key}</p>
        </div>
        <nav aria-label="Other steps" className="flex gap-3 text-sm">
          {opened.number > 1 ? (
            <Link href={hrefOf(opened.number - 1)} className="text-primary underline">
              Step before
            </Link>
          ) : null}
          {opened.number < opened.count ? (
            <Link href={hrefOf(opened.number + 1)} className="text-primary underline">
              Step after
            </Link>
          ) : null}
        </nav>
      </header>

      {notes === null ? null : <Part title="Notes on this step">{notes}</Part>}

      <Part title="What went in">
        <Links
          links={opened.wentIn}
          opened={opened}
          hrefOf={hrefOf}
          none="Nothing before it: the flight starts here."
        />
        {context === null ? null : <Context context={context} opened={opened} hrefOf={hrefOf} />}
      </Part>

      {call === null ? null : (
        <Part title="The call">
          <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
            <Fact name="Model">{call.model}</Fact>
            <Fact name="Effort">{call.effort}</Fact>
            <Fact name="Usage">
              {call.usage === null
                ? "not recorded"
                : `${String(call.usage.input)} tokens in, ${String(call.usage.output)} out; ${String(call.usage.cacheRead)} read from the cache, ${String(call.usage.cacheWrite)} written to it`}
            </Fact>
            <Fact name="Stop reason">{call.stopReason ?? "not recorded"}</Fact>
            <Fact name="Request">{call.requestId ?? "not recorded"}</Fact>
            <Fact name="Recorded at">{timing.at}</Fact>
            <Fact name="First word at">{timing.firstWordAt ?? "not streamed"}</Fact>
            <Fact name="The step before">{timing.stepBeforeAt ?? "none"}</Fact>
            <Fact name="Stamp">
              <ul>
                {Object.entries(call.stamp.producedWith).map(([artifact, version]) => (
                  <li key={artifact}>
                    {artifact}: <span className="font-mono text-xs">{version}</span>
                  </li>
                ))}
              </ul>
            </Fact>
          </dl>
        </Part>
      )}

      <Part title="What came out">
        {came.outcome === null ? (
          <Readable value={withoutProducedWith(event.data)} />
        ) : (
          <div className="space-y-3">
            <p className={came.outcome === "accepted" || came.outcome === "delivered" ? "" : "text-destructive"}>
              {OUTCOME_HEADINGS[came.outcome]}
            </p>
            {came.reasons.length > 0 ? (
              <section aria-label="Why it was refused" className="rounded-md border border-destructive p-3">
                <h4 className="font-medium">Why our code refused it</h4>
                <ul className="list-disc ps-5">
                  {came.reasons.map((reason) => (
                    <li key={reason} dir="auto">
                      {reason}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {came.error === null ? null : (
              <p className="text-destructive" dir="auto">
                {came.error.message} ({came.error.retryable ? "it could be tried again" : "it could not be tried again"}
                )
              </p>
            )}
            {came.runtimeTurn === null ? (
              came.output === null ? (
                <p className="text-muted-foreground">No output is recorded.</p>
              ) : (
                <Readable value={came.output} />
              )
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                <section aria-label="The hidden Runtime Move" className="rounded-md border border-dashed p-3">
                  <h4 className="mb-2 font-medium">The hidden Runtime Move</h4>
                  <Readable value={came.runtimeTurn.move} />
                </section>
                <section aria-label="The words the pilot saw" className="rounded-md border p-3">
                  <h4 className="mb-2 font-medium">The words the pilot saw, from the {came.runtimeTurn.move.voice}</h4>
                  <Readable value={came.runtimeTurn.message} />
                </section>
              </div>
            )}
          </div>
        )}
        {recordedObject === null ? null : (
          <section aria-label={`The ${recordedObject.name}`} className="space-y-2 rounded-md border p-3">
            <h4 className="font-medium">The {recordedObject.name}, as our code builds it from the record</h4>
            <Readable value={recordedObject.object} />
            <AsRecorded value={recordedObject.object} name={`The ${recordedObject.name} as JSON`} />
          </section>
        )}
        <AsRecorded value={event} name="The event as recorded" />
      </Part>

      <Part title="Who received it next">
        <Links links={opened.passedOn} opened={opened} hrefOf={hrefOf} none="No later step names it or follows it." />
      </Part>
    </section>
  );
}

const withoutProducedWith = (data: object) =>
  Object.fromEntries(Object.entries(data).filter(([key]) => key !== "producedWith"));

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="space-y-2">
      <h3 className="text-lg font-semibold">{title}</h3>
      {children}
    </section>
  );
}

function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{name}</dt>
      <dd>{children}</dd>
    </>
  );
}

function Links({
  links,
  opened,
  hrefOf,
  none,
}: {
  links: StepLink[];
  opened: OpenedStep;
  hrefOf: (number: number) => string;
  none: string;
}) {
  if (links.length === 0) return <p className="text-muted-foreground">{none}</p>;
  return (
    <ul className="space-y-1.5">
      {links.map((link) => {
        const linked = opened.linked[link.key];
        const inferred = link.how === "inferred from the order code runs";
        return (
          <li
            key={`${link.how} ${link.key}`}
            className={`rounded-md border px-3 py-1.5 ${inferred ? "border-dashed text-muted-foreground" : ""}`}
          >
            {linked === undefined ? (
              link.key
            ) : (
              <Link href={hrefOf(linked.number)} className="text-primary underline">
                {String(linked.number)}. {stepName(linked.step)}
              </Link>
            )}{" "}
            <span className={inferred ? "italic" : "text-muted-foreground"}>({LINK_WORDS[link.how]})</span>
          </li>
        );
      })}
    </ul>
  );
}

function Context({
  context,
  opened,
  hrefOf,
}: {
  context: NonNullable<OpenedStep["context"]>;
  opened: OpenedStep;
  hrefOf: (number: number) => string;
}) {
  const repeated = context.parts.filter((p) => p.sinceTheCallBefore === "same");
  const shown = context.parts.filter((p) => p.sinceTheCallBefore !== "same");
  const before = context.callBefore === null ? undefined : opened.linked[context.callBefore];
  const total = context.parts.reduce((sum, p) => sum + p.size, 0);
  return (
    <section aria-label="Its assembled context" className="space-y-2">
      <h4 className="font-medium">
        Its assembled context: {String(context.parts.length)} parts, {sizeInWords(total)}
      </h4>
      <p className="text-sm text-muted-foreground">
        {before === undefined ? (
          "The first call of its kind in this flight."
        ) : (
          <>
            Compared with the call before:{" "}
            <Link href={hrefOf(before.number)} className="text-primary underline">
              {String(before.number)}. {stepName(before.step)}
            </Link>
          </>
        )}
      </p>
      <ul className="space-y-1.5">
        {shown.map((part) => (
          <ContextPartShown key={`${part.artifact} ${part.version}`} part={part} />
        ))}
      </ul>
      {repeated.length === 0 ? null : (
        <details className="rounded-md border border-dashed px-3 py-2">
          <summary className="cursor-pointer">
            {String(repeated.length)} parts repeated from the call before, unchanged (
            {sizeInWords(repeated.reduce((sum, p) => sum + p.size, 0))})
          </summary>
          <ul className="mt-2 space-y-1.5">
            {repeated.map((part) => (
              <ContextPartShown key={`${part.artifact} ${part.version}`} part={part} />
            ))}
          </ul>
        </details>
      )}
      <AsRecorded value={context.request} name="The whole request, exactly as sent" />
    </section>
  );
}

function ContextPartShown({ part }: { part: ComparedPart }) {
  const marked = part.sinceTheCallBefore === "new" || part.sinceTheCallBefore === "changed";
  return (
    <li>
      <details className={`rounded-md border px-3 py-2 ${marked ? "border-primary" : ""}`}>
        <summary className="cursor-pointer">
          <span className="font-medium">{part.artifact}</span>{" "}
          <span className="font-mono text-xs text-muted-foreground">{part.version}</span>{" "}
          <span className="text-sm text-muted-foreground">{sizeInWords(part.size)}</span>{" "}
          <span
            className={
              marked ? "rounded-full bg-primary px-2 text-xs text-primary-foreground" : "text-xs text-muted-foreground"
            }
          >
            {SINCE_WORDS[part.sinceTheCallBefore]}
          </span>
        </summary>
        <div className="mt-2 max-h-[32rem] overflow-auto">
          <Readable value={part.content} />
        </div>
      </details>
    </li>
  );
}
