import assert from "node:assert/strict";
import { describe, expect, test } from "vitest";
import { Aim } from "@/authored/practice-brief.schema";
import {
  PACKAGE_DESIGNER_TURN_1_INPUT_CONTRACT,
  PACKAGE_DESIGNER_TURN_2_INPUT_CONTRACT,
} from "@/authored/package-designer-input-contract";
import { LlmComponent } from "@/authored/stamp.schema";
import { constitutionText, loadAuthoredTexts } from "./authored-texts";
import { RUNTIME_INPUT_CONTRACT } from "@/authored/runtime-input-contract";
import { assembleContext, continuedContext, type Context, type Conversation, type Sources } from "./context-assembler";
import { modelsOf } from "./models";

type Block = Context["request"]["messages"][number]["content"][number];
const textIn = (b: Block) => ("text" in b ? b.text : "");
const markIn = (b: Block | undefined) => (b !== undefined && "cache_control" in b ? b.cache_control : undefined);

const TEXTS = loadAuthoredTexts();

const always = (): Sources =>
  Object.fromEntries(
    PACKAGE_DESIGNER_TURN_1_INPUT_CONTRACT.required
      .filter((r) => r.when.startsWith("always"))
      .map((r) => [
        r.artifact,
        {
          version: "1",
          content:
            r.artifact === "role-contract"
              ? "## Part 1. One\n\nnot sent\n\n## Part 2. Two\n\nsent\n\n---\n\n## Part 3. Three\n\nnot sent"
              : r.fields?.every((f) => f.startsWith("Part"))
                ? "## Part 1. a\n\n## Part 2. b\n\n## Part 3. c\n\n## Part 4. d"
                : r.fields !== undefined
                  ? Object.fromEntries(r.fields.map((f) => [f, f]))
                  : r.artifact,
        },
      ]),
  );

describe("the Context Assembler builds each context under its Role Input Contract (SC §6.9, §11.4; MVP §11, *The Run Harness*)", () => {
  test("the context is named parts, and the request is rendered from them: Part 2 of the Role Contract as the system prompt, cached, and each other part as one tagged block of one user message, in the contract's order", () => {
    const context = assembleContext(PACKAGE_DESIGNER_TURN_1_INPUT_CONTRACT, {
      ...always(),
      "scenario-grammar": {
        version: "0.5",
        content: '## Part 1. A "quoted" rule\nwith <b>markup</b> & more\n\n## Part 2. b',
      },
    });
    expect(context.ok).toBe(true);
    if (!context.ok) return;
    expect(context.value.request.system).toEqual([
      { type: "text", text: "## Part 2. Two\n\nsent", cache_control: { type: "ephemeral", ttl: "1h" } },
    ]);
    const [message, ...more] = context.value.request.messages;
    expect(more).toEqual([]);
    expect(message?.role).toBe("user");
    const texts = message?.content.map(textIn) ?? [];
    expect(texts.map((t) => /^<artifact name="([^"]+)"/.exec(t)?.[1])).toEqual([
      "force-words",
      "flight-language-text",
      "scenario-grammar",
      "variation-policy",
      "collins-grounding-policy",
      "designer-output-schema",
      "flight-package-schema",
      "capability-text",
      "flight-format-text",
      "practice-brief",
      "collins-evidence-bundle",
      "designer-turn-1-schema",
    ]);
    expect(texts[2]).toBe(
      '<artifact name="scenario-grammar" version="0.5">\n## Part 1. A "quoted" rule\nwith <b>markup</b> & more\n\n## Part 2. b\n</artifact>',
    );
    expect(texts[4]).toBe(
      '<artifact name="collins-grounding-policy" version="1">\n## Part 1. a\n\n## Part 3. c\n\n## Part 4. d\n</artifact>',
    );
    expect(texts[9]).toMatch(/^<artifact name="practice-brief" version="1">\n\{\n {2}"id": "id",\n {2}"aim": "aim",\n/);
    expect(texts[9]).toMatch(/\n\}\n<\/artifact>$/);
    expect(message?.content.some((b) => markIn(b) !== undefined)).toBe(false);
  });

  describe("a conversation's request (MVP §11, *The model*)", () => {
    const runtimeSources: Sources = {
      "role-contract": { version: "0.7", content: "## Part 2. The contract\n\nYou are the Runtime." },
      "force-words": { version: "0.1", content: "## Part 1. Force" },
      "flight-language-text": { version: "0.1", content: "## Part 1. The language" },
      "flight-package": { version: "pkg", content: { id: "pkg" } },
      "capability-text": { version: "0.1", content: "## 9.4 Investigation" },
      "scaffold-ladder-text": { version: "0.1", content: "## 14.2 Scaffold ladder" },
      "collins-grounding-policy": {
        version: "0.6",
        content: "## Part 1. a\n\n## Part 2. b\n\n## Part 3. c\n\n## Part 4. d\n\n## Part 5. e",
      },
      "collins-evidence-bundle": { version: "bundle", content: { entries: [] } },
      "runtime-move-schema": { version: "schema", content: { type: "object" } },
      "run-state": { version: "read", content: { nextTurnIndex: 3, pilotRepliesSoFar: 2 } },
      "refused-runtime-turn": { version: "refused", content: [{ turn: {}, reasons: ["RC-03"] }] },
    };
    const conversation: Conversation = {
      turns: [
        { role: "assistant", texts: ['{"move":{"voice":"client"},"message":"One."}'] },
        { role: "user", texts: ["First reply."] },
        { role: "assistant", texts: ['{"replaced":true}', '{"move":{"voice":"simulator"},"message":"Two."}'] },
        { role: "user", texts: ["Second reply."] },
      ],
      replaced: ['{"text":"Thr","replaced":true}'],
    };
    const EACH_TURN = ["run-state", "refused-runtime-turn"] as const;
    const withTurns = (turns: Conversation): Sources => ({
      ...runtimeSources,
      "runtime-conversation-turns": { version: "read", content: turns },
    });
    const tagNames = (texts: string[]) => texts.map((t) => /^<artifact name="([^"]+)"/.exec(t)?.[1] ?? t);

    test("the material parts open the first user message; the turns follow, alternating; the final user turn holds the pilot's latest message, what streamed of a replaced attempt, then the parts that change each turn; breakpoints sit on the system prompt, the last material part and the pilot's latest message", () => {
      const context = assembleContext(RUNTIME_INPUT_CONTRACT, withTurns(conversation), EACH_TURN);
      if (!context.ok) throw new Error(context.reasons.join("; "));
      const { system, messages } = context.value.request;
      expect(system).toEqual([
        {
          type: "text",
          text: "## Part 2. The contract\n\nYou are the Runtime.",
          cache_control: { type: "ephemeral", ttl: "1h" },
        },
      ]);
      expect(messages.map((m) => [m.role, tagNames(m.content.map(textIn))])).toEqual([
        [
          "user",
          [
            "force-words",
            "flight-language-text",
            "flight-package",
            "capability-text",
            "scaffold-ladder-text",
            "collins-grounding-policy",
            "collins-evidence-bundle",
            "runtime-move-schema",
          ],
        ],
        ["assistant", ['{"move":{"voice":"client"},"message":"One."}']],
        ["user", ["First reply."]],
        ["assistant", ['{"replaced":true}', '{"move":{"voice":"simulator"},"message":"Two."}']],
        ["user", ["Second reply.", '{"text":"Thr","replaced":true}', "run-state", "refused-runtime-turn"]],
      ]);
      const cached = messages.flatMap((m) => m.content.filter((b) => markIn(b) !== undefined).map(textIn));
      expect(tagNames(cached)).toEqual(["runtime-move-schema", "Second reply."]);
    });

    test("with no turn yet, the first user message is also the final one, and carries the parts that change each turn after the cached material", () => {
      const context = assembleContext(RUNTIME_INPUT_CONTRACT, withTurns({ turns: [], replaced: [] }), EACH_TURN);
      if (!context.ok) throw new Error(context.reasons.join("; "));
      const [message, ...more] = context.value.request.messages;
      expect(more).toEqual([]);
      expect(tagNames(message?.content.map(textIn) ?? []).slice(-3)).toEqual([
        "runtime-move-schema",
        "run-state",
        "refused-runtime-turn",
      ]);
      expect(message?.content.filter((b) => markIn(b) !== undefined).map(textIn)).toHaveLength(1);
      expect(markIn(message?.content[7])).toEqual({ type: "ephemeral", ttl: "1h" });
    });

    test("a conversation that ends on the role's own turn is not ok: the model is never handed its own last word", () => {
      const context = assembleContext(
        RUNTIME_INPUT_CONTRACT,
        withTurns({ turns: [{ role: "assistant", texts: ["One."] }], replaced: [] }),
      );
      expect(context.ok).toBe(false);
    });

    test("the conversation's turns are a part of the context, named and versioned like any other, so the stamp records the point in the record they were read from; turns not built as turns are not ok", () => {
      const context = assembleContext(RUNTIME_INPUT_CONTRACT, withTurns(conversation), EACH_TURN);
      if (!context.ok) throw new Error(context.reasons.join("; "));
      expect(context.value.parts.find((p) => p.artifact === "runtime-conversation-turns")).toEqual({
        artifact: "runtime-conversation-turns",
        version: "read",
        content: conversation,
      });
      expect(JSON.stringify(context.value.request)).not.toContain("runtime-conversation-turns");
      const bad = assembleContext(RUNTIME_INPUT_CONTRACT, {
        ...runtimeSources,
        "runtime-conversation-turns": { version: "read", content: ["not turns"] },
      });
      expect(bad.ok).toBe(false);
    });
  });

  test("an artifact that states no version is not ok", () => {
    const sources = { ...always(), "scenario-grammar": { version: undefined, content: "rules" } };
    expect(assembleContext(PACKAGE_DESIGNER_TURN_1_INPUT_CONTRACT, sources)).toEqual({
      ok: false,
      reasons: ["scenario-grammar states no version"],
    });
  });

  test("an input the contract does not require is not ok, never passed and ignored", () => {
    const sources = { ...always(), "package-quality-rubric": { version: "1", content: "how the Gate judges" } };
    expect(assembleContext(PACKAGE_DESIGNER_TURN_1_INPUT_CONTRACT, sources).ok).toBe(false);
  });

  test("an input required always and not loaded is not ok; a conditional one not loaded is left out", () => {
    const { "practice-brief": _brief, ...rest } = always();
    expect(assembleContext(PACKAGE_DESIGNER_TURN_1_INPUT_CONTRACT, rest).ok).toBe(false);
    const context = assembleContext(PACKAGE_DESIGNER_TURN_1_INPUT_CONTRACT, always());
    expect(context.ok && context.value.parts.some((p) => p.artifact === "rejected-package")).toBe(false);
  });

  test("a permitted field the artifact lacks is not ok", () => {
    const sources = { ...always(), "practice-brief": { version: "1", content: { aim: "x" } } };
    expect(assembleContext(PACKAGE_DESIGNER_TURN_1_INPUT_CONTRACT, sources).ok).toBe(false);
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

describe("a conversation whose turns are replies kept whole continues its first turn's context (#106; MVP §11, *How a request is built*)", () => {
  const first = assembleContext(PACKAGE_DESIGNER_TURN_1_INPUT_CONTRACT, always());
  const thinking = { type: "thinking", thinking: "", signature: "kept" } as const;
  const reply = [thinking, { type: "text", text: "{}" }] as const;
  const next: Sources = {
    "designer-conversation-turns": { version: "turn 1", content: { turns: [{ role: "assistant", blocks: reply }] } },
    "designer-turn-2-schema": { version: "2", content: { type: "object" } },
  };

  test("the first turn's system prompt, messages and parts are kept as they are; the reply follows whole as the role's turn, and the new part is the final user turn, with no cache mark added", () => {
    assert(first.ok);
    const continued = continuedContext(PACKAGE_DESIGNER_TURN_2_INPUT_CONTRACT, first.value, next);
    assert(continued.ok);
    const { request, parts } = continued.value;
    expect(request.system).toEqual(first.value.request.system);
    expect(request.messages.slice(0, 1)).toEqual(first.value.request.messages);
    expect(request.messages.slice(1)).toEqual([
      { role: "assistant", content: reply },
      {
        role: "user",
        content: [
          {
            type: "text",
            text: '<artifact name="designer-turn-2-schema" version="2">\n{\n  "type": "object"\n}\n</artifact>',
          },
        ],
      },
    ]);
    expect(parts.map((p) => p.artifact)).toEqual([
      ...first.value.parts.map((p) => p.artifact),
      "designer-conversation-turns",
      "designer-turn-2-schema",
    ]);
    expect(request.messages.flatMap((m) => m.content.map(markIn)).filter((mark) => mark !== undefined)).toEqual([]);
  });

  test("fails on a planted part the contract does not require, a part already in the conversation, and no conversation", () => {
    assert(first.ok);
    const planted = { version: "1", content: "x" };
    expect(
      continuedContext(PACKAGE_DESIGNER_TURN_2_INPUT_CONTRACT, first.value, {
        ...next,
        "package-quality-rubric": planted,
      }).ok,
    ).toBe(false);
    expect(
      continuedContext(PACKAGE_DESIGNER_TURN_2_INPUT_CONTRACT, first.value, { ...next, "scenario-grammar": planted })
        .ok,
    ).toBe(false);
    const { "designer-conversation-turns": _conversation, ...none } = next;
    expect(continuedContext(PACKAGE_DESIGNER_TURN_2_INPUT_CONTRACT, first.value, none).ok).toBe(false);
  });

  test("fails on a planted reply conversation assembled as a first turn", () => {
    expect(assembleContext(PACKAGE_DESIGNER_TURN_2_INPUT_CONTRACT, { ...always(), ...next }).ok).toBe(false);
  });
});
