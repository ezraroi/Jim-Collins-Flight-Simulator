export function Quote({ text }: { text: string }) {
  return (
    <blockquote className="border-l-2 border-border pl-4 text-sm leading-relaxed whitespace-pre-line text-muted-foreground">
      {text}
    </blockquote>
  );
}
