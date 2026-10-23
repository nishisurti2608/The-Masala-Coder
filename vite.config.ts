import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig, esmExternalRequirePlugin } from 'vite'
import { cloudflare } from '@cloudflare/vite-plugin'

// https://vite.dev/config/
export default defineConfig({
  // MongoDB's tr46 dependency uses require('punycode/'); bundle its installed ESM
  // implementation so the Worker does not receive an external CommonJS require.
  resolve: { alias: [{ find: /^punycode\/$/, replacement: fileURLToPath(new URL('./node_modules/punycode/punycode.es6.js', import.meta.url)) }] },
  environments: {
    tmc_pickup_ordering: {
      optimizeDeps: { rolldownOptions: { plugins: [esmExternalRequirePlugin({ external: ['punycode/'], skipDuplicateCheck: true })] } },
    },
  },
  plugins: [react(), cloudflare()],
})
