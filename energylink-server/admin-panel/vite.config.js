import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// Admin Panel Configuration (Standalone)
export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), '')
    const BACKEND_URL = env.VITE_BACKEND_URL || env.VITE_SERVER_URL || 'http://127.0.0.1:5000'

    return {
        plugins: [react()],
        define: {
            'import.meta.env.VITE_SERVER_URL': JSON.stringify(env.VITE_SERVER_URL || '')
        },
        resolve: {
            alias: {
                '@': path.resolve(__dirname, 'src'),
                'services': path.resolve(__dirname, 'src/services'),
                'context': path.resolve(__dirname, 'src/context'),
                'components': path.resolve(__dirname, 'src/components'),
                'hooks': path.resolve(__dirname, 'src/hooks'),
                'utils': path.resolve(__dirname, 'src/utils'),
                'styles': path.resolve(__dirname, 'src/styles'),
            }
        },
        server: {
            port: 5173,
            strictPort: true,
            host: true,
            proxy: {
                '/api': {
                    target: BACKEND_URL,
                    changeOrigin: true,
                },
                '/public': {
                    target: BACKEND_URL,
                    changeOrigin: true,
                },
            },
        },
        build: {
            outDir: 'dist',
            emptyOutDir: true,
            chunkSizeWarningLimit: 1000,
            rollupOptions: {
                output: {
                    manualChunks(id) {
                        if (id.includes('node_modules')) return 'vendor'
                    }
                }
            }
        }
    }
})
