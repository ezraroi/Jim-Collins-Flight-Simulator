# Jim Collins Flight Simulator

A design repository for the **Collins Strategic Flight Simulator** — a deliberate-practice system for developing Collins-informed strategic advisory capability through simulated "flights": bounded sessions where the learner must personally recognize, investigate, discriminate, translate, and act on strategic situations, rather than receive answers.

It is deliberately not a Collins chatbot, course, quiz, or summarizer. Those deliver resolved content; this creates situations that require the work to be done.

## Status

**Design phase. No code.** The artifacts here are governing documents. Both governing documents are implementation-neutral by design — no language, model, framework, database, interface, or deployment topology has been selected, and none should be chosen as a side effect of other work.

## The documents

In authority order — lower documents are subordinate and may specialize but not contradict:

| Document | Role |
|---|---|
| **Product Definition v0.1** | Product constitution. Purpose, invariants, capabilities, arrival, evaluation authority. Highest product authority. |
| **High-Level System Constitution v0.3** | System responsibilities, domain objects, authority boundaries, information flow. Derived from and subordinate to the Product Definition. |
| **Capability Model Design Foundation v0.2** | Authorizes the first capability probe. Not a capability catalogue. |

Two further documents are **not governance** and hold no authority over the above:

- **External Lens on the High-Level Design** — one reader's analysis, offered with counter-arguments attached. Note: it reviews Constitution **v0.2**; §26 of v0.3 lists what has since been actioned.
- **Behavioural-Spec Testing** — a findings and method record for testing whether a written constitution can hold an LLM's behavior at runtime. Its test design is gated behind readiness conditions that do not yet exist.

**Working With Roi** governs the collaboration method rather than the product. **`validation-register.md`** tracks what the governing documents deliberately left unsettled — 48 open hypotheses, questions, and readiness gates, with their current position and what would settle each.

## Where the work stands

The next step is **Stage A: ontology-blind distinction elicitation** — eliciting what materially separates a stronger strategic response from a weaker one, from readers who have not been shown the design team's capability labels, before any construct is named. A decision gate follows before any full capability probe.

Two independent reviews converge on the first empirical question worth answering: **is scaffold weight — not merely scaffold count — recoverable from a flight record?** If an arrival the learner earned and an arrival the system handed them read identically in the transcript, the evidence model needs rethinking before anything is built on it. It is answerable by hand, in a handful of sessions, with no code.

## For agents

`CLAUDE.md` carries the operating context: authority order and load-when guidance, the system spine, the invariants that change what a session does, live tensions not to resolve silently, and the working method.
