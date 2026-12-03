import { readFileSync } from 'node:fs'
import { build, defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { crx } from '@crxjs/vite-plugin'
import manifest from './manifest.json'

// jsPDF's unused `pdfobjectnewwindow` mode carries a cdnjs script URL, and the
// Web Store's remote-code scan ("Blue Argon") rejects the package for it (https://github.com/TheLinc/cover-me/commit/8e6dfae2631ae4f2c715713ae64f40f39e1ac394).
function stripJsPdfRemoteCode(): Plugin {
  const REMOTE_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdfobject/2.1.1/pdfobject.min.js'
  const REMOTE_JS = /https?:\/\/[^\s"'`]+\.js\b/g
  return {
    name: 'strip-jspdf-remote-code',
    enforce: 'post',
    generateBundle(_options, bundle) {
      for (const file of Object.values(bundle)) {
        if (file.type !== 'chunk') continue
        if (file.code.includes(REMOTE_URL)) {
          file.code = file.code.split(REMOTE_URL).join('')
        }
        // A dependency bump can change the URL, so any one left fails the build (https://github.com/TheLinc/cover-me/commit/8e6dfae2631ae4f2c715713ae64f40f39e1ac394).
        const leftover = file.code.match(REMOTE_JS)
        if (leftover) {
          this.error(
            `[strip-jspdf-remote-code] ${file.fileName} still contains remote .js URL(s) after stripping: ` +
              `${[...new Set(leftover)].join(', ')}. ` +
              `Manifest V3 forbids remotely hosted code — update the strip rule before building.`,
          )
        }
      }
    },
  }
}

// executeScript needs one classic file, and CRXJS 2.4's `?script&iife` isn't
// implemented while `?script` exposes the chunk to every site, so the content
// script is built on its own as an IIFE (https://github.com/TheLinc/cover-me/commit/50badfd9695dd1cb0ee857c829fa9b186245fa12).
export const CONTENT_SCRIPT_FILE = 'content.js'

function contentScriptIife(): Plugin {
  const iifeBuild = (write: boolean) =>
    build({
      configFile: false,
      logLevel: 'warn',
      esbuild: { legalComments: 'none' },
      build: {
        write,
        outDir: 'dist',
        emptyOutDir: false,
        copyPublicDir: false,
        lib: { entry: 'src/content/index.ts', formats: ['iife'], name: 'coverMeContent', fileName: () => CONTENT_SCRIPT_FILE },
      },
    })
  return {
    name: 'content-script-iife',
    async generateBundle() {
      const [out] = (await iifeBuild(false)) as { output: { code: string }[] }[]
      this.emitFile({ type: 'asset', fileName: CONTENT_SCRIPT_FILE, source: out.output[0].code })
    },
    configureServer(server) {
      // CRXJS's dev server serves from dist/, so the file is written there (https://github.com/TheLinc/cover-me/commit/50badfd9695dd1cb0ee857c829fa9b186245fa12).
      const rebuild = () => iifeBuild(true).catch((e) => server.config.logger.error(String(e)))
      rebuild()
      server.watcher.on('change', (file) => {
        if (file.replace(/\\/g, '/').includes('/src/content/')) rebuild()
      })
    },
  }
}

// The Geist fonts' SIL OFL asks that the license ship with every copy (https://github.com/TheLinc/cover-me/commit/af385c6e0857977e93222ae63d1aca841c390c32).
function fontLicense(): Plugin {
  return {
    name: 'font-license',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'fonts/OFL.txt', source: readFileSync('src/fonts/OFL.txt', 'utf8') })
    },
  }
}

// `--mode localdb` (pnpm dev / build:local) targets the local Supabase
// stack from .env.localdb, so the service worker also needs host access to it,
// and the local website must be able to ask for its sign-in (#463).
// Production builds use manifest.json unchanged.
const LOCAL_SUPABASE = 'http://127.0.0.1:54321/*'
const LOCAL_WEB = 'http://localhost/*'
// A public key with no private half, so every local build has the ID mapoakicggnmdpfplfhdlipopdmikjmm,
// which backend/scripts/local-env.mjs gives the website (#463).
const LOCAL_KEY = 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAkp9jFj+gfwwdS1tsm4l68EDehxr9mtfBvmGe2bTKwCPMBU2koyNMitvDdAlvuEQpxBE06wnt7NpVNJmHPC+okGIsSCp36cG0lxRV77H9nDdDvPcaX9G2sG8zdN1qcdGqEzpN690pYvu4zVRoUJ/fU4MoAU67RzPI37nj96UEgXVynLvtfeMf51hk0QoZOO89lSFC1/8fp2hvO2vxn/t/EPRYdztYpNMuidgJqXr93xYGnzYjbZuUf2P4GH2hp3R3h+v/5dIz8JijHkJC5fYsFRWUXxgpQI8L6PNV5GjUvcRpgJOqovueLi5jZSe1Qm4f4ftNaER7YHF27L//IyFztwIDAQAB'

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    crx({
      manifest: mode === 'localdb'
        ? {
            ...manifest,
            key: LOCAL_KEY,
            host_permissions: [...manifest.host_permissions, LOCAL_SUPABASE],
            externally_connectable: { matches: [...manifest.externally_connectable.matches, LOCAL_WEB] },
          }
        : manifest,
    }),
    contentScriptIife(),
    stripJsPdfRemoteCode(),
    fontLicense(),
  ],
  // Legal comments in jsPDF's deps carry URLs the Web Store scanner sees (https://github.com/TheLinc/cover-me/commit/8e6dfae2631ae4f2c715713ae64f40f39e1ac394).
  esbuild: {
    legalComments: 'none',
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 1000,
    // The welcome and editor tabs aren't in the manifest, so CRXJS wouldn't build them (#118).
    rollupOptions: { input: { welcome: 'src/welcome/index.html', editor: 'src/editor/index.html' } },
  },
}))
