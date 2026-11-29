import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'

function inlineCss(): Plugin {
  return {
    name: 'inline-css',
    enforce: 'post',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (!ctx.bundle) return html // dev server: do nothing
        // Preload the Latin Archivo file (with the width axis) so headings don't reflow when it arrives.
        const font = Object.keys(ctx.bundle).find((f) => /archivo-latin-wdth-normal.*.woff2$/.test(f))
        if (font) {
          html = html.replace(
            '</title>',
            `</title>
    <link rel="preload" href="/${font}" as="font" type="font/woff2" crossorigin />`,
          )
        }
        return html.replace(
          /<link rel="stylesheet"[^>]*href="\/?(assets\/[^"]+\.css)"[^>]*>/g,
          (match, file) => {
            const asset = ctx.bundle![file]
            return asset && asset.type === 'asset'
              ? `<style>${asset.source}</style>`
              : match
          },
        )
      },
    },
  }
}

// Vite config — https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), inlineCss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
  },
})
