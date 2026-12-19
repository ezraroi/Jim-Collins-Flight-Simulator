import {
  collinsMarkdown,
  inline,
  type Align,
  type Block,
  type Inline,
  type ListBlock,
} from "@/mechanics/collins-markdown";

function Inlines({ nodes }: { nodes: readonly Inline[] }) {
  return nodes.map((node, i) => {
    switch (node.kind) {
      case "text":
        return node.text;
      case "break":
        return <br key={i} />;
      case "strong":
        return (
          <strong key={i} className="font-semibold">
            <Inlines nodes={node.children} />
          </strong>
        );
      case "em":
        return (
          <em key={i}>
            <Inlines nodes={node.children} />
          </em>
        );
    }
  });
}

const ALIGN: Record<Exclude<Align, null>, string> = { left: "text-left", center: "text-center", right: "text-right" };
const alignOf = (align: readonly Align[], column: number) => {
  const found = align[column];
  return found === undefined || found === null ? "text-start" : ALIGN[found];
};

function List({ list }: { list: ListBlock }) {
  const items = list.items.map((item, i) => (
    <li key={i}>
      <Inlines nodes={item.content} />
      {item.lists.map((nested, k) => (
        <List key={k} list={nested} />
      ))}
    </li>
  ));
  return list.ordered ? (
    <ol start={list.start} className="ms-5 list-decimal">
      {items}
    </ol>
  ) : (
    <ul className="ms-5 list-disc">{items}</ul>
  );
}

function Blocks({ blocks }: { blocks: readonly Block[] }) {
  return blocks.map((block, i) => {
    switch (block.kind) {
      case "paragraph":
        return (
          <p key={i}>
            <Inlines nodes={block.content} />
          </p>
        );
      case "list":
        return <List key={i} list={block} />;
      case "rule":
        return <hr key={i} className="border-border" />;
      case "table":
        return (
          <div key={i} className="overflow-x-auto">
            <table className="w-full border-collapse text-start">
              {block.head === null ? null : (
                <thead>
                  <tr>
                    {block.head.map((cell, c) =>
                      cell.length === 0 ? (
                        <td key={c} className="border-b border-border p-2" />
                      ) : (
                        <th
                          key={c}
                          className={`border-b border-border p-2 align-top font-semibold ${alignOf(block.align, c)}`}
                        >
                          <Inlines nodes={cell} />
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
              )}
              <tbody>
                {block.rows.map((row, r) => (
                  <tr key={r}>
                    {row.map((cell, c) => (
                      <td key={c} className={`border-b border-border p-2 align-top ${alignOf(block.align, c)}`}>
                        <Inlines nodes={cell} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
    }
  });
}

// IF-34
export function CollinsMarkdown({ text }: { text: string }) {
  return (
    <div className="flex flex-col gap-3 text-sm leading-relaxed">
      <Blocks blocks={collinsMarkdown(text)} />
    </div>
  );
}

// IF-34
export function CollinsHeading({ text }: { text: string }) {
  return <Inlines nodes={inline(text)} />;
}
