import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), '')
    const SERVER_URL = env.VITE_SERVER_URL || 'http://192.168.1.52:5000'
    const isWeb = mode === 'web'

    return {
        base: isWeb ? '/mobile/' : '/',
        plugins: [react()],
        define: {
            'import.meta.env.VITE_SERVER_URL': JSON.stringify(SERVER_URL)
        },
        resolve: {
            alias: {
                '@': path.resolve(__dirname, 'src'),
                'services': path.resolve(__dirname, 'src/services'),
            }
        },
        server: {
            port: 5174,
            strictPort: true,
            host: true,
            proxy: {
                '/api': {
                    target: SERVER_URL,
                    changeOrigin: true,
                },
                '/public': {
                    target: SERVER_URL,
                    changeOrigin: true,
                },
            },
        },
        preview: {
            port: 5174,
        },
        build: {
            outDir: isWeb ? 'dist-web' : 'dist',
            emptyOutDir: true,
            chunkSizeWarningLimit: 800,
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
