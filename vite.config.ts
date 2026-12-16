import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'

export default defineConfig({
  base: './',
  plugins: [react(), tailwind()],
  build: {
    chunkSizeWarningLimit: 1100,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('data/trials.json')) return 'trials'
          if (id.includes('/echarts/') || id.includes('/zrender/')) return 'charts'
        },
      },
    },
  },
})
