// IF-01, IF-02, IF-03, IF-32; #85, look E
import { WORDS } from "@/authored/interface-words";
import { Button } from "@/components/ui/button";

export default function EntryScreen() {
  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <h1 className="sr-only">{WORDS["app.title"]}</h1>
      <div className="flex w-full max-w-md flex-col items-center gap-6 rounded-3xl bg-card p-10 text-center shadow-lg">
        <p className="text-base leading-relaxed text-muted-foreground">{WORDS["entry.about"]}</p>
        <Button className="h-11 w-full rounded-xl" size="lg">
          {WORDS["entry.start"]}
        </Button>
      </div>
    </main>
  );
}
