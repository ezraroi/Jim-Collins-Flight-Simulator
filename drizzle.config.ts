// MVP §11, *The flight record*; CODING_STANDARDS.md, *The flight record and the pipeline*
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "src/mechanics/database/schema.ts",
  out: "src/mechanics/database/migrations",
});
