// MVP §5, rows 1, 2, 3 and 4; MVP §11, *The Run Harness*, *How the application runs*, L2, L4; SC §15; CG-01, CG-11; IF-06
import { FlightEvent, keyOf as keyText, type Step } from "@/authored/flight-record.schema";
import type { Collins } from "./collins";
import { composeBundle } from "./compose-bundle";
import { designPackage, type DesignServices, type SentBack } from "./design-package";
import { runCodeChecks } from "./gate-code-checks";
import { gateVerdictOf } from "./gate-verdict";
import { jobDataOf } from "./jobs";
import type { PracticeSelectionPolicy } from "./practice-selection-policy";
import type { BriefEvent, BundleEvent } from "./preparation-sources";
import { PACKAGE_ATTEMPTS } from "./retry";
import { reviewPackage } from "./review-package";

interface Services extends DesignServices {
  policy: PracticeSelectionPolicy;
  collins: Collins;
}

type Key = Pick<FlightEvent, "flightId" | "step" | "attempt" | "turnIndex" | "retry">;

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

// IF-04, IF-06; MVP §11, *The Run Harness*
const ENDS = ["package flown", "package loop exhausted", "preparation failed"] as const satisfies readonly Step[];

async function hasEnded(services: Services, request: FlightEvent): Promise<boolean> {
  const record = await services.store.flight(request.pilotId, request.flightId);
  return record.some((e) => ENDS.some((step) => step === e.step));
}

// MVP §11, *The Run Harness*
async function write(services: Services, request: FlightEvent, key: Key, data: unknown): Promise<void> {
  await once(services, request, key, () =>
    Promise.resolve(FlightEvent.parse({ ...key, pilotId: request.pilotId, at: services.clockAndIds.now(), data })),
  );
}

export async function prepareFlight(services: Services, data: unknown): Promise<void> {
  const { flightId } = jobDataOf("prepare-flight", data);
  const request = await services.store.requestOf(flightId);
  if (request === undefined) throw new Error("a prepare-flight job points at no request");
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
  const bundle = await once(services, request, keyOf(request, "bundle"), () =>
    Promise.resolve({
      ...keyOf(request, "bundle"),
      step: "bundle",
      pilotId,
      at: at(),
      data: composeBundle(services.collins, conceptId, seed),
    }),
  );
  if (bundle.step !== "bundle") throw new Error("the record holds no bundle at its key");
  await packageLoop(services, request, brief, bundle);
}

// SC §15.1, §15.2; DR-0005; MVP §11, *The Run Harness*: three Flight Packages at most
async function packageLoop(
  services: Services,
  request: FlightEvent,
  brief: BriefEvent,
  bundle: BundleEvent,
): Promise<void> {
  let sentBack: SentBack | undefined;
  for (const attempt of PACKAGE_ATTEMPTS) {
    const designed = await designPackage(services, brief, bundle, attempt, sentBack);
    if (designed.outcome !== "accepted") return writePreparationFailed(services, request);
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
    if (report === undefined) return writePreparationFailed(services, request);
    await write(services, request, verdictKey, gateVerdictOf(report));
    if (report.verdict === "approve")
      return write(services, request, keyOf(request, "package flown"), { packageAttempt: attempt });
    sentBack = { designerKey, output, report };
  }
  await write(services, request, keyOf(request, "package loop exhausted"), {});
}

// IF-04, IF-06; MVP §11, *The Run Harness*
async function writePreparationFailed(services: Services, request: FlightEvent): Promise<void> {
  if (await hasEnded(services, request)) return;
  await write(services, request, keyOf(request, "preparation failed"), {});
}

// IF-04, IF-06; MVP §11, *The Run Harness*
export async function preparationFailed(services: Services, data: unknown): Promise<void> {
  const { flightId } = jobDataOf("preparation-failed", data);
  const request = await services.store.requestOf(flightId);
  if (request === undefined) throw new Error("a preparation-failed job points at no request");
  await writePreparationFailed(services, request);
}
