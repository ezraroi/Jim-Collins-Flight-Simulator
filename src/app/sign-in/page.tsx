import type { Metadata } from "next";
import { Suspense } from "react";
import { ENGLISH_WORDS, type WordId } from "@/authored/interface-words";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { services } from "../services";

const OUTCOME_WORDS: Record<string, WordId> = {
  "not-allowed": "sign-in.refused",
  "not-matched": "sign-in.not-matched",
};

async function SignInForm({ searchParams }: { searchParams: PageProps<"/sign-in">["searchParams"] }) {
  const { outcome } = await searchParams;
  const word = typeof outcome === "string" ? OUTCOME_WORDS[outcome] : undefined;
  if (word === "sign-in.refused")
    return (
      <p role="alert" className="text-base leading-relaxed text-muted-foreground">
        {ENGLISH_WORDS[word]}
      </p>
    );
  const { localSignIn, googleSignIn } = services();
  return (
    <>
      {googleSignIn ? (
        <form method="post" action="/sign-in/google" className="w-full">
          <Button type="submit" className="h-11 w-full rounded-xl" size="lg">
            {ENGLISH_WORDS["sign-in"]}
          </Button>
        </form>
      ) : null}
      {localSignIn ? <LocalSignIn word={word} /> : null}
    </>
  );
}

function LocalSignIn({ word }: { word: WordId | undefined }) {
  return (
    <form method="post" action="/sign-in/local" className="flex w-full flex-col gap-4 text-start">
      {word === undefined ? null : (
        <p role="alert" className="text-sm text-destructive">
          {ENGLISH_WORDS[word]}
        </p>
      )}
      <div className="flex flex-col gap-2">
        <label htmlFor="address" className="text-sm font-medium">
          {ENGLISH_WORDS["sign-in.address"]}
        </label>
        <Input id="address" name="address" type="email" autoComplete="email" required className="h-11" />
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="password" className="text-sm font-medium">
          {ENGLISH_WORDS["sign-in.password"]}
        </label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="h-11"
        />
      </div>
      <Button type="submit" className="h-11 w-full rounded-xl" size="lg">
        {ENGLISH_WORDS["sign-in.local"]}
      </Button>
      <Button type="submit" name="newAccount" value="yes" variant="outline" className="h-11 w-full rounded-xl">
        {ENGLISH_WORDS["sign-in.set-password"]}
      </Button>
    </form>
  );
}

export const metadata: Metadata = { title: ENGLISH_WORDS["app.title"] };

export default function SignInScreen({ searchParams }: PageProps<"/sign-in">) {
  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <h1 className="sr-only">{ENGLISH_WORDS["app.title"]}</h1>
      <div className="flex w-full max-w-md flex-col items-center gap-6 rounded-3xl bg-card p-10 text-center shadow-lg">
        <Suspense>
          <SignInForm searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
