import type { Mark as MarkFacts } from "@/mechanics/back-office-reading";

export interface MarkLook extends MarkFacts {
  declaredHelp: boolean;
  undeclaredHelp: boolean;
}

// #178
export function Mark({ mark, x, y, r }: { mark: MarkLook; x: number; y: number; r: number }) {
  const k = r * 0.42;
  const cross = `M${String(x - k)} ${String(y - k)}L${String(x + k)} ${String(y + k)}M${String(x + k)} ${String(y - k)}L${String(x - k)} ${String(y + k)}`;
  switch (mark.outcome) {
    case "refused":
      return (
        <g>
          <circle cx={x} cy={y} r={r} className="fill-card stroke-destructive" strokeWidth={1.75} />
          <path d={cross} className="stroke-destructive" strokeWidth={1.75} strokeLinecap="round" />
        </g>
      );
    case "failed":
      return (
        <g>
          <circle cx={x} cy={y} r={r} className="fill-destructive stroke-destructive" strokeWidth={1.75} />
          <path d={cross} className="stroke-card" strokeWidth={1.75} strokeLinecap="round" />
        </g>
      );
    case "stopped":
      return (
        <circle cx={x} cy={y} r={r} className="fill-card stroke-primary" strokeDasharray="3 2" strokeWidth={1.5} />
      );
    case "accepted":
    case "delivered":
      return (
        <g>
          {mark.undeclaredHelp ? (
            <circle
              cx={x}
              cy={y}
              r={r + 3.5}
              className="fill-none stroke-primary"
              strokeDasharray="2.5 2.5"
              strokeWidth={1.25}
            />
          ) : null}
          {mark.declaredHelp ? (
            <rect
              x={x - r * 0.9}
              y={y - r * 0.9}
              width={r * 1.8}
              height={r * 1.8}
              rx={2}
              transform={`rotate(45 ${String(x)} ${String(y)})`}
              className="fill-primary"
            />
          ) : (
            <circle cx={x} cy={y} r={r} className="fill-primary" />
          )}
        </g>
      );
    case null:
      break;
  }
  if (mark.participant === "pilot") return <circle cx={x} cy={y} r={r * 0.8} className="fill-hero" />;
  const s = r * 0.72;
  return (
    <rect
      x={x - s}
      y={y - s}
      width={s * 2}
      height={s * 2}
      rx={2.5}
      className={
        mark.codeOutcome === null ? "fill-muted-foreground stroke-muted-foreground" : "fill-card stroke-destructive"
      }
      strokeWidth={1.75}
    />
  );
}

const LEGEND: [MarkLook, string][] = [
  [
    { participant: "Evaluator", outcome: "accepted", codeOutcome: null, declaredHelp: false, undeclaredHelp: false },
    "a model's answer accepted or delivered",
  ],
  [
    { participant: "Evaluator", outcome: "refused", codeOutcome: null, declaredHelp: false, undeclaredHelp: false },
    "refused by our code; a dashed line joins it to its next try",
  ],
  [
    { participant: "Evaluator", outcome: "failed", codeOutcome: null, declaredHelp: false, undeclaredHelp: false },
    "the call failed",
  ],
  [
    { participant: "Runtime", outcome: "stopped", codeOutcome: null, declaredHelp: false, undeclaredHelp: false },
    "stopped",
  ],
  [
    { participant: "Runtime", outcome: "delivered", codeOutcome: null, declaredHelp: true, undeclaredHelp: false },
    "the simulator helped",
  ],
  [
    { participant: "Runtime", outcome: "delivered", codeOutcome: null, declaredHelp: false, undeclaredHelp: true },
    "help the Runtime did not declare",
  ],
  [
    { participant: "pilot", outcome: null, codeOutcome: null, declaredHelp: false, undeclaredHelp: false },
    "the pilot acted",
  ],
  [
    { participant: "our code", outcome: null, codeOutcome: null, declaredHelp: false, undeclaredHelp: false },
    "our code worked",
  ],
  [
    { participant: "our code", outcome: null, codeOutcome: "sent back", declaredHelp: false, undeclaredHelp: false },
    "sent back, or failed for good",
  ],
];

export function Legend() {
  return (
    <ul
      aria-label="What the marks mean"
      className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground"
    >
      {LEGEND.map(([mark, words]) => (
        <li key={words} className="flex items-center gap-1.5">
          <svg width={20} height={20} aria-hidden="true">
            <Mark mark={mark} x={10} y={10} r={5} />
          </svg>
          {words}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <svg width={20} height={20} aria-hidden="true">
          <path d="M3 7v5H17v-5" className="fill-none stroke-muted-foreground" />
        </svg>
        the Package Designer writes each package in two turns; a refused turn is tried again
      </li>
    </ul>
  );
}
