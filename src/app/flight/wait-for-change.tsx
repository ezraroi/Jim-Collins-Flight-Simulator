"use client";
// IF-05, IF-10, IF-16, IF-29; MVP §11, *How the application runs*: a waiting screen checks the screen state every few seconds
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { z } from "zod/v4";

const EVERY_MILLISECONDS = 3000;

const ScreenState = z.object({
  stands: z.string().nullable(),
  awaiting: z.string().nullable(),
  debrief: z.string().nullable(),
});

export function WaitForChange({
  stands,
  awaiting = null,
  debrief = null,
}: {
  stands: string;
  awaiting?: string | null;
  debrief?: string | null;
}) {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => {
      void fetch("/flight/screen-state", { cache: "no-store" })
        .then((response) => response.json())
        .then((body: unknown) => {
          const state = ScreenState.safeParse(body);
          if (
            state.success &&
            (state.data.stands !== stands || state.data.awaiting !== awaiting || state.data.debrief !== debrief)
          )
            router.refresh();
        });
    }, EVERY_MILLISECONDS);
    return () => {
      clearInterval(timer);
    };
  }, [router, stands, awaiting, debrief]);
  return null;
}
