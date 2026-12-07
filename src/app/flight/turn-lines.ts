// IF-09, IF-10, IF-11; MVP §11, *How the application runs*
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
