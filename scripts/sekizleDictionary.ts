import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Plugin } from 'vite'

const version = '2026-12-11-rc4'
const attributionBase = '/obcdle/__sekizle_dictionary__/'
const alphabet = /^[abcçdefgğhıijklmnoöprsştuüvyz]{5}$/

export function sekizleDictionary(root: string, publication = false): Plugin {
  const sources = ['ud-boun', 'tr-wiktionary']
  const packageFiles = new Map<string, Buffer>()
  const verifiedHashes = new Map<string, string>()
  for (const directory of ['', ...sources]) {
    const checksums = readFileSync(resolve(root, directory, 'SHA256SUMS'), 'utf8').trim().split(/\r?\n/)
    for (const line of checksums) {
      const match = /^([a-f0-9]{64}) {2}([\w.-]+)$/.exec(line)
      if (!match || match[2] === '.' || match[2] === '..') throw new Error('Invalid RC4 checksum record')
      const [, hash, name] = match
      const bytes = readFileSync(resolve(root, directory, name))
      if (createHash('sha256').update(bytes).digest('hex') !== hash) {
        throw new Error(`RC4 SHA-256 mismatch: ${directory}/${name}`)
      }
      const key = directory ? `${directory}/${name}` : name
      verifiedHashes.set(key, hash)
      if (name === 'manifest.json' || name === 'LICENSE.txt' || name === 'ATTRIBUTION.md' ||
          name === 'PAGE_ATTRIBUTION.tsv' || (!directory && name.startsWith('sekizle_'))) packageFiles.set(key, bytes)
    }
  }
  function verifiedFile(name: string) {
    const bytes = packageFiles.get(name)
    if (!bytes) throw new Error(`Missing verified RC4 file: ${name}`)
    return bytes
  }
  function verifiedManifest(directory = '') {
    const manifest = JSON.parse(verifiedFile(directory + 'manifest.json').toString('utf8'))
    for (const [name, hash] of Object.entries(manifest.files ?? {})) {
      if (verifiedHashes.get(directory + name) !== hash) throw new Error(`RC4 manifest hash differs: ${directory}${name}`)
    }
    return manifest
  }
  const manifest = verifiedManifest()
  for (const source of sources) {
    verifiedManifest(`${source}/`)
    const digest = verifiedHashes.get(`${source}/manifest.json`)
    if (manifest.source_manifests?.[source] !== digest) throw new Error(`RC4 source manifest differs: ${source}`)
    verifiedFile(`${source}/LICENSE.txt`)
    verifiedFile(`${source}/ATTRIBUTION.md`)
  }
  verifiedFile('tr-wiktionary/PAGE_ATTRIBUTION.tsv')
  if (manifest.version !== version || manifest.license !== 'CC-BY-SA-4.0') throw new Error('Unexpected RC4 manifest')
  function readWords(name: string, size: number) {
    const words = verifiedFile(name).toString('utf8').trimEnd().split(/\r?\n/)
    if (words.length !== size || new Set(words).size !== size || words.some(word => !alphabet.test(word))) {
      throw new Error(`Invalid RC4 word list: ${name}`)
    }
    return words
  }
  const guesses = readWords('sekizle_guesses.txt', 8_497)
  const answers = readWords('sekizle_answers.txt', 1_295)
  const pool = new Set(guesses)
  if (answers.some(word => !pool.has(word))) throw new Error('RC4 answers are missing from valid guesses')
  if (publication && manifest.scope !== 'sekizle-pages-rc4') throw new Error('Unexpected Sekizle Pages package')
  return {
    name: 'obcdle-sekizle-rc4',
    enforce: 'pre',
    transform(_, id) {
      if (!id.replaceAll('\\', '/').endsWith('/src/games/octordle/localDictionary.ts')) return
      return { code: `export const localDictionary = ${JSON.stringify({ version, guesses, answers, attributionBase, publication })}`, map: null }
    },
    generateBundle() {
      if (!publication) return
      for (const [name, bytes] of packageFiles) {
        if (name.startsWith('sekizle_')) continue
        this.emitFile({ type: 'asset', fileName: `__sekizle_dictionary__/${name}`, source: bytes })
      }
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const path = request.url?.split('?')[0]
        if (!path?.startsWith(attributionBase)) return next()
        const name = path.slice(attributionBase.length)
        const bytes = name.startsWith('sekizle_') ? undefined : packageFiles.get(name)
        if (!bytes) {
          response.writeHead(404).end()
          return
        }
        response.setHeader('Content-Type', name.endsWith('.json') ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8')
        response.end(bytes)
      })
    },
  }
}
