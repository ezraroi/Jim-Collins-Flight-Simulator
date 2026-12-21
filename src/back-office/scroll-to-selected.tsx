"use client";

import { useEffect } from "react";

// #180: the step picked, on the map or in the conversation, is scrolled to in the conversation.
export function ScrollToSelected({ id }: { id: string }) {
  useEffect(() => {
    document.getElementById(id)?.scrollIntoView({ block: "center" });
  }, [id]);
  return null;
}
