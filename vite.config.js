import { defineConfig } from 'vite';

// Base config. `base: './'` keeps asset paths relative, which matters later
// when the same build is wrapped by Capacitor for Android/iOS.
export default defineConfig({
  base: './',
  server: {
    host: true,
    open: true,
  },
  preview: {
    // Allow serving over a Cloudflare quick tunnel (*.trycloudflare.com).
    // Vite 5.4+ otherwise rejects unknown Host headers with HTTP 403.
    allowedHosts: ['.trycloudflare.com'],
  },
  build: {
    target: 'es2020',
    assetsInlineLimit: 0,
  },
});
