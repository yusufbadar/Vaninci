/// <reference types="vitest/config" />
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { vaninciServer } from './server/dev.ts'

export default defineConfig(({ command, isSsrBuild }) => ({
  plugins: [react(), vaninciServer()],
  worker: { format: 'es' },
  // in the finished site the painter comes with sky, land and plain lines, and what builds everything else follows in parcels of its own
  resolve: { alias: command === 'build' && !isSsrBuild ? [{ find: /^\.\/objects\/index\.ts$/, replacement: fileURLToPath(new URL('src/engine/objects/parcels.ts', import.meta.url)) }] : [] },
  build: {
    target: ['chrome123', 'edge123', 'safari17.5', 'firefox128'],
    modulePreload: { polyfill: false },
    manifest: !isSsrBuild,
    license: isSsrBuild ? false : { fileName: 'licences.txt' },
    // everything from one server that is awake anyway: small pictures in the scripts only make them larger
    assetsInlineLimit: 1024,
    copyPublicDir: !isSsrBuild,
    reportCompressedSize: false,
  },
  // a busy laptop or a small build server may take a while over the largest drawings
  test: { testTimeout: 30_000, hookTimeout: 30_000 },
}))
