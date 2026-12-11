import { defineConfig } from 'vitest/config';
import legacy from '@vitejs/plugin-legacy';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import pkg from './package.json' with { type: 'json' };

/**
 * Identificador de la versión de la app: un hash del código y las canciones.
 * Solo cambia cuando cambia algo de eso (no cuando cambian los repertorios en data/).
 */
function hashFiles(paths: string[]): string {
  const h = createHash('sha256');
  const walk = (p: string) => {
    if (!existsSync(p)) return;
    if (statSync(p).isDirectory()) {
      for (const f of readdirSync(p).sort()) walk(join(p, f));
    } else {
      h.update(p).update(readFileSync(p));
    }
  };
  paths.forEach(walk);
  return h.digest('hex').slice(0, 10);
}

const BUILD_ID = hashFiles(['src', 'songs', 'public', 'index.html', 'package.json', 'vite.config.ts']);

/**
 * Publica data.json con los repertorios y directores del repositorio.
 * La app lo consulta al abrirse (sin caché), así los dispositivos sin token
 * reciben los repertorios nuevos sin reinstalar ni borrar datos.
 */
function siteData(): Plugin {
  return {
    name: 'vxv-site-data',
    apply: 'build',
    generateBundle() {
      const dir = 'data/setlists';
      const setlists = existsSync(dir)
        ? readdirSync(dir)
            .filter((f) => f.endsWith('.json'))
            .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')))
        : [];
      const directors = existsSync('data/directors.json') ? JSON.parse(readFileSync('data/directors.json', 'utf8')) : [];
      this.emitFile({
        type: 'asset',
        fileName: 'data.json',
        source: JSON.stringify({ build: BUILD_ID, setlists, directors }),
      });
    },
  };
}

// La app se publica en https://walheredia.github.io/chords/
export default defineConfig({
  base: '/chords/',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_ID__: JSON.stringify(BUILD_ID),
  },
  plugins: [
    react(),
    siteData(),
    // Versión adicional para tablets y teléfonos con navegadores viejos.
    legacy({ targets: ['chrome >= 49', 'safari >= 12', 'firefox >= 60'] }),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icons/apple-touch-icon.png', 'icons/favicon-64.png'],
      manifest: {
        name: 'VxV Chords',
        short_name: 'VxV Chords',
        description: 'Cancionero en grados con transposición automática',
        lang: 'es',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#ffffff',
        theme_color: '#ffffff',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
      },
    }),
  ],
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
