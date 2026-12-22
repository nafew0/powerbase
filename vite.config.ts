import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

// Vendor chunks, first match wins. What a library needs goes with it, unless it is
// listed itself. The first two are small helpers the calendar shares with other
// pages: inside its chunk, Home and chat would load the whole calendar.
const CHUNKS: [string, string[]][] = [
    ['vendor-shared', ['prop-types']],
    ['vendor-lodash', ['lodash']],
    ['vendor-react', ['react', 'react-dom', 'react-router', 'react-router-dom', 'scheduler']],
    ['vendor-supabase', ['@supabase/supabase-js']],
    ['vendor-ui', ['lucide-react', 'date-fns']],
    // Loaded only when a page needs them (React.lazy)
    ['vendor-calendar', ['react-big-calendar']],
    ['vendor-emoji', ['emoji-picker-react']],
];

// https://vitejs.dev/config/
export default defineConfig(({ command, mode }) => {
    const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env };
    if (command === 'build') {
        const required = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY'];
        const missing = required.filter((key) => !env[key]?.trim());
        if (missing.length > 0) {
            throw new Error(`Missing required production build variables: ${missing.join(', ')}`);
        }
    }

    return {
    plugins: [react()],
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './src'),
        },
    },
    // macOS reserves port 5000 for AirPlay Receiver, so default to 5173.
    server: {
        port: Number(env.DEV_PORT) || 5173,
        open: false,
    },
    preview: {
        port: Number(env.DEV_PORT) || 5173,
    },
    build: {
        outDir: 'dist',
        sourcemap: process.env.SOURCEMAP === 'true',
        rollupOptions: {
            output: {
                manualChunks: id => CHUNKS.find(([, packages]) => packages.some(name => id.includes(`/node_modules/${name}/`)))?.[0],
            },
        },
        chunkSizeWarningLimit: 600,
    },
    };
});
