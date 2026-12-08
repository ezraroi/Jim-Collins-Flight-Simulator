import type { TurnSink } from "@/mechanics/runtime-turn";

export const sinkOf = (send: (line: object) => void): TurnSink => ({
  voice: (voice) => {
    send({ voice });
  },
  words: (words) => {
    send({ words });
  },
  restart: () => {
    send({ restart: true });
  },
});
