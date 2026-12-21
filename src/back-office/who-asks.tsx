"use client";
import { useEffect, useRef } from "react";
import { Input } from "@/components/ui/input";
import { ACROSS_FLIGHTS } from "./count-words";

// #181; #182: with no sign-in, who asked or who wrote is asked for, and the last one is remembered in the browser.
const REMEMBERED = "back-office:who";

export function WhoAsks({ id, label = ACROSS_FLIGHTS.whoAsks }: { id: string; label?: string }) {
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (field.current !== null) field.current.value = window.localStorage.getItem(REMEMBERED) ?? "";
  }, []);
  return (
    <label htmlFor={id} className="flex flex-col gap-1 text-sm">
      {label}
      <Input
        id={id}
        ref={field}
        name="by"
        required
        onChange={(event) => {
          window.localStorage.setItem(REMEMBERED, event.target.value);
        }}
        className="w-48"
      />
    </label>
  );
}
