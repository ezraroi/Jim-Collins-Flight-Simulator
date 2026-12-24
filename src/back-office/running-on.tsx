import { connection } from "next/server";
import { PAID_BY_WORDS } from "./paid-by-words";
import { runningOn } from "./services";

// MVP §1; #185
export async function RunningOn() {
  await connection();
  return <p className="px-6 py-3 text-sm text-muted-foreground">Running on: {PAID_BY_WORDS[runningOn()]}</p>;
}
