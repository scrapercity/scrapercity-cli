// test/db-doctors.test.mjs - run with: node --test test/db-doctors.test.mjs
// The Doctors Database (Dec 2026) as its own tool: the client's dbDoctors, the query_doctors_database tool, the CLI's
// db-doctors and plan_search's database "doctors". No request leaves the machine.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { execFileSync } from 'child_process'
import { fileURLToPath } from 'url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const CAPTURE_MOD = path.join(ROOT, 'test', 'fetch-capture.mjs')

async function withFetch(run) {
  const calls = []
  const prev = globalThis.fetch
  globalThis.fetch = async (url, opts = {}) => {
    calls.push({ url: String(url), method: opts.method || 'GET', body: opts.body ? JSON.parse(opts.body) : null })
    return new Response('{"data":[]}', { status: 200 })
  }
  process.env.SCRAPERCITY_API_KEY = 'k'
  try { await run() } finally { globalThis.fetch = prev }
  return calls
}

test('dbDoctors: a GET to the doctors endpoint, a long search a POST with a JSON body', async () => {
  const sc = await import('../lib/client.mjs')
  const calls = await withFetch(async () => {
    await sc.dbDoctors({ category: ['Family Medicine'], state: 'Texas', providerType: 'individual', npi: ['1679576722'], hasPhone: 'true', page: undefined })
    await sc.dbDoctors({ keyword: ['x'.repeat(7000)] })
  })
  assert.equal(calls[0].method, 'GET')
  const u = new URL(calls[0].url)
  assert.equal(u.pathname, '/api/v1/database/doctors')
  assert.deepEqual(u.searchParams.getAll('category'), ['Family Medicine'])
  assert.equal(u.searchParams.get('providerType'), 'individual')
  assert.deepEqual(u.searchParams.getAll('npi'), ['1679576722'])
  assert.equal(u.searchParams.has('page'), false)
  assert.equal(calls[1].method, 'POST')
  assert.equal(new URL(calls[1].url).pathname, '/api/v1/database/doctors')
  assert.deepEqual(calls[1].body, { keyword: ['x'.repeat(7000)] })
})

test('query_doctors_database: doctors filters only, string booleans, sent to the doctors endpoint', async () => {
  const { UTILITY_TOOLS } = await import('../lib/utilityTools.mjs')
  const t = UTILITY_TOOLS.find(x => x.name === 'query_doctors_database')
  assert.ok(t)
  const props = Object.keys(t.inputSchema.properties)
  for (const k of ['keyword', 'category', 'location', 'providerType', 'npi', 'hasPhone', 'excludeDelivered', 'after']) assert.ok(props.includes(k), k)
  for (const k of ['url', 'box', 'minRating', 'maxLocations', 'hasContact', 'replaceLeftContacts', 'dataset', 'country']) assert.ok(!props.includes(k), k)
  assert.ok(!/[–—]/.test(JSON.stringify(t)))
  const plan = UTILITY_TOOLS.find(x => x.name === 'plan_search')
  assert.ok(plan.inputSchema.properties.database.enum.includes('doctors'))
  const { callTool } = await import('../lib/tools.mjs')
  const calls = await withFetch(() => callTool('query_doctors_database', { keyword: ['dentist'], hasPhone: true, hasEmail: false, after: 0 }))
  const u = new URL(calls[0].url)
  assert.equal(u.pathname, '/api/v1/database/doctors')
  assert.equal(u.searchParams.get('hasPhone'), 'true')
  assert.equal(u.searchParams.has('hasEmail'), false)
  assert.equal(u.searchParams.get('after'), '0')
})

test('CLI db-doctors passes its filters', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'sc-test-')), 'req.jsonl')
  fs.writeFileSync(file, '')
  execFileSync(process.execPath, ['--import', CAPTURE_MOD, path.join(ROOT, 'bin', 'cli.mjs'), 'db-doctors',
    '--keyword', 'pediatric dentist', '--location', 'Houston, TX; 78701', '--provider-type', 'organization', '--npi', '1679576722, 1234567893', '--has-phone'],
  { env: { ...process.env, SC_CAPTURE: file, SCRAPERCITY_API_KEY: 'k' }, stdio: 'pipe' })
  const [r] = fs.readFileSync(file, 'utf-8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l))
  const u = new URL(r.url)
  assert.equal(u.pathname, '/api/v1/database/doctors')
  assert.equal(u.searchParams.get('keyword'), 'pediatric dentist')
  assert.deepEqual(u.searchParams.getAll('location'), ['Houston, TX', '78701'])
  assert.equal(u.searchParams.get('providerType'), 'organization')
  assert.deepEqual(u.searchParams.getAll('npi'), ['1679576722', '1234567893'])
  assert.equal(u.searchParams.get('hasPhone'), 'true')
})
