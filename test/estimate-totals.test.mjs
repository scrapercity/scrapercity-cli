// The CLI prints a guessed total as a guess, and the database tools and docs name the two paging fields.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const run = (cmd, pagination) => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'sc-test-')), 'stub.mjs')
  fs.writeFileSync(file, `globalThis.fetch = async () => new Response(${JSON.stringify(JSON.stringify({ data: [], pagination }))}, { status: 200 })\n`)
  return execFileSync(process.execPath, ['--import', file, path.join(ROOT, 'bin', 'cli.mjs'), cmd, '--state', 'Texas'],
    { env: { ...process.env, SCRAPERCITY_API_KEY: 'k' }, stdio: 'pipe' }).toString().split('\n')[0]
}

for (const [cmd, noun] of [['db-leads', 'leads'], ['db-local', 'businesses'], ['db-doctors', 'providers']]) {
  test(`CLI ${cmd}: an estimated total reads as one, an exact total as before`, () => {
    const est = { total: 32909, page: 2, totalPages: 330, total_is_estimate: true }
    assert.equal(run(cmd, { ...est, has_more: true }), `about 32909 total ${noun} (estimate), page 2; more ${noun} follow this page`)
    assert.equal(run(cmd, { ...est, has_more: false }), `about 32909 total ${noun} (estimate), page 2; no more ${noun} after this page`)
    assert.equal(run(cmd, { total: 250, page: 1, totalPages: 3, total_is_estimate: false, has_more: true }), `250 total ${noun}, page 1 of 3`)
    assert.equal(run(cmd, { total: 0, page: 1, totalPages: 0, total_is_estimate: false, has_more: false }), `0 total ${noun}, page 1 of 0`)
  })
}

test('the four database tools name has_more and total_is_estimate, and no doc says to loop to totalPages', async () => {
  const { TOOLS } = await import('../lib/tools.mjs')
  for (const n of ['query_lead_database', 'query_local_business_database', 'query_doctors_database', 'query_ecommerce_database']) {
    const d = TOOLS.find((t) => t.name === n).description
    assert.match(d, /pagination\.has_more/); assert.match(d, /pagination\.total_is_estimate/)
  }
  assert.doesNotMatch(fs.readFileSync(path.join(ROOT, 'AGENT_DOCS.txt'), 'utf-8'), /until page > totalPages/)
})
