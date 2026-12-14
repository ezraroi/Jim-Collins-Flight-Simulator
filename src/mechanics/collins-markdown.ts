export type Inline =
  | { kind: "text"; text: string }
  | { kind: "strong"; children: Inline[] }
  | { kind: "em"; children: Inline[] }
  | { kind: "break" };

export type Align = "left" | "center" | "right" | null;

interface ListItem {
  content: Inline[];
  lists: ListBlock[];
}

export interface ListBlock {
  kind: "list";
  ordered: boolean;
  start: number;
  items: ListItem[];
}

export type Block =
  | { kind: "paragraph"; content: Inline[] }
  | ListBlock
  | { kind: "table"; align: Align[]; head: Inline[][] | null; rows: Inline[][][] }
  | { kind: "rule" };

const PUNCTUATION = /[!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~]/;
const BREAK = /^<br\s*\/?>/i;

function closing(text: string, marker: string, at: number): number {
  for (let i = at; i <= text.length - marker.length; i++) {
    if (text[i] === "\\") {
      i++;
      continue;
    }
    if (text.startsWith(marker, i)) return i;
  }
  return -1;
}

function targetEnd(text: string, open: number): number {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === "\\") i++;
    else if (text[i] === "(") depth++;
    else if (text[i] === ")" && --depth === 0) return i;
  }
  return -1;
}

function bracketed(text: string, at: number): { inner: string; end: number } | undefined {
  const close = closing(text, "]", at + 1);
  if (close === -1 || text[close + 1] !== "(") return undefined;
  const end = targetEnd(text, close + 1);
  return end === -1 ? undefined : { inner: text.slice(at + 1, close), end: end + 1 };
}

function emphasis(text: string, at: number): { node: Inline; end: number } | undefined {
  let run = 0;
  while (text[at + run] === "*") run++;
  for (const width of run >= 3 ? [3, 2, 1] : run === 2 ? [2, 1] : [1]) {
    const marker = "*".repeat(width);
    const close = closing(text, marker, at + width + 1);
    if (close === -1) continue;
    const children = inline(text.slice(at + width, close));
    const node: Inline =
      width === 3
        ? { kind: "strong", children: [{ kind: "em", children }] }
        : { kind: width === 2 ? "strong" : "em", children };
    return { node, end: close + width };
  }
  return undefined;
}

export function inline(text: string): Inline[] {
  const out: Inline[] = [];
  let plain = "";
  const push = (node: Inline) => {
    if (plain !== "") out.push({ kind: "text", text: plain });
    plain = "";
    out.push(node);
  };
  let i = 0;
  while (i < text.length) {
    const rest = text.slice(i);
    const c = text[i] ?? "";
    const next = text[i + 1] ?? "";
    if (c === "\\" && PUNCTUATION.test(next)) {
      plain += next;
      i += 2;
      continue;
    }
    const br = BREAK.exec(rest);
    if (br !== null) {
      push({ kind: "break" });
      i += br[0].length;
      continue;
    }
    if (c === "!" && next === "[") {
      const image = bracketed(text, i + 1);
      if (image !== undefined) {
        i = image.end;
        continue;
      }
    }
    if (c === "[") {
      const link = bracketed(text, i);
      if (link !== undefined) {
        for (const node of inline(link.inner)) push(node);
        i = link.end;
        continue;
      }
    }
    if (c === "*") {
      const found = emphasis(text, i);
      if (found !== undefined) push(found.node);
      i = found?.end ?? i + 1;
      continue;
    }
    plain += c;
    i++;
  }
  if (plain !== "") out.push({ kind: "text", text: plain });
  return out;
}

const LIST_LINE = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
const RULE_LINE = /^\s*(-{3,}|\*{3,}|_{3,})\s*$/;
const CHECKBOX = /^\[[ xX]\]\s+/;
const SEPARATOR_CELL = /^\s*:?-{3,}:?\s*$/;

function cells(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  const found: string[] = [];
  let cell = "";
  for (let i = 0; i < trimmed.length; i++) {
    const c = trimmed[i] ?? "";
    if (c === "\\" && trimmed[i + 1] === "|") {
      cell += "\\|";
      i++;
    } else if (c === "|") {
      found.push(cell);
      cell = "";
    } else cell += c;
  }
  found.push(cell);
  return found.map((c) => c.trim());
}

function alignOf(cell: string): Align {
  const left = cell.startsWith(":");
  const right = cell.endsWith(":");
  return left && right ? "center" : right ? "right" : left ? "left" : null;
}

function table(lines: string[]): Block {
  const [first, second, ...rest] = lines.map(cells);
  const separated = second !== undefined && second.every((c) => SEPARATOR_CELL.test(c));
  const body = separated ? rest : [first, second, ...rest].filter((r) => r !== undefined);
  return {
    kind: "table",
    align: separated ? second.map(alignOf) : [],
    head: separated && first !== undefined && first.some((c) => c !== "") ? first.map(inline) : null,
    rows: body.map((row) => row.map(inline)),
  };
}

function lists(lines: string[]): ListBlock[] {
  const root: ListBlock[] = [];
  const open: { indent: number; list: ListBlock }[] = [];
  for (const line of lines) {
    const [, space = "", marker = "", body = ""] = LIST_LINE.exec(line) ?? [];
    const indent = space.length;
    const ordered = /\d/.test(marker);
    const item: ListItem = {
      content: inline(body.replace(CHECKBOX, "").trim()),
      lists: [],
    };
    while ((open.at(-1)?.indent ?? -1) > indent) open.pop();
    const top = open.at(-1);
    if (top !== undefined && top.indent === indent && top.list.ordered === ordered) {
      top.list.items.push(item);
      continue;
    }
    if (top !== undefined && top.indent === indent) open.pop();
    const list: ListBlock = { kind: "list", ordered, start: ordered ? Number.parseInt(marker, 10) : 1, items: [item] };
    const parent = open.at(-1)?.list.items.at(-1);
    (parent === undefined ? root : parent.lists).push(list);
    open.push({ indent, list });
  }
  return root;
}

function joined(lines: string[]): Inline[] {
  return lines.flatMap((line, i) => [...(i === 0 ? [] : [{ kind: "break" } as const]), ...inline(line.trim())]);
}

// IF-34
export function collinsMarkdown(text: string): Block[] {
  const blocks: Block[] = [];
  const lines = text.split("\n");
  let i = 0;
  const run = (test: (line: string) => boolean) => {
    const start = i;
    while (i < lines.length && test(lines[i] ?? "")) i++;
    return lines.slice(start, i);
  };
  while (i < lines.length) {
    const line = lines[i] ?? "";
    if (line.trim() === "") i++;
    else if (RULE_LINE.test(line)) {
      blocks.push({ kind: "rule" });
      i++;
    } else if (line.trim().startsWith("|")) blocks.push(table(run((l) => l.trim().startsWith("|"))));
    else if (LIST_LINE.test(line)) blocks.push(...lists(run((l) => LIST_LINE.test(l))));
    else
      blocks.push({
        kind: "paragraph",
        content: joined(
          run((l) => l.trim() !== "" && !RULE_LINE.test(l) && !l.trim().startsWith("|") && !LIST_LINE.test(l)),
        ),
      });
  }
  return blocks;
}

const inlineText = (nodes: readonly Inline[]): string =>
  nodes.map((n) => (n.kind === "text" ? n.text : n.kind === "break" ? "\n" : inlineText(n.children))).join("");

const blockText = (blocks: readonly Block[]): string =>
  blocks
    .map((b) => {
      if (b.kind === "paragraph") return inlineText(b.content);
      if (b.kind === "rule") return "";
      if (b.kind === "table") return [...(b.head ?? []), ...b.rows.flat()].map(inlineText).join("\n");
      return b.items.map((item) => `${inlineText(item.content)}\n${blockText(item.lists)}`).join("\n");
    })
    .join("\n");

// IF-34
export const collinsPlainText = (text: string): string => blockText(collinsMarkdown(text));

// IF-34
export const collinsPlainHeading = (heading: string): string => inlineText(inline(heading));
