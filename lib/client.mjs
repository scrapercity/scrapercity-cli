// lib/client.mjs — Shared ScraperCity API client
import fs from 'fs'
import path from 'path'
import os from 'os'
import { ENDPOINTS } from './catalog.generated.mjs'

const DEFAULT_BASE = 'https://app.scrapercity.com'
// What a call with no key is told (v1.0.36): the start_here tool and /api/v1/start need no key and explain how to get one.
export const NO_KEY_MESSAGE = 'No ScraperCity API key yet. Call the start_here tool first (it needs no key): it explains ScraperCity, the plans and the trial, and runs real searches with live counts. To get a key, ask your user to sign up at https://app.scrapercity.com/signup and copy the key from https://app.scrapercity.com/dashboard/api-docs into SCRAPERCITY_API_KEY (CLI: scrapercity login).'
let BASE = DEFAULT_BASE
let KEY_OVERRIDE = null
const RC_PATH = path.join(os.homedir(), '.scrapercityrc')

// ── Auth ──────────────────────────────────────────────────────
// Library use: configure({ apiKey }) sets the key in code (it wins over the env var and the rc file).
export function configure({ apiKey, baseUrl } = {}) {
  if (apiKey !== undefined) KEY_OVERRIDE = apiKey || null
  if (baseUrl !== undefined) BASE = (baseUrl || DEFAULT_BASE).replace(/\/+$/, '')
}

export function getApiKey() {
  // 0) configure({ apiKey })
  if (KEY_OVERRIDE) return KEY_OVERRIDE
  // 1) env var
  if (process.env.SCRAPERCITY_API_KEY) return process.env.SCRAPERCITY_API_KEY
  // 2) rc file
  if (fs.existsSync(RC_PATH)) {
    const rc = JSON.parse(fs.readFileSync(RC_PATH, 'utf-8'))
    if (rc.apiKey) return rc.apiKey
  }
  return null
}

export function saveApiKey(key) {
  fs.writeFileSync(RC_PATH, JSON.stringify({ apiKey: key }), { mode: 0o600 })
}

// ── HTTP helpers ──────────────────────────────────────────────
async function req(method, urlPath, body) {
  const key = getApiKey()
  if (!key) throw new Error(NO_KEY_MESSAGE)

  const opts = {
    method,
    headers: {
      'Authorization': `Bearer ${key}`,
      'Content-Type': 'application/json',
      'User-Agent': 'scrapercity-cli/1.0'
    }
  }
  if (body && method !== 'GET') opts.body = JSON.stringify(body)

  const url = urlPath.startsWith('http') ? urlPath : `${BASE}${urlPath}`
  const res = await fetch(url, opts)
  const text = await res.text()

  let data
  try { data = JSON.parse(text) } catch { data = { raw: text } }

  if (!res.ok) {
    let msg = data.error || data.message || `HTTP ${res.status}`
    // a key the API does not accept: the answer carries get_started; say where to go next
    if (res.status === 401) msg += ' Call start_here (no key needed) for how to get a working key.'
    const err = new Error(msg)
    err.status = res.status
    err.data = data
    throw err
  }
  return data
}

const get  = (p)    => req('GET', p)
const post = (p, b) => req('POST', p, b)

// ── Start here (no key needed) ────────────────────────────────
// /api/v1/start: with no key a guided tour (what ScraperCity is, signing up, the plans and the trial, real searches with
// live counts for the query); with a key, the plan for this account and the exact next call. The one call that works
// before there is a key, so it never throws for a missing one, and a busy answer (429) comes back as data.
export async function startHere(query) {
  const key = getApiKey()
  const headers = { 'Content-Type': 'application/json', 'User-Agent': 'scrapercity-cli/1.0' }
  if (key) headers.Authorization = `Bearer ${key}`
  const res = await fetch(`${BASE}/api/v1/start`, { method: 'POST', headers, body: JSON.stringify(query ? { query } : {}) })
  const text = await res.text()
  let data
  try { data = JSON.parse(text) } catch { data = { raw: text } }
  if (!res.ok && res.status !== 429) {
    const err = new Error(data.error || `HTTP ${res.status}`)
    err.status = res.status
    err.data = data
    throw err
  }
  return data
}

// ── Wallet & Runs ─────────────────────────────────────────────
export const wallet = ()                      => get('/api/v1/wallet')
export const runs   = (hours = 24, limit = 50) => get(`/api/v1/runs?hours=${hours}&limit=${limit}`)

// ── Status / Download / Cancel / Logs ─────────────────────────
export const status   = (runId) => get(`/api/v1/scrape/status/${runId}`)
export const cancel   = (runId) => post(`/api/v1/scrape/cancel/${runId}`)
export const logs     = (runId) => get(`/api/v1/scrape/logs/${runId}`)

export async function download(runId, outputPath) {
  const key = getApiKey()
  if (!key) throw new Error(NO_KEY_MESSAGE)
  const res = await fetch(`${BASE}/api/downloads/${runId}`, {
    headers: { 'Authorization': `Bearer ${key}` }
  })
  if (!res.ok) throw new Error(`Download failed: HTTP ${res.status}`)
  const buf = Buffer.from(await res.arrayBuffer())
  const out = outputPath || `${runId}.csv`
  fs.writeFileSync(out, buf)
  return { path: out, bytes: buf.length }
}

// ── Apollo ────────────────────────────────────────────────────
export const apollo = (url, count = 1000, fileName = '') =>
  post(ENDPOINTS['apollo'], { url, count, fileName })

export const apolloStatus = () => get('/api/v1/apollo-status')

// ── Maps ──────────────────────────────────────────────────────
export const maps = (query, location, limit = 500) =>
  post(ENDPOINTS['maps'], {
    searchStringsArray: Array.isArray(query) ? query : [query],
    locationQuery: location,
    maxCrawledPlacesPerSearch: limit
  })

// ── Email Validator ───────────────────────────────────────────
export const emailValidate = (emails) =>
  post(ENDPOINTS['email-validator'], { emails })

// ── Email Finder ──────────────────────────────────────────────
export const emailFind = (contacts, opts = {}) =>
  post(ENDPOINTS['email-finder'], {
    contacts,
    autoValidateEmails: opts.validate || false,
    autoFindMobiles: opts.mobiles || false
  })

// ── Mobile Finder ─────────────────────────────────────────────
export const mobileFinder = (inputs) =>
  post(ENDPOINTS['mobile-finder'], { inputs })

// ── People Finder / Skip Trace ────────────────────────────────
export const peopleFinder = (params) =>
  post(ENDPOINTS['skip-trace'], params)

// ── Store Leads (Ecommerce) ───────────────────────────────────
export const storeLeads = (params) =>
  post(ENDPOINTS['store-leads'], params)

// ── BuiltWith ─────────────────────────────────────────────────
export const builtwith = (technology, fileName) =>
  post(ENDPOINTS['builtwith'], { technology, fileName })

// ── Criminal Records ──────────────────────────────────────────
export const criminal = (name, state, dob) =>
  post(ENDPOINTS['criminal-records'], { name, state, dob })

// ── Airbnb Email ──────────────────────────────────────────────
export const airbnb = (params) =>
  post(ENDPOINTS['airbnb-email'], params)

// ── Website Finder ────────────────────────────────────────────
export const websiteFinder = (domains, jobTitle) =>
  post(ENDPOINTS['website-finder'], { domains, jobTitle })

// ── Yelp ──────────────────────────────────────────────────────
export const yelp = (params) =>
  post(ENDPOINTS['yelp-scraper'], params)

// ── Angi (Angie's List) ──────────────────────────────────────
export const angi = (keyword, zipCodes, maxItems = 100) =>
  post(ENDPOINTS['angi-angies-list-scraper'], { keyword, zipCodes, maxItems })

// ── Zillow Agents ─────────────────────────────────────────────
export const zillowAgents = (location, opts = {}) =>
  post(ENDPOINTS['zillow-agents'], { location, ...opts })

// ── BizBuySell ────────────────────────────────────────────────
export const bizbuysell = (startUrls, maxItems = 100) =>
  post(ENDPOINTS['bizbuysell-scraper'], { startUrls, maxItems })

// ── Crexi ─────────────────────────────────────────────────────
export const crexi = (startUrls) =>
  post(ENDPOINTS['crexi-scraper'], { startUrls })

// ── Deal Finder (distressed properties) ──────────────────────
export const distressList = (params) =>
  post(ENDPOINTS['distress-list'], params)

// ── Generic Scraper (fallback for any slug) ───────────────────
export const scrape = (slug, body) =>
  post(`/api/v1/scrape/${slug}`, body)

// ── Generic: POST args straight to a full endpoint (used by the MCP) ──
export const postEndpoint = (endpoint, body) => post(endpoint, body)

// ── Databases ($649 plan) ─────────────────────────────────────
// Each answer's pagination: has_more says whether more records follow this page; when total_is_estimate is true,
// total and totalPages are estimates, so page on has_more (or next_after), never on totalPages.
// A long request (a big Apollo URL, a long title or keyword list) goes as a POST with a JSON body:
// a query string past ~16KB is refused by the server before the search runs.
const LONG_QUERY = 6000
export const dbLeads = (params) => {
  const qs = new URLSearchParams()
  const body = {}
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue
    if (Array.isArray(v)) v.forEach(x => qs.append(k, x))
    else qs.append(k, String(v))
    body[k] = v
  }
  const qstr = qs.toString()
  if (qstr.length > LONG_QUERY) return post(ENDPOINTS['database-leads'], body)
  return get(`${ENDPOINTS['database-leads']}?${qstr}`)
}

// Same as dbLeads: a long request (a big Google Maps URL, long category lists) goes as a POST with a JSON body.
export const dbLocalBusinesses = (params) => {
  const qs = new URLSearchParams()
  const body = {}
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue
    if (Array.isArray(v)) v.forEach(x => qs.append(k, x))
    else qs.append(k, String(v))
    body[k] = v
  }
  const qstr = qs.toString()
  if (qstr.length > LONG_QUERY) return post(ENDPOINTS['database-local-businesses'], body)
  return get(`${ENDPOINTS['database-local-businesses']}?${qstr}`)
}

// The Doctors Database (Dec 2026): the US doctors and healthcare providers database, on its own endpoint. Same as
// dbLocalBusinesses: a long request goes as a POST with a JSON body.
export const dbDoctors = (params) => {
  const qs = new URLSearchParams()
  const body = {}
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue
    if (Array.isArray(v)) v.forEach(x => qs.append(k, x))
    else qs.append(k, String(v))
    body[k] = v
  }
  const path = ENDPOINTS['database-doctors'] || '/api/v1/database/doctors'
  const qstr = qs.toString()
  if (qstr.length > LONG_QUERY) return post(path, body)
  return get(`${path}?${qstr}`)
}

export const dbEcommerce = (params) => {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue
    if (Array.isArray(v)) v.forEach(x => qs.append(k, x))
    else qs.append(k, String(v))
  }
  return get(`${ENDPOINTS['database-ecommerce']}?${qs}`)
}

// Plain English -> ready-to-run database searches ($149/mo plan and up). database: 'leads' | 'local' | 'ecommerce', or leave it out.
export const planSearch = (query, database) =>
  post('/api/v1/database/plan', database ? { query, database } : { query })

// Lookalike groups from your customers (every plan, trials included; $0.01 per site read): start a job with websites or work emails, then read it by id.
export const lookalikeStart = (domains) => post('/api/v1/autoleads/lookalike', { domains })
export const lookalikeJob = (id) => get(`/api/v1/autoleads/lookalike?id=${encodeURIComponent(id)}`)

// A finished lookalike job as a CSV file, one row per site (what was read, contacts, group).
export async function lookalikeCsv(id, outputPath) {
  const key = getApiKey()
  if (!key) throw new Error(NO_KEY_MESSAGE)
  const res = await fetch(`${BASE}/api/v1/autoleads/lookalike?id=${encodeURIComponent(id)}&format=csv`, {
    headers: { 'Authorization': `Bearer ${key}`, 'User-Agent': 'scrapercity-cli/1.0' }
  })
  if (!res.ok) {
    let msg = `HTTP ${res.status}`
    try { msg = (await res.json()).error || msg } catch {}
    throw new Error(msg)
  }
  const buf = Buffer.from(await res.arrayBuffer())
  const out = outputPath || `lookalike-${id}.csv`
  fs.writeFileSync(out, buf)
  return { path: out, bytes: buf.length }
}

// ── Poll until done ───────────────────────────────────────────
export async function pollUntilDone(runId, { interval = 15000, timeout = 3600000, onStatus } = {}) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    const s = await status(runId)
    if (onStatus) onStatus(s)
    if (s.status === 'SUCCEEDED') return s
    if (s.status === 'FAILED' || s.status === 'CANCELLED') {
      throw new Error(`Run ${runId} ended with status: ${s.status} — ${s.statusMessage || ''}`)
    }
    await new Promise(r => setTimeout(r, interval))
  }
  throw new Error(`Timed out after ${timeout / 1000}s waiting for run ${runId}`)
}
