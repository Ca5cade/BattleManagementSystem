import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import cesium from 'vite-plugin-cesium';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'path';

export default defineConfig({
  plugins: [
    react(),
    cesium(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,json,glb,gltf}'],
        maximumFileSizeToCacheInBytes: 10 * 1024 * 1024 // 10MB
      },
      manifest: {
        name: 'Command BMS',
        short_name: 'BMS',
        description: 'Battlefield Management System Offline',
        theme_color: '#020617',
        background_color: '#020617',
        display: 'standalone',
      }
    })
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src/map3d'),
      '@map3d': path.resolve(__dirname, './src/map3d')
    }
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true
  }
});
