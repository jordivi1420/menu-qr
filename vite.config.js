import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  optimizeDeps: { include: ['pdfjs-dist', 'tesseract.js'] },
  build: {
    rollupOptions: {
      output: {
        // The OCR worker looks up the selected language by its fixed filename.
        assetFileNames: asset => asset.names.includes('spa.traineddata.gz')
          ? 'assets/ocr/v1/spa.traineddata.gz'
          : 'assets/[name]-[hash][extname]',
      },
    },
  },
})
