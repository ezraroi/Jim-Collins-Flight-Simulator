// MVP §11, *How the application runs*: the Move comes first; runtime-move.schema.ts, `RuntimeTurn`

export interface StreamedFields {
  // the top-level fields whose values have closed, each as its raw JSON text
  closed: ReadonlyMap<string, string>;
  // the decoded text of each top-level string value so far, closed or not
  text: ReadonlyMap<string, string>;
}

type State =
  | { at: "before object" }
  | { at: "before key" }
  | { at: "in key"; key: string; escaped: boolean }
  | { at: "before colon"; key: string }
  | { at: "before value"; key: string }
  | { at: "in value"; key: string; start: number; depth: number; inString: boolean; escaped: boolean; string: boolean }
  | { at: "after value" }
  | { at: "done" };

// RFC 8259: an escape still being written is left out until it is whole
const UNFINISHED_ESCAPE = /\\(u[0-9a-fA-F]{0,3})?$/;
const HIGH_SURROGATE = /[\uD800-\uDBFF]$/;
// RFC 8259, §7
const STRING_CONTENT = /^(?:[^"\\\u0000-\u001f]|\\["\\/bfnrt]|\\u[0-9a-fA-F]{4})*$/;

function decoded(content: string): string | undefined {
  if (!STRING_CONTENT.test(content)) return undefined;
  const parsed: unknown = JSON.parse(`"${content}"`);
  return typeof parsed === "string" ? parsed : undefined;
}

const decodedSoFar = (raw: string): string | undefined =>
  decoded(raw.replace(UNFINISHED_ESCAPE, ""))?.replace(HIGH_SURROGATE, "");

const isPrimitiveEnd = (c: string) => c === "," || c === "}" || /\s/.test(c);

// RFC 8259; a reader of one JSON object, fed as it arrives
export function streamedFields(): { push(chunk: string): StreamedFields } {
  let buffer = "";
  let state: State = { at: "before object" };
  const closed = new Map<string, string>();
  const text = new Map<string, string>();

  const close = (key: string, start: number, end: number) => {
    closed.set(key, buffer.slice(start, end).trim());
    state = { at: "after value" };
  };

  const step = (i: number) => {
    const c = buffer.charAt(i);
    switch (state.at) {
      case "before object":
        if (c === "{") state = { at: "before key" };
        return;
      case "before key":
        if (c === '"') state = { at: "in key", key: "", escaped: false };
        else if (c === "}") state = { at: "done" };
        return;
      case "in key":
        if (state.escaped) state = { ...state, key: state.key + c, escaped: false };
        else if (c === "\\") state = { ...state, escaped: true };
        else if (c === '"') state = { at: "before colon", key: state.key };
        else state = { ...state, key: state.key + c };
        return;
      case "before colon":
        if (c === ":") state = { at: "before value", key: state.key };
        return;
      case "before value":
        if (/\s/.test(c)) return;
        state = {
          at: "in value",
          key: state.key,
          start: i,
          depth: c === "{" || c === "[" ? 1 : 0,
          inString: c === '"',
          escaped: false,
          string: c === '"',
        };
        return;
      case "in value": {
        const s = state;
        if (s.inString) {
          if (s.escaped) state = { ...s, escaped: false };
          else if (c === "\\") state = { ...s, escaped: true };
          else if (c === '"') {
            if (s.string) {
              close(s.key, s.start, i + 1);
              return;
            }
            state = { ...s, inString: false };
          }
          return;
        }
        if (s.depth === 0) {
          if (isPrimitiveEnd(c)) {
            close(s.key, s.start, i);
            if (c === "}") state = { at: "done" };
          }
          return;
        }
        if (c === '"') state = { ...s, inString: true };
        else if (c === "{" || c === "[") state = { ...s, depth: s.depth + 1 };
        else if (c === "}" || c === "]") {
          if (s.depth === 1) close(s.key, s.start, i + 1);
          else state = { ...s, depth: s.depth - 1 };
        }
        return;
      }
      case "after value":
        if (c === ",") state = { at: "before key" };
        else if (c === "}") state = { at: "done" };
        return;
      case "done":
        return;
    }
  };

  return {
    push(chunk) {
      const from = buffer.length;
      buffer += chunk;
      for (let i = from; i < buffer.length; i++) step(i);
      const open = state;
      if (open.at === "in value" && open.string) {
        const decoded = decodedSoFar(buffer.slice(open.start + 1));
        if (decoded !== undefined) text.set(open.key, decoded);
      }
      for (const [key, raw] of closed) {
        const value = raw.startsWith('"') && raw.endsWith('"') ? decoded(raw.slice(1, -1)) : undefined;
        if (value !== undefined) text.set(key, value);
      }
      return { closed, text };
    },
  };
}
