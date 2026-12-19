export function Quote({ text }: { text: string }) {
  return (
    <blockquote className="border-s-2 border-border ps-4 text-sm leading-relaxed whitespace-pre-line text-muted-foreground">
      {text}
    </blockquote>
  );
}
