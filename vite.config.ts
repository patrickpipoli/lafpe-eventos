import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'firebase-vendor',
              test: /node_modules[\\/](firebase|@firebase)/,
            },
            {
              name: 'react-vendor',
              test: /node_modules[\\/](react|react-dom|lucide-react)/,
            },
          ],
        },
      },
    },
  },
})
