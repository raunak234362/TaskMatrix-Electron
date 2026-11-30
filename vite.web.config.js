import { resolve } from 'path'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const rootDir = process.cwd()
  const env = loadEnv(mode, rootDir, '')
  const targetUrl = (
    env.VITE_SOCKET_URL ||
    env.VITE_BASE_URL?.replace('/v1/', '') ||
    'https://project-station.whiteboardtec.com:5160'
  ).replace(/\/$/, '')

  return {
    root: resolve(rootDir, 'src/renderer'),
    envDir: rootDir,
    publicDir: resolve(rootDir, 'src/renderer/public'),
    base: './',
    resolve: {
      alias: {
        '@renderer': resolve(rootDir, 'src/renderer/src'),
        '@tailwindcss/typography': resolve(rootDir, 'node_modules/@tailwindcss/typography')
      }
    },
    server: {
      host: '0.0.0.0',
      proxy: {
        '/v1': {
          target: targetUrl,
          changeOrigin: true,
          secure: false
        },
        '/socket.io': {
          target: targetUrl,
          changeOrigin: true,
          ws: true,
          secure: false
        }
      }
    },
    preview: {
      host: '0.0.0.0',
      port: 4173
    },
    build: {
      outDir: resolve(rootDir, 'dist-web'),
      emptyOutDir: true
    },
    plugins: [react(), tailwindcss()]
  }
})
