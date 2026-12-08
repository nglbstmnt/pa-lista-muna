import { defineConfig } from "drizzle-kit";

// Optional: `npm run db:push` syncs the schema, `npm run db:studio` opens a table browser.
// The app also creates its tables automatically on first request.
export default defineConfig({
  schema: "./lib/db/schema.ts",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
});
