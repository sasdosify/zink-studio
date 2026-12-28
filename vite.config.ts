import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: '/zink-studio/',
  build: {
    rollupOptions: {
      input: 'app.html'
    }
  },
  plugins: [
    {
      name: 'serve-editor-entry',
      configureServer(server) {
        server.middlewares.use((request, _response, next) => {
          const mutableRequest = request as typeof request & { url?: string }
          if (mutableRequest.url === '/') mutableRequest.url = '/app.html'
          next()
        })
      }
    },
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'ZINK Studio',
        short_name: 'ZINK Studio',
        description: 'Локальная подготовка фотографий для Xiaomi ZINK',
        theme_color: '#111315',
        background_color: '#111315',
        display: 'standalone',
        start_url: '/zink-studio/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
      },
    })
  ]
})
