// #179: a recorded value shown readably, every field named in words, never as raw JSON.

const labelOf = (key: string) => {
  const words = key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  return `${words.charAt(0).toUpperCase()}${words.slice(1)}`;
};

export function Readable({ value }: { value: unknown }) {
  if (typeof value === "string")
    return (
      <p dir="auto" className="whitespace-pre-wrap [overflow-wrap:anywhere]">
        {value}
      </p>
    );
  if (value === null || value === undefined) return <span className="text-muted-foreground">none</span>;
  if (typeof value === "number" || typeof value === "boolean") return <span>{String(value)}</span>;
  if (Array.isArray(value)) {
    const items: readonly unknown[] = value;
    if (items.length === 0) return <span className="text-muted-foreground">none</span>;
    return (
      <ol className="space-y-2">
        {items.map((item, i) => (
          <li key={i} className="rounded-md border border-border p-2">
            <Readable value={item} />
          </li>
        ))}
      </ol>
    );
  }
  if (typeof value !== "object") return null;
  const entries: [string, unknown][] = Object.entries(value);
  if (entries.length === 0) return <span className="text-muted-foreground">none</span>;
  return (
    <dl className="grid grid-cols-[minmax(8rem,max-content)_1fr] gap-x-4 gap-y-1.5">
      {entries.map(([key, item]) => (
        <div key={key} className="contents">
          <dt className="text-muted-foreground">{labelOf(key)}</dt>
          <dd className="min-w-0">
            <Readable value={item} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

// #179: the record as recorded, one deliberate step deeper than its readable view.
export function AsRecorded({ value, name }: { value: unknown; name: string }) {
  return (
    <details className="rounded-md border border-dashed border-border px-3 py-2">
      <summary className="cursor-pointer text-sm text-primary">{name}</summary>
      <pre className="mt-2 max-h-[32rem] overflow-auto text-xs whitespace-pre-wrap [overflow-wrap:anywhere]">
        {JSON.stringify(value, null, 2)}
      </pre>
    </details>
  );
}
