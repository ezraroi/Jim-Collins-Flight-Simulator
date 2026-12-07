import { describe, expect, test } from "vitest";
import { Aim } from "@/authored/practice-brief.schema";
import { PACKAGE_DESIGNER_INPUT_CONTRACT } from "@/authored/package-designer-input-contract";
import { LlmComponent } from "@/authored/stamp.schema";
import { constitutionText, loadAuthoredTexts } from "./authored-texts";
import { assembleContext, type Sources } from "./context-assembler";
import { modelsOf } from "./models";

const TEXTS = loadAuthoredTexts();

const always = (): Sources =>
  Object.fromEntries(
    PACKAGE_DESIGNER_INPUT_CONTRACT.required
      .filter((r) => r.when.startsWith("always"))
      .map((r) => [
        r.artifact,
        {
          version: "1",
          content:
            r.artifact === "role-contract"
              ? "## Part 1. One\n\nnot sent\n\n## Part 2. Two\n\nsent\n\n---\n\n## Part 3. Three\n\nnot sent"
              : r.artifact === "collins-grounding-policy"
                ? "## Part 1. a\n\n## Part 2. b\n\n## Part 3. c\n\n## Part 4. d"
                : r.artifact === "practice-brief"
                  ? Object.fromEntries((r.fields ?? []).map((f) => [f, f]))
                  : r.artifact,
        },
      ]),
  );

describe("the Context Assembler builds each context under its Role Input Contract (SC §6.9, §11.4; MVP §11, *The Run Harness*)", () => {
  test("the context is named parts, and the request is rendered from them: Part 2 of the Role Contract as the system prompt, each other part as one block", () => {
    const context = assembleContext(PACKAGE_DESIGNER_INPUT_CONTRACT, always());
    expect(context.ok).toBe(true);
    if (!context.ok) return;
    expect(context.value.request.system).toBe("## Part 2. Two\n\nsent");
    expect(context.value.request.messages[0].content.map((b): unknown => JSON.parse(b.text))).toEqual(
      context.value.parts.filter((p) => p.artifact !== "role-contract"),
    );
  });

  test("an artifact that states no version is not ok", () => {
    const sources = { ...always(), "scenario-grammar": { version: undefined, content: "rules" } };
    expect(assembleContext(PACKAGE_DESIGNER_INPUT_CONTRACT, sources)).toEqual({
      ok: false,
      reasons: ["scenario-grammar states no version"],
    });
  });

  test("an input the contract does not require is not ok, never passed and ignored", () => {
    const sources = { ...always(), "package-quality-rubric": { version: "1", content: "how the Gate judges" } };
    expect(assembleContext(PACKAGE_DESIGNER_INPUT_CONTRACT, sources).ok).toBe(false);
  });

  test("an input required always and not loaded is not ok; a conditional one not loaded is left out", () => {
    const { "practice-brief": _brief, ...rest } = always();
    expect(assembleContext(PACKAGE_DESIGNER_INPUT_CONTRACT, rest).ok).toBe(false);
    const context = assembleContext(PACKAGE_DESIGNER_INPUT_CONTRACT, always());
    expect(context.ok && context.value.parts.some((p) => p.artifact === "rejected-package")).toBe(false);
  });

  test("a permitted field the artifact lacks is not ok", () => {
    const sources = { ...always(), "practice-brief": { version: "1", content: { aim: "x" } } };
    expect(assembleContext(PACKAGE_DESIGNER_INPUT_CONTRACT, sources).ok).toBe(false);
  });
});

describe("the texts the Context Assembler loads (INPUT_ARTIFACT_SOURCES; MVP §11, *The model*)", () => {
  test.each(Aim.options)("the Product Constitution's section for the aim %s is found, under its version", (aim) => {
    const found = constitutionText(TEXTS, aim);
    expect(found?.version).toMatch(/^\d+\.\d+$/);
    expect(found?.text.split("\n")[0]).toBe(`## ${aim.replace("PC §", "")}`);
  });

  test("MODELS names a model, an effort and a maximum output length for each LLM component, read from its Role Contract's header (MVP §11, *The model*)", () => {
    const models = modelsOf(TEXTS);
    expect(Object.keys(models).sort()).toEqual([...LlmComponent.options].sort());
    for (const choice of Object.values(models)) {
      expect(choice.model).toMatch(/^claude-/);
      expect(Number.isInteger(choice.maxOutputTokens) && choice.maxOutputTokens > 0).toBe(true);
    }
    const texts = new Map(TEXTS);
    texts.set(
      "runtime-role-contract.md",
      (texts.get("runtime-role-contract.md") ?? "").replace(
        /\*\*Maximum output tokens:\*\* `\d+`/,
        "**Maximum output tokens:** `123`",
      ),
    );
    expect(modelsOf(texts).Runtime.maxOutputTokens).toBe(123);
  });

  test("a Role Contract with no Model and Effort line stops the start", () => {
    const texts = new Map(TEXTS);
    texts.set("runtime-role-contract.md", "# Runtime Role Contract\n");
    expect(() => modelsOf(texts)).toThrow(/runtime-role-contract\.md/);
  });
});
