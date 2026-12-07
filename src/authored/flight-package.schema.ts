/**
 * Flight Package schema, version 0.7.
 *
 * Shape only. A field that carries domain meaning cites where that meaning is
 * stated: an element of the scenario grammar (scenario-grammar.md, "SG §1.x"),
 * or a clause of the System Constitution ("SC") or Product Constitution ("PC").
 * A domain meaning stated only here is a defect (SC §5.2). Identifiers and
 * names are mechanics and cite nothing.
 *
 * Two shapes. `FlightPackageContent` is what the Package Designer writes: the
 * scene and everything in it, and no identifier code already knows.
 * `FlightPackage` is the package code builds from it (flight-record-views.ts):
 * the content with the package's ID, from its event's key, and its
 * `references`, from the Practice Brief and the bundle the flight record holds
 * (SC §8.2). Each fact is stored once (flight-record.schema.ts).
 *
 * The package holds no version stamp. No model writes its own stamp: code
 * records the Package Designer's output with a stamp on its model-call event
 * (stamp.schema.ts; MVP §11).
 */
import { z } from "zod/v4";
import { INDUSTRIES, ORGANIZATIONAL_FORMS } from "./variation-policy";

export const FLIGHT_PACKAGE_SCHEMA_VERSION = "0.7";

const id = z.string().min(1);
const text = z.string().min(1);

/** PC §9's seven, as written. No Capability Definition exists; the reference is to the PC section. */
export const Capability = z.enum([
  "PC §9.1 Recognition",
  "PC §9.2 Conceptual accuracy",
  "PC §9.3 Discrimination",
  "PC §9.4 Investigation",
  "PC §9.5 Advisory intervention craft",
  "PC §9.6 Adaptive response",
  "PC §9.7 Transfer",
]);

/** SC §6.4, PC §11.2. The MVP flies one format (MVP §7); a second joins this list when one is built. */
export const FlightFormat = z.enum(["conversational simulation"]);

/** The organization the scene depicts, declared from the Variation Policy's two closed lists. VP-01. */
export const Organization = z
  .object({
    industry: z.enum(INDUSTRIES).describe("What the organization does. VP-01."),
    organizationalForm: z.enum(ORGANIZATIONAL_FORMS).describe("How it is owned and run. VP-01."),
  })
  .strict()
  .describe("Variation Policy, VP-01; PC §19.3.");

export const References = z
  .object({
    capability: Capability.describe("The aimed capability. SC §8.2."),
    practiceFamilyId: id.optional().describe("Practice Family, when applicable. SC §8.2."),
    flightFormat: FlightFormat.describe("SC §8.2, §6.4."),
    practiceBriefId: id.describe("The Practice Brief this package was generated from. SC §8.2."),
    collinsEvidenceBundleId: id.describe("The Collins Evidence Bundle. SC §8.2, §8.7."),
  })
  .strict();

export const FactSource = z.discriminatedUnion("kind", [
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

/** The four fact statuses of SG §1.6, from SC §8.3. */
export const Fact = z.discriminatedUnion("status", [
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

export const ScenarioWorld = z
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

export const StrategicStructure = z
  .object({
    intended: text,
    rivalReadings: z.array(text).min(1),
    separatingFactIds: z.array(id).min(1),
  })
  .strict()
  .describe("Strategic structure. SG §1.5; SC §8.2.");

/**
 * SG §1.8. Every scene in the MVP is simulated: no scene depicts a real
 * organization (SG-25), and every case in the product's copy of the Collins
 * graph is a real company's generated report, so a scene cannot be sourced from
 * one. A scene modelled on a case names it. A second kind is added when one can
 * exist.
 */
export const SceneSource = z
  .object({
    kind: z.literal("simulated"),
    modelledOn: z.array(id).min(1).optional().describe("The Collins case the scene is modelled on. SG §1.8; PC §8.4."),
  })
  .strict();

/** The four kinds of SG §1.7, from SC §8.4. A perturbation that is a fact names the facts it introduces. */
const perturbationBase = { id, description: text };
export const Perturbation = z.discriminatedUnion("kind", [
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

/** SC §8.5. Each item is one that section says Interaction Requirements "may specify". */
export const InteractionRequirements = z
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
    message: "Interaction Requirements are present but specify nothing",
  })
  .describe("Interaction Requirements. SC §8.5.");

/** SC §8.6. The seven items that section lists. Whether an empty list is acceptable is a judgment, not a shape. */
export const EvaluationContract = z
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

const contentFields = {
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
  validPerturbations: z.array(Perturbation).describe("SG §1.7; SC §8.4."),
  interactionRequirements: InteractionRequirements,
  evaluationContract: EvaluationContract,
  runtimeBoundaries: z
    .array(text)
    .min(1)
    .describe("Package-specific runtime boundaries: each names one thing the Runtime must not say or do in this scene, which would not hold for any other scene. SC §8.2; RB-07; RC-04."),
};

type ContentShape = z.infer<z.ZodObject<typeof contentFields>>;

/** Mechanical checks (SC §15.3) on what the package alone can settle. */
const packageRules = (pkg: ContentShape, ctx: z.RefinementCtx) => {
    // Identifiers are unique, and separating facts and perturbation-introduced facts exist in the
    // Scenario World. The package's references are code's, filled from the flight record, so none can fail to resolve.
    const unique = (ids: string[], path: (string | number)[], what: string) => {
      ids.forEach((value, i) => {
        if (ids.indexOf(value) !== i) {
          ctx.addIssue({ code: "custom", path: [...path, i, "id"], message: `duplicate ${what} id "${value}"` });
        }
      });
    };
    unique(pkg.validPerturbations.map((p) => p.id), ["validPerturbations"], "perturbation");
    pkg.validPerturbations.forEach((perturbation, i) => {
      if (perturbation.kind !== "fact") return;
      perturbation.introducesFactIds.forEach((factId, j) => {
        if (!pkg.scenarioWorld.facts.some((fact) => fact.id === factId)) {
          ctx.addIssue({
            code: "custom",
            path: ["validPerturbations", i, "introducesFactIds", j],
            message: `introduced fact "${factId}" is not in the Scenario World`,
          });
        }
      });
    });
    unique(
      pkg.evaluationContract.attractiveFailures.map((f) => f.id),
      ["evaluationContract", "attractiveFailures"],
      "attractive failure",
    );
    const factIds = new Set<string>();
    pkg.scenarioWorld.facts.forEach((fact, i) => {
      if (factIds.has(fact.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["scenarioWorld", "facts", i, "id"],
          message: `duplicate fact id "${fact.id}"`,
        });
      }
      factIds.add(fact.id);
    });
    // SC §8.3: a revealable fact carries a reveal condition unless a valid perturbation introduces it.
    const introduced = new Set(
      pkg.validPerturbations.flatMap((p) => (p.kind === "fact" ? p.introducesFactIds : [])),
    );
    pkg.scenarioWorld.facts.forEach((fact, i) => {
      if (fact.status === "revealable" && !fact.revealCondition && !introduced.has(fact.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["scenarioWorld", "facts", i, "revealCondition"],
          message: `revealable fact "${fact.id}" has no reveal condition and no perturbation introduces it`,
        });
      }
    });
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

/** What the Package Designer writes: the package's content, with no identifier code knows. */
export const FlightPackageContent = z.object(contentFields).strict().superRefine(packageRules);

/** The package as code builds it: the content, with its ID and its references (SC §8.2). */
export const FlightPackage = z
  .object({
    id: id.describe("Code gives it from the Package Designer's event key."),
    references: References.describe("Code fills it from the Practice Brief and the bundle. SC §8.2."),
    ...contentFields,
  })
  .strict()
  .superRefine(packageRules);

export type FlightPackageContent = z.infer<typeof FlightPackageContent>;
export type FlightPackage = z.infer<typeof FlightPackage>;
