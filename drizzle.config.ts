import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  dialect: 'sqlite',
  schema: './src/server/platform/schema.ts',
  out: './drizzle',
  casing: 'snake_case',
})
