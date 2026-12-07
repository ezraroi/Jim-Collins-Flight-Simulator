// MVP §5, rows 1, 2, 3 and 4; MVP §11, *The Run Harness*, *How the application runs*, L2, L4; SC §15; CG-01, CG-11; IF-06
import { DesignerOutput } from "@/authored/designer-output.schema";
import { ENDINGS, FlightEvent, keyOf as keyText, type Step } from "@/authored/flight-record.schema";
import type { Collins } from "./collins";
import { composeBundle } from "./compose-bundle";
import { designPackage, type DesignServices, type SentBack } from "./design-package";
import { qualityGateReport } from "./flight-record-views";
import { runCodeChecks } from "./gate-code-checks";
import { gateVerdictOf } from "./gate-verdict";
import { jobDataOf, type JobQueue } from "./jobs";
import type { PracticeSelectionPolicy } from "./practice-selection-policy";
import { PACKAGE_ATTEMPTS } from "./retry";
import { reviewPackage } from "./review-package";

interface Services extends DesignServices {
  policy: PracticeSelectionPolicy;
  collins: Collins;
  queue: JobQueue;
}

type Key = Pick<FlightEvent, "flightId" | "step" | "attempt" | "turnIndex" | "retry">;
type Attempt = (typeof PACKAGE_ATTEMPTS)[number];
type Ending = (typeof ENDINGS)[number];

// MVP §11, *The Run Harness*; CODING_STANDARDS.md: every step and job is safe to run twice
async function once(
  { store }: Services,
  request: FlightEvent,
  key: Key,
  make: () => Promise<FlightEvent>,
): Promise<FlightEvent> {
  const stored = await store.eventAt(request.pilotId, key);
  if (stored !== undefined) return stored;
  const event = await make();
  const written = await store.append(event);
  if (written.ok) return written.value;
  const raced = await store.eventAt(request.pilotId, key);
  if (raced === undefined) throw new Error(`the record refused "${key.step}": ${written.reasons.join("; ")}`);
  return raced;
}

const keyOf = (request: FlightEvent, step: Step, attempt = "") => ({
  flightId: request.flightId,
  step,
  attempt,
  turnIndex: 0,
  retry: 0,
});

async function requestOf(services: Services, flightId: string, job: string): Promise<FlightEvent> {
  const request = await services.store.requestOf(flightId);
  if (request === undefined) throw new Error(`a ${job} job points at no request`);
  return request;
}

// IF-04, IF-06; MVP §11, *The Run Harness*
async function hasEnded(services: Services, request: FlightEvent): Promise<boolean> {
  const record = await services.store.flight(request.pilotId, request.flightId);
  return record.some((e) => ENDINGS.some((step) => step === e.step));
}

// MVP §11, *The Run Harness*: one ending for one request, and the first stands
async function end(services: Services, request: FlightEvent, step: Ending, data: unknown): Promise<void> {
  if (await hasEnded(services, request)) return;
  const event = FlightEvent.parse({
    ...keyOf(request, step),
    pilotId: request.pilotId,
    at: services.clockAndIds.now(),
    data,
  });
  const written = await services.store.append(event);
  if (written.ok || (await hasEnded(services, request))) return;
  throw new Error(`the record refused "${step}": ${written.reasons.join("; ")}`);
}

export async function prepareFlight(services: Services, data: unknown): Promise<void> {
  const { flightId } = jobDataOf("prepare-flight", data);
  const request = await requestOf(services, flightId, "prepare-flight");
  const { pilotId } = request;
  const at = () => services.clockAndIds.now();
  const brief = await once(services, request, keyOf(request, "practice brief"), async () => ({
    ...keyOf(request, "practice brief"),
    step: "practice brief",
    pilotId,
    at: at(),
    data: await services.policy.briefFor(pilotId, flightId),
  }));
  if (brief.step !== "practice brief") throw new Error("the record holds no Practice Brief at its key");
  const { conceptId, seed } = brief.data.collinsRetrievalDirection;
  await once(services, request, keyOf(request, "bundle"), () =>
    Promise.resolve({
      ...keyOf(request, "bundle"),
      step: "bundle",
      pilotId,
      at: at(),
      data: composeBundle(services.collins, conceptId, seed),
    }),
  );
  await services.queue.send("package-attempt", { flightId, attempt: "1" });
}

// DC-17; SC §15.2; MVP §11, *The Run Harness*: what the Gate sent back is read from the record
async function sentBackBefore(
  services: Services,
  request: FlightEvent,
  attempt: Attempt,
): Promise<SentBack | undefined> {
  const previous = PACKAGE_ATTEMPTS[PACKAGE_ATTEMPTS.indexOf(attempt) - 1];
  if (previous === undefined) return undefined;
  const record = await services.store.flight(request.pilotId, request.flightId);
  const designer = record.find(
    (e) =>
      e.step === "package designer" &&
      e.attempt === previous &&
      (e.data.outcome === "accepted" || e.data.outcome === "delivered"),
  );
  if (designer?.step !== "package designer")
    throw new Error(`package ${attempt} finds no used Designer Output of package ${previous}`);
  return {
    designerKey: keyText(designer),
    output: DesignerOutput.parse(designer.data.output),
    report: qualityGateReport(record, previous),
  };
}

// SC §15.1, §15.2; DR-0005; MVP §11, *The Run Harness*: one job for each package attempt, three at most
export async function packageAttempt(services: Services, data: unknown): Promise<void> {
  const { flightId, attempt } = jobDataOf("package-attempt", data);
  const request = await requestOf(services, flightId, "package-attempt");
  if (await hasEnded(services, request)) return;
  const brief = await services.store.eventAt(request.pilotId, keyOf(request, "practice brief"));
  const bundle = await services.store.eventAt(request.pilotId, keyOf(request, "bundle"));
  if (brief?.step !== "practice brief" || bundle?.step !== "bundle")
    throw new Error("a package attempt finds no Practice Brief or bundle in the record");
  const sentBack = await sentBackBefore(services, request, attempt);
  const designed = await designPackage(services, brief, bundle, attempt, sentBack);
  if (designed.outcome !== "accepted") return end(services, request, "preparation failed", {});
  const { output, key: designerKey } = designed.generated;
  const checks = await once(services, request, keyOf(request, "code checks", attempt), () =>
    Promise.resolve({
      ...keyOf(request, "code checks", attempt),
      step: "code checks",
      pilotId: request.pilotId,
      at: services.clockAndIds.now(),
      data: { checks: runCodeChecks(output, brief.data, bundle.data) },
    }),
  );
  if (checks.step !== "code checks") throw new Error("the record holds no code checks at their key");
  const verdictKey = keyOf(request, "quality gate report", attempt);
  const report = await reviewPackage(services, brief, bundle, {
    attempt,
    designerKey,
    output,
    codeChecks: checks.data.checks,
    reportId: keyText(verdictKey),
  });
  if (report === undefined) return end(services, request, "preparation failed", {});
  await once(services, request, verdictKey, () =>
    Promise.resolve(
      FlightEvent.parse({
        ...verdictKey,
        pilotId: request.pilotId,
        at: services.clockAndIds.now(),
        data: gateVerdictOf(report),
      }),
    ),
  );
  if (report.verdict === "approve") return end(services, request, "package flown", { packageAttempt: attempt });
  const next = PACKAGE_ATTEMPTS[PACKAGE_ATTEMPTS.indexOf(attempt) + 1];
  if (next === undefined) return end(services, request, "package loop exhausted", {});
  await services.queue.send("package-attempt", { flightId, attempt: next });
}

// IF-04, IF-06; MVP §11, *The Run Harness*
export async function preparationFailed(services: Services, data: unknown): Promise<void> {
  const { flightId } = jobDataOf("preparation-failed", data);
  await end(services, await requestOf(services, flightId, "preparation-failed"), "preparation failed", {});
}
