import type { Mark as MarkFacts } from "@/mechanics/back-office-reading";
import { PARTICIPANTS } from "@/mechanics/flight-participants";
import { Mark } from "./marks";

const WIDTH = 240;
const LANE = 6;

// #178: a flight's map in small, for the list: one line for each participant, one mark for each step.
export function SmallMap({ shape }: { shape: readonly MarkFacts[] }) {
  const step = WIDTH / (shape.length + 1);
  const y = (mark: MarkFacts) => LANE / 2 + 2 + PARTICIPANTS.indexOf(mark.participant) * LANE;
  return (
    <svg
      width={WIDTH}
      height={PARTICIPANTS.length * LANE + 4}
      role="img"
      aria-label={`The flight's map in small: ${String(shape.length)} steps`}
    >
      {PARTICIPANTS.map((participant, i) => (
        <line
          key={participant}
          x1={0}
          x2={WIDTH}
          y1={LANE / 2 + 2 + i * LANE}
          y2={LANE / 2 + 2 + i * LANE}
          className="stroke-border"
          strokeWidth={0.75}
        />
      ))}
      {shape.map((mark, i) => (
        <Mark
          key={String(i)}
          mark={{ ...mark, declaredHelp: false, undeclaredHelp: false }}
          x={step * (i + 1)}
          y={y(mark)}
          r={2.4}
        />
      ))}
    </svg>
  );
}
