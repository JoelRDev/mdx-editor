import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const workerSafeCharacterDecoder = require.resolve('decode-named-character-reference')

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      'decode-named-character-reference': workerSafeCharacterDecoder,
    },
  },
  worker: {
    format: 'es',
  },
})
