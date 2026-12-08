import { z } from "zod/v4";
import { INDUSTRIES, ORGANIZATIONAL_FORMS } from "./variation-policy";

export const FLIGHT_PACKAGE_SCHEMA_VERSION = "0.9";

const id = z.string().min(1);
const text = z.string().min(1);

/** PC §9 */
export const Capability = z.enum([
  "PC §9.1 Recognition",
  "PC §9.2 Conceptual accuracy",
  "PC §9.3 Discrimination",
  "PC §9.4 Investigation",
  "PC §9.5 Advisory intervention craft",
  "PC §9.6 Adaptive response",
  "PC §9.7 Transfer",
]);

/** SC §6.4; PC §11.2; MVP §7 */
export const FlightFormat = z.enum(["conversational simulation"]);

/** VP-01 */
const Organization = z
  .object({
    industry: z.enum(INDUSTRIES).describe("What the organization does. VP-01."),
    organizationalForm: z.enum(ORGANIZATIONAL_FORMS).describe("How it is owned and run. VP-01."),
  })
  .strict()
  .describe("Variation Policy, VP-01; PC §19.3.");

const References = z
  .object({
    capability: Capability.describe("The aimed capability. SC §8.2."),
    practiceFamilyId: id.optional().describe("Practice Family, when applicable. SC §8.2."),
    flightFormat: FlightFormat.describe("SC §8.2, §6.4."),
    practiceBriefId: id.describe("The Practice Brief this package was generated from. SC §8.2."),
    collinsEvidenceBundleId: id.describe("The Collins Evidence Bundle. SC §8.2, §8.7."),
  })
  .strict();

const FactSource = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("simulator-generated") }).strict(),
  z
    .object({
      kind: z.literal("graph-grounded"),
      sourceRef: id.describe("The source the fact came from. SG §1.6; SC §8.7."),
    })
    .strict(),
]);

const factBase = {
  id: id.describe("Identifier, unique within the Scenario World."),
  statement: text,
  source: FactSource.describe("Source status. SG §1.6; SC §8.2, §8.3."),
};

/** SG §1.6; SC §8.3 */
const Fact = z.discriminatedUnion("status", [
  z.object({ ...factBase, status: z.literal("initially-visible") }).strict(),
  z
    .object({
      ...factBase,
      status: z.literal("revealable"),
      revealCondition: text.optional().describe("Reveal condition. SG §1.6; SC §8.3."),
    })
    .strict(),
  z.object({ ...factBase, status: z.literal("explicitly-unknown") }).strict(),
  z.object({ ...factBase, status: z.literal("unavailable-to-client") }).strict(),
]);

const ScenarioWorld = z
  .object({
    facts: z.array(Fact).min(1),
    allowableDerivedConsequences: text.describe("SG §1.6; SC §8.3."),
    simulatedClient: z
      .object({
        name: text,
        role: text,
        permissibleBehavior: text.describe("SG §1.6; SC §8.3."),
      })
      .strict(),
  })
  .strict()
  .describe("Scenario World. SG §1.6; SC §8.3.");

const StrategicStructure = z
  .object({
    intended: text,
    rivalReadings: z.array(text).min(1),
    separatingFactIds: z.array(id).min(1),
  })
  .strict()
  .describe("Strategic structure. SG §1.5; SC §8.2.");

/** SG §1.8; SG-25 */
const SceneSource = z
  .object({
    kind: z.literal("simulated"),
    modelledOn: z.array(id).min(1).optional().describe("The Collins case the scene is modelled on. SG §1.8; PC §8.4."),
  })
  .strict();

/** SG §1.7; SC §8.4 */
const perturbationBase = { id, description: text };
const PerturbationInstance = z.discriminatedUnion("kind", [
  z.object({ ...perturbationBase, kind: z.literal("pressure") }).strict(),
  z
    .object({
      ...perturbationBase,
      kind: z.literal("fact"),
      introducesFactIds: z.array(id).min(1).describe("SG §1.7."),
    })
    .strict(),
  z.object({ ...perturbationBase, kind: z.literal("resistance") }).strict(),
  z.object({ ...perturbationBase, kind: z.literal("constraint") }).strict(),
]);

/** SC §8.5 */
const InteractionRequirements = z
  .object({
    requiredIndependentAttempts: z.number().int().min(0).optional(),
    requiredPerturbationTypes: z.array(text).optional(),
    requiredReperformance: text.optional(),
    minimumDistinctEvidenceOpportunities: z.number().int().min(0).optional(),
    coachingMustBePossible: z.boolean().optional(),
    beforeTargetCapabilityIsObservable: text.optional(),
    validSessionEndings: z.array(text).optional(),
  })
  .strict()
  .refine((r) => Object.keys(r).length > 0, {
    error: "Interaction Requirements are present but specify nothing",
  })
  .describe("Interaction Requirements. SC §8.5.");

/** SC §8.6 */
const EvaluationContract = z
  .object({
    observableEvidenceOfArrival: z.array(text).min(1),
    legitimateVariation: z.array(text),
    attractiveFailures: z
      .array(z.object({ id, description: text }).strict())
      .min(1)
      .describe("Scene-specific attractive failures. SC §8.6, §7.2."),
    evidenceRequiringAnotherAttempt: z.array(text),
    evidenceUnavailableFromThisFlight: z.array(text),
    conditionsForNotYetArrived: z.array(text),
    evaluatorLimits: z.array(text),
  })
  .strict()
  .describe("Evaluation Contract. SC §8.6.");

export const contentFields = {
  initialScene: text.describe("Initial scene. SG §1.1."),
  organization: Organization,
  pilotRole: text.describe("The pilot's role. SG §1.2."),
  consequentialTension: text.describe("SG §1.3."),
  requestedResponse: z
    .object({ request: text, constraint: text.optional() })
    .strict()
    .describe("Requested response. SG §1.4."),
  sceneSource: SceneSource.describe("SG §1.8."),
  strategicStructure: StrategicStructure,
  scenarioWorld: ScenarioWorld,
  validPerturbations: z.array(PerturbationInstance).describe("SG §1.7; SC §8.4."),
  interactionRequirements: InteractionRequirements,
  evaluationContract: EvaluationContract,
  runtimeBoundaries: z
    .array(text)
    .min(1)
    .describe(
      "Package-specific runtime boundaries: each names one thing the Runtime must not say or do in this scene, which would not hold for any other scene. SC §8.2; RB-07; RC-04.",
    ),
};

type ContentShape = z.infer<z.ZodObject<typeof contentFields>>;

const unique = (ctx: z.RefinementCtx, ids: string[], path: (string | number)[], what: string) => {
  ids.forEach((value, i) => {
    if (ids.indexOf(value) !== i) {
      ctx.addIssue({ code: "custom", path: [...path, i, "id"], message: `duplicate ${what} id "${value}"` });
    }
  });
};

/** SC §15.3: the rules on the Scenario World and the strategic structure, which the Package Designer's first turn writes */
export const worldRules = (pkg: Pick<ContentShape, "scenarioWorld" | "strategicStructure">, ctx: z.RefinementCtx) => {
  unique(
    ctx,
    pkg.scenarioWorld.facts.map((f) => f.id),
    ["scenarioWorld", "facts"],
    "fact",
  );
  const factIds = new Set(pkg.scenarioWorld.facts.map((f) => f.id));
  pkg.strategicStructure.separatingFactIds.forEach((factId, i) => {
    if (!factIds.has(factId)) {
      ctx.addIssue({
        code: "custom",
        path: ["strategicStructure", "separatingFactIds", i],
        message: `separating fact "${factId}" is not in the Scenario World`,
      });
    }
  });
};

/** SC §15.3: the rules on the perturbations and the Evaluation Contract, which the Package Designer's second turn writes */
export const designRules = (
  pkg: Pick<ContentShape, "validPerturbations" | "evaluationContract">,
  ctx: z.RefinementCtx,
) => {
  unique(
    ctx,
    pkg.validPerturbations.map((p) => p.id),
    ["validPerturbations"],
    "perturbation",
  );
  unique(
    ctx,
    pkg.evaluationContract.attractiveFailures.map((f) => f.id),
    ["evaluationContract", "attractiveFailures"],
    "attractive failure",
  );
};

/** SC §8.3, §15.3: the rules that join the perturbations to the Scenario World, across the Package Designer's two turns */
export const seamRules = (pkg: Pick<ContentShape, "scenarioWorld" | "validPerturbations">, ctx: z.RefinementCtx) => {
  const factIds = new Set(pkg.scenarioWorld.facts.map((f) => f.id));
  pkg.validPerturbations.forEach((perturbation, i) => {
    if (perturbation.kind !== "fact") return;
    perturbation.introducesFactIds.forEach((factId, j) => {
      if (!factIds.has(factId)) {
        ctx.addIssue({
          code: "custom",
          path: ["validPerturbations", i, "introducesFactIds", j],
          message: `introduced fact "${factId}" is not in the Scenario World`,
        });
      }
    });
  });
  const introduced = new Set(pkg.validPerturbations.flatMap((p) => (p.kind === "fact" ? p.introducesFactIds : [])));
  pkg.scenarioWorld.facts.forEach((fact, i) => {
    if (fact.status === "revealable" && !fact.revealCondition && !introduced.has(fact.id)) {
      ctx.addIssue({
        code: "custom",
        path: ["scenarioWorld", "facts", i, "revealCondition"],
        message: `revealable fact "${fact.id}" has no reveal condition and no perturbation introduces it`,
      });
    }
  });
};

/** SC §15.3 */
const packageRules = (pkg: ContentShape, ctx: z.RefinementCtx) => {
  worldRules(pkg, ctx);
  designRules(pkg, ctx);
  seamRules(pkg, ctx);
};

/** MVP §5 */
export const FlightPackageContent = z.object(contentFields).strict().check(z.superRefine(packageRules));

/** SC §8.2; MVP §5 */
export const FlightPackage = z
  .object({
    id: id.describe("Code gives it from the Package Designer's event key."),
    references: References.describe("Code fills it from the Practice Brief and the bundle. SC §8.2."),
    ...contentFields,
  })
  .strict()
  .check(z.superRefine(packageRules));

export type FlightPackageContent = z.infer<typeof FlightPackageContent>;
export type FlightPackage = z.infer<typeof FlightPackage>;
