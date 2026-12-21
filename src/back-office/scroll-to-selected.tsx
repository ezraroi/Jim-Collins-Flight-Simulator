"use client";

import { useEffect } from "react";

// #180
export function ScrollToSelected({ id }: { id: string }) {
  useEffect(() => {
    document.getElementById(id)?.scrollIntoView({ block: "center" });
  }, [id]);
  return null;
}
