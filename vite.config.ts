import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // "prompt" never swaps the app out from under a running match: a new version waits until the app is fully closed.
      registerType: "prompt",
      injectRegister: false,
      includeAssets: ["favicon.svg", "omnitrix-logo.png", "icons/apple-touch-icon.png"],
      manifest: {
        id: "/",
        name: "Alien Arena",
        short_name: "Alien Arena",
        description: "A sci-fi card battle game. Build your roster, choose your move, and defend the arena.",
        start_url: "/",
        scope: "/",
        display: "standalone",
        orientation: "portrait",
        background_color: "#000000",
        theme_color: "#000000",
        lang: "en",
        categories: ["games", "entertainment"],
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // Everything the game needs offline (code, fonts, all 52 character images) is cached on first visit.
        // The 8 MB intro video is left out; the intro skips itself when it cannot load.
        globPatterns: ["**/*.{js,css,html,svg,png,webp,woff2,webmanifest}"],
        globIgnores: ["media/**", "characters/**/*.png"],
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/ws/, /^\/health/],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  server: { proxy: { "/ws": { target: "ws://127.0.0.1:8787", ws: true } } },
  preview: { proxy: { "/ws": { target: "ws://127.0.0.1:8787", ws: true } } },
});
