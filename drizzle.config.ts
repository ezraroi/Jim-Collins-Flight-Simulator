import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "src/mechanics/database/schema.ts",
  out: "src/mechanics/database/migrations",
});
