# Collins Strategic Flight Simulator — MVP Definition

**Version:** 0.1 **Date:** 2 October 2026 **Owner:** Roi
**Status:** Agreed design decisions for the MVP phase, before any build. Each decision was taken jointly with Roi in one session, in the order below, and each section rests on the one before it.
**Purpose:** What the MVP is for, what it contains, and what it deliberately holds open — derived from the Product Constitution and the System Constitution, which this document specializes for one phase and never overrides.
**Technical status:** Selects no language, model, framework, storage, or interface technology. Those are held (§9).

---

## 1. What the MVP is for, and for whom

**The working statement**, Roi's, from the seal-pass map ([#3](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/3)):

> An interface where the users (Roi and Moshiko for now) can get real flight simulations and do them, and the system can record them. This gives us the feeling, tests actual flight simulation, and informs capability definition. It should be simple.

**The MVP is an internal phase, not a release.** It is defined from the stabilised Constitutions, not before them.

**The design team is the primary beneficiary; the pilots are secondary.** The three purposes in the statement are all learning about the product:

- **the feeling** — is the burden sustainable (Product Constitution §22.1, `PC-OQ-02`, `PC-OQ-03`);
- **tests actual flight simulation** — does a generated flight produce real friction (`SC-OQ-07`, `SC-OQ-13`, `SC-OQ-16`);
- **informs capability definition** — real transcripts become input to Capability Model work.

The pilots get real practice. **What the MVP cannot produce is evidence that the product builds capability**: Product Constitution §1.5 limits its output to simulated advisory readiness, and `H-01` needs a comparison the product does not contain.

**The third purpose is bounded.** Flights are aimed at Product Constitution §9's seven as written ([#5](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/5)), so their records **must not be read later as independent evidence** for a Capability Definition (`SC-OQ-19`, CMDF §7).

### One kind of pilot

**Every pilot is the same in the MVP** — Roi and Moshiko both occupy the pilot seat (Product Constitution §4.1) and get the same flights, the same debrief, the same interface, and the same dispute path. This holds for the MVP only; Product Constitution §7.2's deferred *coach-facing views* are untouched.

**Moshiko flies now and sees the system's own output.** That reverses [#6](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/6)'s mediated channel and permanently removes him from the Stage A blind-reader seat; he remains a domain contributor whose expertise flying does not affect. The governing-document consequences are tracked in [#27](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/27).

**Roi also holds the design-team seat**, which is outside the product: the post-flight read of each package against its outcome (System Constitution §15.5, [DR-0005](decisions/0005-the-human-authors-the-gate.md)).

### Requirements the record already carries

- **The record is correctable** ([#7](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/7), Product Constitution P20) — a recorded debrief is a claim about the pilot, so the MVP must let the pilot correct it, though it has no Pilot Model.
- **No clause of either Constitution is deferred past the MVP** (`docs/validation/disposition.md`). A rule binds if the MVP *could* violate it, not if the MVP has the machinery.

---

## 2. The governing constraint, and the defect test

**The MVP is a learning instrument, so the record is what we build. "Simple" applies everywhere except the integrity of the record.**

**"Simple but not too simple" is decided by the defect test:**

> When a flight goes wrong, the record lets us say **which part** failed. Nothing beyond what that requires is built.

The parts a degenerate flight can come from are System Constitution §15.5's list as it applies here — the Package Designer, the Quality Gate, the aimed capability text, the Runtime, the interface or burden — plus the Evaluator (§16.7). Practice Families do not exist in the MVP. **If two parts are merged, or one part's output is not recorded, their failures read identically and the test fails.**

---

## 3. The parts

**Five LLM parts in separate fresh contexts, and two code parts.** Each is forced by a binding clause; none is surplus to the defect test.

| Part | Kind | Exists because | Kept separate from |
|---|---|---|---|
| **Package Designer** | LLM | the simulator generates scenarios (Product Constitution §17.1); no human authors or approves a package (System Constitution §15.1) | the Quality Gate — §11.2 |
| **Quality Gate** | schema validation + LLM | no package reaches the Runtime unreviewed (§15.1, §15.2) | the Package Designer — §11.2 |
| **Runtime** | LLM | conducts the flight in both voices (§12.2) | the Evaluator — Product Constitution P22 |
| **Evaluator** | LLM | judges the flight and writes the pilot's debrief (§12.3) | the Runtime — P22, §12.3 |
| **Session Analyzer** | LLM | MUST produce the Assistance Profile (§12.4) | the Evaluator — §12.4 bars inheriting its conclusions, and §6.9 bars blindness by instruction, so one context cannot hold both |
| **Run Harness** | code | state, the event log, and an immutable Scenario World (§14) | — |
| **Context Assembler** | code | deterministic context assembly (§11.4) | — |

**Absent, and compliant by absence:** the Pilot Model and automatic adaptation. Without synthesis there are no longitudinal conclusions to violate the rules on drawing them.

---

## 4. Scaffold recording

**Why this needed deciding.** The scaffold-recoverability flights ([record](validation/scaffold-recoverability/record.md)) answered `SC-OQ-15` / `BST-G-05` conditionally, at n=1 per condition: **a scaffold in simulator voice was recoverable by a blind reader; a scaffold delivered in role by the simulated client was recoverable by nobody**, the pilot included. No clause requires scaffolds to be marked.

**The constraint:** the Runtime declares what it chose to do. The Session Analyzer reads that declaration and the transcript against the Flight Package, weighs each declared scaffold, and flags help nobody declared. Every entry records which source it came from.

### Every turn carries a declared Runtime Move

The Run Harness rejects a Runtime turn without one. This implements System Constitution §13.4's `SHOULD` as mechanism. The Move declares:

- turn index;
- behavior — sparring or coaching (§13.4);
- voice — simulated client, or simulator/facilitator (§13.4);
- whether it is a scaffold, and if so its rung on Product Constitution §14.2's ladder, the gap it addresses (§14.3 `MUST`), and why;
- which Scenario World facts the turn revealed.

**The Runtime does not declare a scaffold's kind or weight** — System Constitution §8.15's five kinds and how much the scaffold carried the pilot are the Session Analyzer's judgment, not the conducting side's (P22).

### Every intended scaffold is delivered in simulator voice

**The simulated client never scaffolds on purpose.** An intended scaffold steps out of role, as in flight 01, so it is visible from two sources — the transcript and the declaration — which check each other. Roi flew both conditions and reported that the out-of-role scaffolds did not hurt the flight. **This rule lives in the Runtime Contract**; whether it belongs in the System Constitution is held (§9).

### The Assistance Profile labels its sources

| Source | Meaning | A disagreement points to |
|---|---|---|
| **Declared and confirmed** | the Runtime declared it; the Session Analyzer weighed it | — |
| **Declared, judged light** | declared, but the Session Analyzer finds it carried little | over-declaring by the Runtime, or under-reading by the Analyzer |
| **Detected, not declared** | help no declaration covers — typically a client turn that carried the pilot | a Runtime defect, or overreach by the Analyzer |

**A hypothesis, at n=0:** with the Flight Package in hand, the Session Analyzer can check whether a fact the client gave was reached by the pilot's question — one of System Constitution §8.3's revealable fixed facts — or volunteered. That is the misattribution flight 02's transcript-only reader made, and the Analyzer may avoid it. Nothing has tested this.

---

## 5. The record, and disputes

**The record is append-only.** Whatever a part saw or produced is kept, stamped with the versions that produced it (System Constitution §5.4). A correction or dispute is added beside what it addresses, never written over it (§16.6). Each pilot's records stay separate (§16.8).

### One flight's record

| # | Artifact | Produced by |
|---|---|---|
| 1 | The Practice Brief | selection code (§7) |
| 2 | **Every** generated Flight Package, rejected ones included, each with its Quality Gate Report | Package Designer, Quality Gate |
| 3 | The flown Flight Package | — |
| 4 | Transcript and event log, a Runtime Move on every turn | Run Harness |
| 5 | The **full assembled context** each LLM part received | Context Assembler |
| 6 | Evaluation Report — the pilot's debrief | Evaluator |
| 7 | Session Evidence Package, with the source-labelled Assistance Profile | Session Analyzer |
| 8 | Feedback Records — disputes, corrections, experience feedback | pilot |
| 9 | The post-flight read of the package against its outcome | design team |

**Rejected packages are kept** because System Constitution §15.5 wants false rejections classified later. **Full assembled contexts, not manifests** — §11.4 permits either; a full copy is what a defect is diagnosed from.

### Disputes

**No pilot settles their own score.** Product Constitution §20.2: the pilot is not the sole authority on whether a response demonstrated the capability — which binds Roi's disputes about his own flights as much as Moshiko's. Each dispute takes one of System Constitution §16.6's types:

| Dispute type | Treatment | Settled by |
|---|---|---|
| Factual or transcript correction | a fresh Evaluator context re-reads the record with the dispute; a corrected Evaluation Report is **added** and the old one stays | the record |
| Collins/content correction | re-examined against retrieved Collins evidence | the evidence |
| Professional-judgment dispute | **not settled** — both rationales kept, a retest considered | nobody, by design |
| Criterion or product-design dispute | routed to the design-team read, as a question about the standard, not the score | the design team |
| Experience authority | taken as final (§20.2) | the pilot |

---

## 6. Collins grounding

**Collins evidence reaches a part only through a fixed, versioned Collins Evidence Bundle that the Context Assembler loads. No LLM part retrieves live.** A part that fetched evidence mid-run would fill its own context outside the Context Assembler (System Constitution §11.4), and §6.8's own warrant reads grounding *"against the Collins Evidence Bundle the role received."*

**No runtime dependency on AnyType.** The product owns a versioned copy of the JIM COLLINS graph — concepts, cases, tools, sources, the links among them, and provenance — so a bundle can name the corpus version it came from (§5.4). AnyType remains, at most, where the graph is curated. Product Constitution §8.1 names no store. **The [Atlas](tooling/jim-collins-atlas.md) is not that copy**: it omits the case↔concept links and the source bodies a bundle needs.

**The MVP starts with the pre-flight bundle only.** A concept the pilot brings that the bundle did not anticipate (Product Constitution P14, AT-09) is met by §6.8's fallback — qualify, defer, or withhold. **Every claim a part qualifies or withholds for lack of evidence is recorded**, and that count decides later whether a post-flight bundle is earned (§4.1).

---

## 7. Aim and selection

**No pilot chooses or sees a flight's aim before the debrief, and every pilot gets aims the same way.** Knowing the aim defeats it: the package's attractive failures are engineered temptations (System Constitution §7.2), and a pilot told *"this is an investigation flight"* asks questions first. It is the aim-level twin of §14's rule that the pilot never reads the Flight Package.

**Code picks the target; the Package Designer designs everything else.** The selection code, behind §9.1's replaceable boundary:

1. picks the Flight Format, micro-flights favoured — Product Constitution §11 makes them the default recurring unit;
2. picks the capability, from that format's list in Product Constitution §11, that this pilot has flown least; ties at random;
3. passes the organizational patterns this pilot met recently to the Practice Brief as *recently overused patterns to avoid* (System Constitution §8.1), serving Product Constitution §19.3.

This is System Constitution §9.2's initial strategy. **Exact weights are a parameter**, derived later (§22).

**An LLM selector was considered and refused.** Given only coverage counts it does what code does, less predictably (§4.1, AT-15). Given past debriefs it judges where a pilot is weak — a Pilot Model without §17.2's or P17's guards — and its choice flows into the Practice Brief, which §8.1 bars from carrying a predicted failure.

**The pilot chooses nothing.** The pilot gets a flight and flies it. Product Constitution P19 permits preferences to shape form and does not require offering a choice. The pilot can still stop (Product Constitution §4.7) and dispute (§5).

---

## 8. The pilot's interface

**The interface shows a pilot only what a pilot may see** — the scene, the conversation, the ending, the debrief, their own past flights, and a way to dispute or give feedback. Everything else lives behind it. Moshiko uses it without the repository.

- **The pilot starts each flight.** Scheduling and reminders are deferred (Product Constitution §7.2), and P9 bars pressure mechanics.
- **Text, not voice** (§7.2).
- **The flight's entry may state its format and approximate burden** (§21.1) — informing, not choosing.
- **The flight ends explicitly, and nothing launches after it** (§12.9, AT-16).
- **The debrief arrives after the flight ends**, because the Evaluator runs only after the Runtime finishes (P22). The pilot does not wait for the Session Analyzer.
- **Flight Packages are generated on demand**, when the pilot asks for a flight. No unflown package sits in the record, so System Constitution §14's reading prohibition holds by construction rather than by discipline. **Every wait is recorded**; if waiting hurts begin-ability (P7), that is the evidence for generating ahead.
- **A pilot sees everything about their own past flight except the Flight Package itself.** The debrief states the aim and the criteria it judged against — Product Constitution §15.3 requires the rationale to be inspectable anyway, and that is what a dispute needs. Reading packages would teach how temptations are built, and later flights would stop tempting.

---

## 9. Held and recorded

### Held — decided later, deliberately

- **The Collins corpus format and the tools that access it** — after frameworks are chosen.
- **The authored artifacts the MVP needs** — the scenario grammar (Product Constitution §17.1, `MUST` exist as a stated artifact), the Variation Policy, the Package Quality Rubric, the Collins grounding policy (System Constitution §6.8 defers to it), and the six Role Contracts with their Role Input Contracts.
- **The framework and technology choice** — System Constitution §22's undecided list, to be derived from the needs above.
- **Whether a post-flight Collins Evidence Bundle is earned** — from the withheld-claim count (§6).
- **Whether the marking rule rises into the System Constitution** — no clause there requires scaffolds to be marked (§4).
- **Transfer as a target.** Product Constitution §11's format lists name six of §9's seven, so selection by those lists never aims at Transfer (§9.7); transfer practice, which Product Constitution §19.3 preserves at `MUST`, has to come through variation. This sits on the live tension `CLAUDE.md` records — Transfer appears both as a capability and as an evidence qualification — and is not resolved here.
- **Whether this document is a governing document** in Product Constitution §6's sense — it states rules the MVP must satisfy, which is that definition's test, and it sits outside `governance/`.

### Recorded — known costs and limits

- **The scaffold decision rests on n=1 per condition** — two flights, one pilot, one judge, one capability, and the two flights also differed in how well the pilot performed.
- **The Session Analyzer's advantage over the blind reader is a hypothesis with no flight behind it** (§4).
- **Roi's flights are contaminated as evidence in one known way.** As the design team he reads every Flight Package after its flight, his own included, and so learns how temptations are built; Moshiko does not. This is a difference in exposure, not in role, and it binds how Roi's flights are read.
- **The reading prohibition is procedural for Roi** ([DR-0013](decisions/0013-the-package-is-unread.md)) — on-demand generation narrows the window; it does not close it.
- **The governing-document consequences of one kind of pilot are not yet swept** — [#27](https://github.com/ezraroi/Jim-Collins-Flight-Simulator/issues/27).
