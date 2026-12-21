// PROTOTYPE — throwaway. See NOTES.md.
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Prototype } from "./switcher";

export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Suspense><Prototype /></Suspense>;
}
