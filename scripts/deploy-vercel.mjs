#!/usr/bin/env node
import { execFileSync } from 'node:child_process'
import { readFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const TEAM_ID = process.env.VERCEL_TEAM_ID || 'team_xo9yslHxMxpWNiUxMCX4FoFD'
const PROJECT_ID = process.env.VERCEL_PROJECT_ID || 'prj_VgdW68zb9iAXEXsOAS9GkgwBOnRY'
const PROJECT_NAME = process.env.VERCEL_PROJECT_NAME || 'auraconcepts'
const ENV_FILE = process.env.AURA_VERCEL_ENV || path.join(process.env.HOME || '', '.config', 'auraconcepts', 'vercel.env')

function loadToken() {
  if (process.env.VERCEL_TOKEN) return process.env.VERCEL_TOKEN.trim()
  if (ENV_FILE && existsSync(ENV_FILE)) {
    const content = readFileSync(ENV_FILE, 'utf8')
    const match = content.match(/^VERCEL_TOKEN\s*=\s*(.+)$/m)
    if (match) return match[1].trim().replace(/^['"]|['"]$/g, '')
  }
  return ''
}

const token = loadToken()
if (!token) {
  console.error(`Missing VERCEL_TOKEN (set env VERCEL_TOKEN or put VERCEL_TOKEN=... in ${ENV_FILE})`)
  process.exit(1)
}

function vercelApi(method, endpoint, body) {
  const url = `https://api.vercel.com${endpoint}${endpoint.includes('?') ? '&' : '?'}teamId=${TEAM_ID}`
  const args = [
    '-sS',
    '--retry', '4',
    '--retry-all-errors',
    '--retry-delay', '1',
    '-X', method,
    '-H', `Authorization: Bearer ${token}`,
    '-H', 'Content-Type: application/json',
  ]
  if (body !== undefined) {
    args.push('--data-binary', '@-')
  }
  args.push(url)
  const out = execFileSync('curl', args, {
    input: body !== undefined ? JSON.stringify(body) : undefined,
    maxBuffer: 50 * 1024 * 1024,
    encoding: 'utf8',
  })
  return JSON.parse(out)
}

const tracked = execFileSync('git', ['-C', REPO_DIR, 'ls-files'], { encoding: 'utf8' })
  .split('\n')
  .filter(Boolean)

const files = []
for (const rel of tracked) {
  const full = path.join(REPO_DIR, rel)
  if (!existsSync(full)) continue
  files.push({
    file: rel,
    data: readFileSync(full).toString('base64'),
    encoding: 'base64',
  })
}

console.log(`Uploading ${files.length} tracked files to Vercel (${PROJECT_NAME})...`)
const created = vercelApi('POST', '/v13/deployments', {
  name: PROJECT_NAME,
  project: PROJECT_ID,
  target: 'production',
  files,
})

if (created.error || !created.id) {
  console.error('Vercel deployment creation failed:', JSON.stringify(created.error || created))
  process.exit(1)
}

console.log(`Deployment created: ${created.id} (${created.url})`)

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
for (let attempt = 0; attempt < 60; attempt++) {
  await sleep(2000)
  const status = vercelApi('GET', `/v13/deployments/${created.id}`)
  const state = status.readyState
  console.log(`State: ${state}`)
  if (state === 'READY') {
    const aliases = Array.isArray(status.alias) ? status.alias.join(', ') : status.url
    console.log(`Deployed successfully: ${aliases}`)
    process.exit(0)
  }
  if (state === 'ERROR' || state === 'CANCELED') {
    console.error('Deployment failed:', status.errorCode, status.errorMessage || '')
    process.exit(1)
  }
}

console.error('Timed out waiting for Vercel deployment to become READY')
process.exit(1)
