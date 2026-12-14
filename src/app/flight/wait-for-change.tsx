"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { z } from "zod/v4";

const EVERY_MILLISECONDS = 3000;

const ScreenState = z.object({
  stands: z.string().nullable(),
  awaiting: z.string().nullable(),
  consolidation: z.string().nullable(),
  debrief: z.string().nullable(),
  dispute: z.string().nullable(),
  nextRetry: z.number().nullable(),
});

export function WaitForChange({
  stands,
  awaiting = null,
  consolidation = null,
  debrief = null,
  dispute = null,
  nextRetry,
}: {
  stands: string;
  awaiting?: string | null;
  consolidation?: string | null;
  debrief?: string | null;
  dispute?: string | null;
  nextRetry?: number;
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
            (state.data.stands !== stands ||
              state.data.awaiting !== awaiting ||
              state.data.consolidation !== consolidation ||
              state.data.debrief !== debrief ||
              state.data.dispute !== dispute ||
              (nextRetry !== undefined && state.data.nextRetry !== nextRetry))
          )
            router.refresh();
        });
    }, EVERY_MILLISECONDS);
    return () => {
      clearInterval(timer);
    };
  }, [router, stands, awaiting, consolidation, debrief, dispute, nextRetry]);
  return null;
}
