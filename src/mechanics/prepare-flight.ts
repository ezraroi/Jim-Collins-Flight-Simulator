import { ENDINGS, FlightEvent, keyOf, type FlightRecord, type Key } from "@/authored/flight-record.schema";
import { composeBundle, groundingPolicyVersionOf } from "./compose-bundle";
import { designPackage, type DesignServices, type SentBack } from "./design-package";
import {
  designerOutput,
  eventsOf,
  hasStep,
  languageOf,
  qualityGateReport,
  standingPreparation,
} from "./flight-record-views";
import { appendOrThrow, keyAt, type AndThen, type FlightRecordStore } from "./flight-record-store";
import { runCodeChecks } from "./gate-code-checks";
import { gateVerdictOf } from "./gate-verdict";
import { jobDataOf, type Connection, type JobQueue } from "./jobs";
import { meets, neededBy, preparationStands, storedPackageFor, type PackageStoreServices } from "./package-store";
import type { PracticeSelectionPolicy } from "./practice-selection-policy";
import type { BriefEvent } from "./preparation-sources";
import { PACKAGE_ATTEMPTS } from "./retry";
import { reviewPackage } from "./review-package";

interface Services extends DesignServices, PackageStoreServices {
  policy: PracticeSelectionPolicy;
  queue: JobQueue;
}

type Attempt = (typeof PACKAGE_ATTEMPTS)[number];
type Ending = (typeof ENDINGS)[number];

// ADR 0003
interface Preparing {
  pilotId: string;
  flightId: string;
  preparationId: string | undefined;
}

// MVP §11, *The Run Harness*
async function once(
  { store }: Services,
  pilotId: string,
  key: Key,
  make: () => Promise<unknown>,
  andThen?: AndThen,
): Promise<FlightEvent> {
  const stored = await store.eventAt(pilotId, key);
  return stored ?? appendOrThrow(store, await make(), andThen);
}

// SC §16.8
async function pilotOf(services: Services, flightId: string, job: string): Promise<string> {
  const pilotId = await services.store.pilotOf(flightId);
  if (pilotId === undefined) throw new Error(`a ${job} job points at no flight`);
  return pilotId;
}

const isOver = (flight: FlightRecord) => ENDINGS.some((step) => hasStep(flight, step));

// MVP §8; ADR 0003
async function isSetAside(
  services: Services,
  store: FlightRecordStore,
  flight: FlightRecord,
  { pilotId, preparationId }: Preparing,
): Promise<boolean> {
  const standing = preparationStands(services, flight);
  if (standing.stands === "none") return false;
  const language = await neededLanguage(store, pilotId, flight);
  if (preparationId === undefined) return meets(standing, language);
  return standingPreparation(flight) !== preparationId || standing.language !== language;
}

async function end(services: Services, { pilotId, flightId, preparationId }: Preparing, step: Ending, data: unknown) {
  await services.store.underPilotLock(pilotId, async (store) => {
    const flight = await store.flight(pilotId, flightId);
    if (isOver(flight) || (await isSetAside(services, store, flight, { pilotId, flightId, preparationId }))) return;
    if (step === "package flown" && !hasStep(flight, "request")) return;
    await appendOrThrow(store, { ...keyAt(flightId, step), pilotId, at: services.clockAndIds.now(), data });
  });
}

// MVP §8
export async function prepareNextFlight(services: Services, data: unknown): Promise<void> {
  const ended = jobDataOf("prepare-next-flight", data);
  const pilotId = await pilotOf(services, ended.flightId, "prepare-next-flight");
  const { clockAndIds, policy, queue } = services;
  const brief = await policy.briefFor(pilotId, clockAndIds.newId());
  await services.store.underPilotLock(pilotId, async (store) => {
    const last = (await store.pilotFlights(pilotId, ["request", "practice brief"])).at(-1)?.[0];
    if (last?.flightId !== ended.flightId) return;
    const flightId = clockAndIds.newId();
    await appendOrThrow(
      store,
      { ...keyAt(flightId, "practice brief"), pilotId, at: clockAndIds.now(), data: brief },
      (connection) => queue.send("prepare-flight", { flightId }, connection),
    );
  });
}

// MVP §8; IF-38
async function neededLanguage(store: FlightRecordStore, pilotId: string, flight: FlightRecord) {
  if (hasStep(flight, "request")) return languageOf(flight);
  const last = (await store.pilotFlights(pilotId, ["request"])).at(-1);
  if (last === undefined) throw new Error("a next flight follows no flight the pilot asked for");
  return languageOf(last);
}

// MVP §8; MVP §11, *The Run Harness*; ADR 0003
async function meetNeed(
  services: Services,
  store: FlightRecordStore,
  connection: Connection,
  need: BriefEvent,
): Promise<void> {
  const { pilotId, flightId } = need;
  const at = () => services.clockAndIds.now();
  const flight = await store.flight(pilotId, flightId);
  // L8
  const underWay = eventsOf(flight, "bundle").some((e) => e.preparationId === undefined);
  if (isOver(flight) || underWay) return;
  const language = await neededLanguage(store, pilotId, flight);
  const standing = preparationStands(services, flight);
  const fly = (packageAttempt: string) =>
    hasStep(flight, "request")
      ? appendOrThrow(store, { ...keyAt(flightId, "package flown"), pilotId, at: at(), data: { packageAttempt } })
      : undefined;
  if (meets(standing, language)) {
    if (standing.stands === "ready") await fly(standing.packageAttempt);
    return;
  }
  const choose = async (preparationId: string, from: "the package store" | "generation") => {
    const attempt = String(eventsOf(flight, "preparation chosen").length + 1);
    const key = keyAt(flightId, "preparation chosen", { attempt });
    await appendOrThrow(store, { ...key, pilotId, at: at(), data: { preparationId, from } });
  };
  const stored = await storedPackageFor({ ...services, store }, need, language);
  if (stored !== undefined) {
    await choose(stored.preparationId, "the package store");
    await fly(stored.packageAttempt);
    return;
  }
  const preparationId = services.clockAndIds.newId();
  await choose(preparationId, "generation");
  const { conceptId, seed } = need.data.collinsRetrievalDirection;
  const opening = [
    ["preparation opened", { language }],
    ["practice brief", need.data],
    ["bundle", composeBundle(services.collins, groundingPolicyVersionOf(services.texts), conceptId, seed)],
  ] as const;
  for (const [step, data] of opening)
    await appendOrThrow(store, { ...keyAt(flightId, step, { preparationId }), pilotId, at: at(), data });
  await services.queue.send("package-attempt", { flightId, preparationId, attempt: "1" }, connection);
}

export async function prepareFlight(services: Services, data: unknown): Promise<void> {
  const { flightId } = jobDataOf("prepare-flight", data);
  const pilotId = await pilotOf(services, flightId, "prepare-flight");
  const { clockAndIds, policy } = services;
  const key = keyAt(flightId, "practice brief");
  await once(services, pilotId, key, async () => ({
    ...key,
    pilotId,
    at: clockAndIds.now(),
    data: await policy.briefFor(pilotId, clockAndIds.newId()),
  }));
  await services.store.underPilotLock(pilotId, async (store, connection) => {
    const need = neededBy(await store.flight(pilotId, flightId, ["practice brief"]));
    if (need === undefined) throw new Error("the record holds no Practice Brief at its key");
    await meetNeed(services, store, connection, need);
  });
}

async function sentBackBefore(
  services: Services,
  preparing: Preparing,
  attempt: Attempt,
): Promise<SentBack | undefined> {
  const previous = PACKAGE_ATTEMPTS[PACKAGE_ATTEMPTS.indexOf(attempt) - 1];
  if (previous === undefined) return undefined;
  const record = await services.store.preparationOf(preparing);
  const designed = designerOutput(record, previous);
  return { designerKey: designed.key, output: designed.output, report: qualityGateReport(record, previous) };
}

export async function packageAttempt(services: Services, data: unknown): Promise<void> {
  const { flightId, preparationId, attempt } = jobDataOf("package-attempt", data);
  const pilotId = await pilotOf(services, flightId, "package-attempt");
  const preparing = { pilotId, flightId, preparationId };
  const { store, clockAndIds } = services;
  const flight = await store.flight(pilotId, flightId, [...ENDINGS, "request", "preparation chosen"]);
  if (isOver(flight) && standingPreparation(flight) === preparationId) return;
  const preparation = await store.preparationOf(preparing);
  const brief = eventsOf(preparation, "practice brief")[0];
  const bundle = eventsOf(preparation, "bundle")[0];
  if (brief === undefined || bundle === undefined)
    throw new Error("a package attempt finds no Practice Brief or bundle in the record");
  const sentBack = await sentBackBefore(services, preparing, attempt);
  const language = eventsOf(preparation, "preparation opened")[0]?.data.language ?? languageOf(flight);
  const designed = await designPackage(services, brief, bundle, language, attempt, sentBack);
  if (!designed.ok) return end(services, preparing, "preparation failed", {});
  const { output, key: designerKey } = designed.value;
  const checksKey = keyAt(flightId, "code checks", { attempt, preparationId });
  const checks = await once(services, pilotId, checksKey, () =>
    Promise.resolve({
      ...checksKey,
      pilotId,
      at: clockAndIds.now(),
      data: { checks: runCodeChecks(output, brief.data, bundle.data) },
    }),
  );
  if (checks.step !== "code checks") throw new Error("the record holds no code checks at their key");
  const verdictKey = keyAt(flightId, "quality gate report", { attempt, preparationId });
  const report = await reviewPackage(services, brief, bundle, language, {
    attempt,
    designerKey,
    output,
    codeChecks: checks.data.checks,
    reportId: keyOf(verdictKey),
  });
  if (report === undefined) return end(services, preparing, "preparation failed", {});
  const next = report.verdict === "approve" ? undefined : PACKAGE_ATTEMPTS[PACKAGE_ATTEMPTS.indexOf(attempt) + 1];
  await once(
    services,
    pilotId,
    verdictKey,
    () => Promise.resolve({ ...verdictKey, pilotId, at: clockAndIds.now(), data: gateVerdictOf(report) }),
    next === undefined
      ? undefined
      : (connection) =>
          services.queue.send(
            "package-attempt",
            { flightId, attempt: next, ...(preparationId === undefined ? {} : { preparationId }) },
            connection,
          ),
  );
  if (report.verdict === "approve") return end(services, preparing, "package flown", { packageAttempt: attempt });
  if (next === undefined) return end(services, preparing, "package loop exhausted", {});
}

export async function preparationFailed(services: Services, data: unknown): Promise<void> {
  const { flightId, preparationId } = jobDataOf("preparation-failed", data);
  const pilotId = await pilotOf(services, flightId, "preparation-failed");
  await end(services, { pilotId, flightId, preparationId }, "preparation failed", {});
}
