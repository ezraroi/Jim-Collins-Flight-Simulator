// IF-24; MVP §11, *How the application runs*
import type { TalkSink } from "@/mechanics/dispute";

export const talkSinkOf = (send: (line: object) => void): TalkSink => ({
  words: (words) => {
    send({ words });
  },
  restart: () => {
    send({ restart: true });
  },
});
