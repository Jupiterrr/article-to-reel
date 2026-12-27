import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  server: {
    port: 3000,
    // Saving a draft or a rating must not reload the page.
    watch: {
      ignored: [
        `${import.meta.dirname}/__data__/**`,
        `${import.meta.dirname}/evals/rounds/**`,
        `${import.meta.dirname}/evals/human-scores.json`,
      ],
    },
  },
  resolve: {
    tsconfigPaths: true,
  },
  optimizeDeps: {
    // Only the server uses these. Vite would prepare them for the browser and stop at their
    // native files.
    exclude: ['@napi-rs/canvas', '@libsql/client'],
  },
  plugins: [
    {
      // Recreated Reels contain other people's photos and videos, so nothing in local/
      // may be built in.
      name: 'leave-out-local-reels',
      apply: 'build',
      enforce: 'pre',
      load: (id) => (id.startsWith(`${import.meta.dirname}/local/`) ? 'export {}' : undefined),
    },
    tailwindcss(),
    // The React plugin must come after the TanStack Start plugin.
    tanstackStart(),
    viteReact(),
  ],
})
