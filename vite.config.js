import { defineConfig } from 'vite';

// Base config. `base: './'` keeps asset paths relative, which matters later
// when the same build is wrapped by Capacitor for Android/iOS.
export default defineConfig({
  base: './',
  server: {
    host: true,
    open: true,
  },
  build: {
    target: 'es2020',
    assetsInlineLimit: 0,
  },
});
