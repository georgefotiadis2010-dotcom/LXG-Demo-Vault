import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { defineConfig, type Plugin } from 'vite'

const ICLOUD_MUSIC_ROOT = path.join(
  os.homedir(),
  'Library/Mobile Documents/com~apple~CloudDocs/LXG/Music'
)
const VOCAL_DEMOS_DIR = path.join(ICLOUD_MUSIC_ROOT, 'Vocal Songs/Demos')
const BEATS_DEMOS_DIR = path.join(ICLOUD_MUSIC_ROOT, 'Beats (Demos)')
const AUDIO_EXTS = new Set(['.mp3', '.wav', '.m4a', '.aac', '.ogg', '.flac'])

const MIME_BY_EXT: Record<string, string> = {
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.ogg': 'audio/ogg',
  '.flac': 'audio/flac',
}

interface LocalDemoDescriptor {
  relativePath: string
  root: 'vocals' | 'beats'
  fileName: string
  category: string
  size: number
  mtimeMs: number
  mimeType: string
}

function scanDemosDir(
  dir: string,
  root: 'vocals' | 'beats',
  baseDir: string,
  results: LocalDemoDescriptor[]
) {
  if (!fs.existsSync(dir)) return
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue
    if (entry.name.endsWith('.band')) continue
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      scanDemosDir(fullPath, root, baseDir, results)
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase()
      if (!AUDIO_EXTS.has(ext)) continue
      const stat = fs.statSync(fullPath)
      const rel = path.relative(baseDir, fullPath)
      const parts = rel.split(path.sep)
      const category = parts.length > 1 ? parts[0] : root === 'vocals' ? 'Vocal Demos' : 'Beats'
      results.push({
        relativePath: `${root}/${rel.split(path.sep).join('/')}`,
        root,
        fileName: entry.name,
        category,
        size: stat.size,
        mtimeMs: stat.mtimeMs,
        mimeType: MIME_BY_EXT[ext] ?? 'audio/mpeg',
      })
    }
  }
}

function attachLocalDemosMiddleware(middlewares: {
  use: (
    route: string,
    fn: (req: IncomingMessage, res: ServerResponse, next: () => void) => void
  ) => void
}) {
  middlewares.use('/api/local-demos', (req, res, next) => {
    const reqUrl = new URL(req.url || '/', 'http://localhost')

    if (reqUrl.pathname === '/' || reqUrl.pathname === '') {
      const demos: LocalDemoDescriptor[] = []
      scanDemosDir(VOCAL_DEMOS_DIR, 'vocals', VOCAL_DEMOS_DIR, demos)
      scanDemosDir(BEATS_DEMOS_DIR, 'beats', BEATS_DEMOS_DIR, demos)
      demos.sort((a, b) => b.mtimeMs - a.mtimeMs)

      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.end(JSON.stringify({ count: demos.length, demos }))
      return
    }

    if (reqUrl.pathname === '/file') {
      const relParam = reqUrl.searchParams.get('path') || ''
      const slashIdx = relParam.indexOf('/')
      if (slashIdx === -1) {
        res.statusCode = 400
        res.end('Invalid path')
        return
      }
      const rootKey = relParam.slice(0, slashIdx)
      const subPath = relParam.slice(slashIdx + 1)
      const baseDir =
        rootKey === 'vocals'
          ? VOCAL_DEMOS_DIR
          : rootKey === 'beats'
          ? BEATS_DEMOS_DIR
          : null

      if (!baseDir) {
        res.statusCode = 400
        res.end('Invalid root')
        return
      }

      const resolvedBase = path.resolve(baseDir)
      const targetPath = path.resolve(baseDir, subPath)
      if (!targetPath.startsWith(resolvedBase + path.sep)) {
        res.statusCode = 403
        res.end('Forbidden')
        return
      }

      const ext = path.extname(targetPath).toLowerCase()
      if (!AUDIO_EXTS.has(ext) || !fs.existsSync(targetPath)) {
        res.statusCode = 404
        res.end('Not found')
        return
      }

      const stat = fs.statSync(targetPath)
      res.setHeader('Content-Type', MIME_BY_EXT[ext] ?? 'audio/mpeg')
      res.setHeader('Content-Length', stat.size)
      fs.createReadStream(targetPath).pipe(res)
      return
    }

    next()
  })
}

function localDemosPlugin(): Plugin {
  return {
    name: 'lxg-local-demos-bridge',
    configureServer(server) {
      attachLocalDemosMiddleware(server.middlewares)
    },
    configurePreviewServer(server) {
      attachLocalDemosMiddleware(server.middlewares)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: process.env.GITHUB_PAGES === 'true' ? '/LXG-Demo-Vault/' : '/',
  plugins: [react(), tailwindcss(), localDemosPlugin()],
  build: {
    target: 'esnext',
  },
})
