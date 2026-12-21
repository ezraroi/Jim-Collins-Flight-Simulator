import { and, eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { ClockAndIds } from "./clock-and-ids";
import { pilots, signInIdentities } from "./database/schema";

interface Identity {
  provider: string;
  accountId: string;
}

type Admission = { kind: "admitted"; pilotId: string } | { kind: "not-allowed" };

export interface PilotDirectory {
  allows(address: string): boolean;
  admit(address: string, identities: readonly Identity[]): Promise<Admission>;
  pilotOf(address: string): Promise<string | undefined>;
  pilotIds(): Promise<string[]>;
}

export function pilotDirectory(
  database: NodePgDatabase,
  clockAndIds: ClockAndIds,
  pilotAddresses: readonly string[],
): PilotDirectory {
  const allowed = new Set(pilotAddresses.map((address) => address.toLowerCase()));
  const allows = (address: string) => allowed.has(address.toLowerCase());

  const pilotOf = async (address: string) => {
    if (!allows(address)) return undefined;
    const [pilot] = await database
      .select({ pilotId: pilots.pilotId })
      .from(pilots)
      .where(eq(pilots.address, address.toLowerCase()));
    return pilot?.pilotId;
  };

  const admit = async (address: string, identities: readonly Identity[]): Promise<Admission> => {
    if (!allows(address)) return { kind: "not-allowed" };
    await database
      .insert(pilots)
      .values({ pilotId: clockAndIds.newId(), address: address.toLowerCase() })
      .onConflictDoNothing({ target: pilots.address });
    const pilotId = await pilotOf(address);
    if (pilotId === undefined) throw new Error("a pilot added to the directory cannot be read back");
    for (const identity of identities) {
      await database
        .insert(signInIdentities)
        .values({ ...identity, pilotId })
        .onConflictDoNothing({ target: [signInIdentities.provider, signInIdentities.accountId] });
      const [linked] = await database
        .select({ pilotId: signInIdentities.pilotId })
        .from(signInIdentities)
        .where(
          and(eq(signInIdentities.provider, identity.provider), eq(signInIdentities.accountId, identity.accountId)),
        );
      if (linked?.pilotId !== pilotId) return { kind: "not-allowed" };
    }
    return { kind: "admitted", pilotId };
  };

  const pilotIds = async () => (await database.select({ pilotId: pilots.pilotId }).from(pilots)).map((p) => p.pilotId);

  return { allows, admit, pilotOf, pilotIds };
}

// The sign-in library's own record of an account's name.
export interface AccountName {
  provider: string;
  accountId: string;
  name: string;
}

// #178: a pilot is shown by the name of an account linked to them, or else by their address.
export async function pilotsShown(
  database: NodePgDatabase,
  accountNames: readonly AccountName[],
): Promise<ReadonlyMap<string, string>> {
  const named = new Map(
    accountNames.filter((a) => a.name.trim() !== "").map((a) => [`${a.provider}\n${a.accountId}`, a.name.trim()]),
  );
  const shown = new Map(
    (await database.select({ pilotId: pilots.pilotId, address: pilots.address }).from(pilots)).map((p) => [
      p.pilotId,
      p.address,
    ]),
  );
  for (const identity of await database.select().from(signInIdentities)) {
    const name = named.get(`${identity.provider}\n${identity.accountId}`);
    if (name !== undefined) shown.set(identity.pilotId, name);
  }
  return shown;
}

// back-office-reading.ts, `backOfficeOf`
export type PilotsShown = () => Promise<ReadonlyMap<string, string>>;
