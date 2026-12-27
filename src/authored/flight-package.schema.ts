import { z } from "zod/v4";
import { INDUSTRIES, ORGANIZATIONAL_FORMS } from "./variation-policy";

export const FLIGHT_PACKAGE_SCHEMA_VERSION = "0.16";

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

const organizationName = text.describe("The fictional organization's name, the same name the scene uses. DC-01.");
const organization = <N extends z.ZodType>(name: N) =>
  z
    .object({
      // DC-01; IF-07
      name,
      // VP-01
      industry: z.enum(INDUSTRIES).describe("What the organization does. VP-01."),
      // VP-01
      organizationalForm: z.enum(ORGANIZATIONAL_FORMS).describe("How it is owned and run. VP-01."),
    })
    .strict()
    // PC §19.3
    .describe("The scene's organization: its name, and the industry and organizational form VP-01 asks for.");

const DesignerOrganization = organization(organizationName);
/** IF-07; #157 */
const Organization = organization(organizationName.optional());

const References = z
  .object({
    // SC §8.2
    capability: Capability.describe("The aimed capability."),
    // SC §8.2
    practiceFamilyId: id.optional().describe("Practice Family, when applicable."),
    // SC §8.2, §6.4
    flightFormat: FlightFormat,
    // SC §8.2
    practiceBriefId: id.describe("The Practice Brief this package was generated from."),
    // SC §8.2, §8.7
    collinsEvidenceBundleId: id.describe("The Collins Evidence Bundle."),
  })
  .strict();

const FactSource = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("simulator-generated") }).strict(),
  z
    .object({
      kind: z.literal("graph-grounded"),
      // SG §1.6; SC §8.7
      sourceRef: id.describe("The node ID of the bundle node the fact came from. CG-20."),
    })
    .strict(),
]);

const factBase = {
  id: id.describe("Identifier, unique within the Scenario World."),
  statement: text,
  // SG §1.6; SC §8.2, §8.3
  source: FactSource.describe("Source status."),
};

/** SG §1.6; SC §8.3 */
const Fact = z.discriminatedUnion("status", [
  z
    .object({
      ...factBase,
      // SG §1.6
      status: z
        .literal("initially-visible")
        .describe(
          "The initial scene tells this fact: nothing missing from the scene would change the pilot's advice. A fact the scene does not tell has another status.",
        ),
    })
    .strict(),
  z
    .object({
      ...factBase,
      status: z.literal("revealable"),
      // SG §1.6; SC §8.3
      revealCondition: text.optional().describe("Reveal condition."),
    })
    .strict(),
  z.object({ ...factBase, status: z.literal("explicitly-unknown") }).strict(),
  z.object({ ...factBase, status: z.literal("unavailable-to-client") }).strict(),
]);

const designedClient = {
  // SG §1.6; IF-07
  jobTitle: text.describe("The client's job title, as it would appear on a business card. DC-01."),
  // SG §1.6; SC §8.3
  permissibleBehavior: text.describe(
    "How the client speaks and behaves, with any background that only colours it. The pilot never sees it. DC-01.",
  ),
};

const scenarioWorld = <C extends z.ZodType>(simulatedClient: C) =>
  z
    .object({
      facts: z.array(Fact).min(1),
      // SG §1.6; SC §8.3
      allowableDerivedConsequences: text,
      simulatedClient,
    })
    .strict()
    // SG §1.6; SC §8.3
    .describe("Scenario World.");

const ScenarioWorld = scenarioWorld(
  z
    .object({
      // PS-13
      name: text.describe("Code writes it from the Practice Brief's simulatedClientName."),
      ...designedClient,
    })
    .strict(),
);

const DesignerScenarioWorld = scenarioWorld(z.object(designedClient).strict());

const StrategicStructure = z
  .object({
    intended: text,
    rivalReadings: z.array(text).min(1),
    separatingFactIds: z
      .array(id)
      .min(1)
      .describe(
        "Facts a pilot can reach: each is initially visible or revealable, never explicitly unknown or unavailable to the client. DC-25.",
      ),
  })
  .strict()
  // SG §1.5; SC §8.2
  .describe("Strategic structure.");

/** SG §1.8; SG-25 */
const SceneSource = z
  .object({
    kind: z.literal("simulated"),
    modelledOn: z
      .array(id)
      .min(1)
      .optional()
      // SG §1.8; PC §8.4
      .describe("The node ID of each bundle case the scene is modelled on. CG-20."),
  })
  .strict();

/** SG §1.7; SC §8.4 */
const perturbationBase = { id, description: text };
const introducesFactIds = z.array(id);
const PRESSES_ONLY =
  "Every fact the client states in it that the opening card does not show, by ID, each already in the Scenario World. Empty when the client states none and only presses, objects, asks, or limits this conversation.";
const PerturbationInstance = z.discriminatedUnion("kind", [
  z
    .object({
      ...perturbationBase,
      kind: z.literal("pressure"),
      introducesFactIds: introducesFactIds.describe(PRESSES_ONLY),
    })
    .strict(),
  z
    .object({
      ...perturbationBase,
      kind: z.literal("fact"),
      // SG §1.7
      introducesFactIds: z.array(id).min(1),
    })
    .strict(),
  z.object({ ...perturbationBase, kind: z.literal("resistance"), introducesFactIds }).strict(),
  z.object({ ...perturbationBase, kind: z.literal("constraint"), introducesFactIds }).strict(),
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
  // SC §8.5
  .describe("Interaction Requirements.");

/** SC §8.6 */
const EvaluationContract = z
  .object({
    observableEvidenceOfArrival: z.array(text).min(1),
    legitimateVariation: z.array(text),
    attractiveFailures: z
      .array(z.object({ id, description: text }).strict())
      .min(1)
      // SC §8.6, §7.2
      .describe("Scene-specific attractive failures."),
    evidenceRequiringAnotherAttempt: z.array(text),
    evidenceUnavailableFromThisFlight: z.array(text),
    conditionsForNotYetArrived: z.array(text),
    evaluatorLimits: z.array(text),
  })
  .strict()
  // SC §8.6
  .describe("Evaluation Contract.");

const contentFields = {
  // SG §1.1
  initialScene: text.describe(
    "Initial scene: what the pilot reads before the client's first message. It gives every initially visible fact.",
  ),
  organization: Organization,
  // SG §1.2
  pilotRole: text.describe("The pilot's role."),
  // SG §1.3
  consequentialTension: text,
  requestedResponse: z
    .object({ request: text, constraint: text.optional() })
    .strict()
    // SG §1.4
    .describe("Requested response."),
  // SG §1.8
  sceneSource: SceneSource,
  strategicStructure: StrategicStructure,
  scenarioWorld: ScenarioWorld,
  // SG §1.7; SC §8.4
  validPerturbations: z.array(PerturbationInstance),
  interactionRequirements: InteractionRequirements,
  evaluationContract: EvaluationContract,
};

/** PS-13 */
export const designerContentFields = {
  ...contentFields,
  organization: DesignerOrganization,
  scenarioWorld: DesignerScenarioWorld,
};

type ContentShape = z.infer<z.ZodObject<typeof designerContentFields>>;

const unique = (ctx: z.RefinementCtx, ids: string[], path: (string | number)[], what: string) => {
  ids.forEach((value, i) => {
    if (ids.indexOf(value) !== i) {
      ctx.addIssue({ code: "custom", path: [...path, i, "id"], message: `duplicate ${what} id "${value}"` });
    }
  });
};

/** SC §15.3; DC-21 */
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

/** SC §15.3; DC-21 */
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

/** SC §8.3, §15.3; DC-21 */
const seamRules = (pkg: Pick<ContentShape, "scenarioWorld" | "validPerturbations">, ctx: z.RefinementCtx) => {
  const factIds = new Set(pkg.scenarioWorld.facts.map((f) => f.id));
  pkg.validPerturbations.forEach((perturbation, i) => {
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
  const introduced = new Set(pkg.validPerturbations.flatMap((p) => p.introducesFactIds));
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
const packageRules = (pkg: Omit<ContentShape, "organization">, ctx: z.RefinementCtx) => {
  worldRules(pkg, ctx);
  designRules(pkg, ctx);
  seamRules(pkg, ctx);
};

/** MVP §5; PS-13 */
export const DesignerPackageContent = z.object(designerContentFields).strict().check(z.superRefine(packageRules));

/** MVP §5; IF-07; #157 */
export const RecordedPackageContent = z.object({ ...contentFields, scenarioWorld: DesignerScenarioWorld }).strict();

/** SC §8.2; MVP §5 */
export const FlightPackage = z
  .object({
    id: id.describe("Code gives it from the Package Designer's event key."),
    // SC §8.2
    references: References.describe("Code fills it from the Practice Brief and the bundle."),
    ...contentFields,
  })
  .strict()
  .check(z.superRefine(packageRules));

export type DesignerPackageContent = z.infer<typeof DesignerPackageContent>;
export type RecordedPackageContent = z.infer<typeof RecordedPackageContent>;
export type FlightPackage = z.infer<typeof FlightPackage>;
