import {
  bigint,
  boolean,
  index,
  integer,
  json,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

export const pilots = pgTable("pilots", {
  pilotId: uuid("pilot_id").primaryKey(),
  address: text("address").notNull().unique(),
});

export const signInIdentities = pgTable(
  "sign_in_identities",
  {
    provider: text("provider").notNull(),
    accountId: text("account_id").notNull(),
    pilotId: uuid("pilot_id")
      .notNull()
      .references(() => pilots.pilotId),
  },
  (table) => [primaryKey({ columns: [table.provider, table.accountId] })],
);

// MVP §11, *The flight record*
export const flightEvents = pgTable(
  "flight_events",
  {
    sequence: bigint("sequence", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    flightId: text("flight_id").notNull(),
    step: text("step").notNull(),
    attempt: text("attempt").notNull(),
    turnIndex: integer("turn_index").notNull(),
    retry: integer("retry").notNull(),
    pilotId: text("pilot_id").notNull(),
    at: text("at").notNull(),
    data: json("data").notNull(),
    schemaVersion: text("schema_version"),
  },
  (table) => [
    unique("flight_events_key").on(table.flightId, table.step, table.attempt, table.turnIndex, table.retry),
    index("flight_events_pilot").on(table.pilotId, table.flightId),
  ],
);

// MVP §5; ADR 0003
export const packageEvents = pgTable(
  "package_events",
  {
    sequence: bigint("sequence", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    preparationId: text("preparation_id").notNull(),
    step: text("step").notNull(),
    attempt: text("attempt").notNull(),
    turnIndex: integer("turn_index").notNull(),
    retry: integer("retry").notNull(),
    at: text("at").notNull(),
    data: json("data").notNull(),
    schemaVersion: text("schema_version").notNull(),
  },
  (table) => [
    unique("package_events_key").on(table.preparationId, table.step, table.attempt, table.turnIndex, table.retry),
  ],
);

export const betterAuthUser = pgTable("better_auth_user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const betterAuthSession = pgTable("better_auth_session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => betterAuthUser.id, { onDelete: "cascade" }),
});

export const betterAuthAccount = pgTable("better_auth_account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => betterAuthUser.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const betterAuthVerification = pgTable("better_auth_verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});
