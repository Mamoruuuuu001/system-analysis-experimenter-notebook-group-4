import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  server: {
    port: 5180,
    strictPort: true,
    // API_PROXY lets the Playwright tests point the dev server at a test back end
    proxy: { '/api': process.env.API_PROXY ?? 'http://localhost:5050' },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          flow: ['@xyflow/react', '@dagrejs/dagre'],
          charts: ['recharts'],
          motion: ['motion'],
        },
      },
    },
  },
})
