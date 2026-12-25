#!/usr/bin/env node
// bin/cli.mjs - ScraperCity CLI
import * as sc from '../lib/client.mjs'
import fs from 'fs'
import readline from 'readline'

const [,, cmd, ...args] = process.argv
// Read "--name value" and remove both from args. (It used to splice first and then read
// args[i], which by then was the NEXT flag, so every value flag got the wrong value.)
const flag = (name) => { const i = args.indexOf(name); if (i === -1) return undefined; const v = args[i + 1]; args.splice(i, 2); return v ?? true }
const flagBool = (name) => { const i = args.indexOf(name); if (i !== -1) { args.splice(i, 1); return true } return false }
const json = (d) => JSON.stringify(d, null, 2)

function die(msg) { console.error(`✗ ${msg}`); process.exit(1) }

// The totals line of a database search. A search too big to count in time comes back with total_is_estimate: its
// total and totalPages are guesses, so they print as "about N", with has_more saying whether rows really follow.
function totalsLine(p, noun) {
  const page = p?.page || 1
  if (!p?.total_is_estimate) return `${p?.total ?? '?'} total ${noun}, page ${page} of ${p?.totalPages ?? '?'}`
  const more = p.has_more === true ? `; more ${noun} follow this page` : p.has_more === false ? `; no more ${noun} after this page` : ''
  return `about ${p.total ?? '?'} total ${noun} (estimate), page ${page}${more}`
}

async function main() {
  try {
    switch (cmd) {

      // ── Auth ──────────────────────────────────────────────
      // ── MCP server ────────────────────────────────────────
      // "npx scrapercity mcp" starts the MCP server (stdio), the same as the scrapercity-mcp bin.
      // MCP registries start a package as "npx scrapercity <args>", so this is how they launch it.
      case 'mcp': {
        await import('../bin/mcp.mjs')
        return
      }

      case 'login': {
        const key = args[0] || await ask('API key: ')
        sc.saveApiKey(key.trim())
        console.log('✓ Saved to ~/.scrapercityrc')
        break
      }

      // ── Wallet ────────────────────────────────────────────
      case 'wallet': {
        const w = await sc.wallet()
        console.log(`Plan:    ${w.plan.name} ($${w.plan.limit_dollars}/cycle)`)
        console.log(`Balance: $${w.wallet.total_balance_dollars}  (subscription: $${w.wallet.balance_dollars} + purchased: $${w.wallet.purchased_credits_dollars})`)
        console.log(`Used:    $${w.plan.used_dollars} (${w.plan.usage_percent}%)`)
        if (w.billing.next_billing_date) console.log(`Renews:  ${w.billing.next_billing_date}`)
        break
      }

      // ── Runs ──────────────────────────────────────────────
      case 'runs': {
        const hours = flag('--hours') || 24
        const limit = flag('--limit') || 20
        const data = await sc.runs(hours, limit)
        if (!data.runs?.length) { console.log('No runs found.'); break }
        for (const r of data.runs) {
          const cost = r.handled && r.price_per_lead_micro ? `$${((r.handled * r.price_per_lead_micro) / 1e6).toFixed(2)}` : ''
          console.log(`${r.status.padEnd(10)} ${r.run_id.substring(0, 12).padEnd(14)} ${String(r.handled || 0).padEnd(6)} leads  ${cost.padEnd(8)}  ${r.file_name || r.url || ''}`)
        }
        break
      }

      // ── Status ────────────────────────────────────────────
      case 'status': {
        if (!args[0]) die('Usage: scrapercity status <runId>')
        const s = await sc.status(args[0])
        console.log(`Status:    ${s.status}`)
        console.log(`Message:   ${s.statusMessage}`)
        console.log(`Handled:   ${s.handled} / ${s.requested}`)
        if (s.outputUrl) console.log(`Download:  scrapercity download ${args[0]}`)
        break
      }

      // ── Download ──────────────────────────────────────────
      case 'download': {
        if (!args[0]) die('Usage: scrapercity download <runId> [--output file.csv]')
        const out = flag('--output') || flag('-o')
        const result = await sc.download(args[0], out)
        console.log(`✓ ${result.path} (${(result.bytes / 1024).toFixed(1)} KB)`)
        break
      }

      // ── Cancel ────────────────────────────────────────────
      case 'cancel': {
        if (!args[0]) die('Usage: scrapercity cancel <runId>')
        const r = await sc.cancel(args[0])
        console.log(`✓ ${r.message}`)
        break
      }

      // ── Logs ──────────────────────────────────────────────
      case 'logs': {
        if (!args[0]) die('Usage: scrapercity logs <runId>')
        const r = await sc.logs(args[0])
        console.log(r.log || r.logs || json(r))
        break
      }

      // ── Apollo (URL-based) ────────────────────────────────
      case 'apollo': {
        const url = args[0]
        if (!url) die('Usage: scrapercity apollo <apollo-url> [--count 1000] [--name "My Export"]')
        const count = flag('--count') || 1000
        const name = flag('--name') || ''
        const r = await sc.apollo(url, +count, name)
        console.log(`✓ Apollo scrape started`)
        console.log(`  Run ID: ${r.runId}`)
        console.log(`  ${r.message || ''}`)
        console.log(`  Note: Apollo usually takes 15-30 minutes. Set up a webhook at app.scrapercity.com/dashboard/webhooks to get notified.`)
        console.log(`  Check: scrapercity status ${r.runId}`)
        break
      }

      // ── Maps ──────────────────────────────────────────────
      case 'maps': {
        const query = flag('--query') || flag('-q')
        const location = flag('--location') || flag('-l')
        const limit = flag('--limit') || 500
        if (!query || !location) die('Usage: scrapercity maps --query "plumbers" --location "Denver, CO" [--limit 500]')
        const r = await sc.maps(query, location, +limit)
        console.log(`✓ Maps scrape started`)
        console.log(`  Run ID: ${r.runId}`)
        console.log(`  Poll: scrapercity status ${r.runId}`)
        break
      }

      // ── Email Validate ────────────────────────────────────
      case 'email-validate': {
        let emails = args.filter(a => a.includes('@'))
        const file = flag('--file')
        if (file) {
          const content = fs.readFileSync(file, 'utf-8')
          emails = [...emails, ...content.split('\n').map(l => l.trim()).filter(l => l.includes('@'))]
        }
        if (!emails.length) die('Usage: scrapercity email-validate user@example.com ...  OR  --file emails.txt')
        const r = await sc.emailValidate(emails)
        console.log(`✓ Validating ${r.emailCount || emails.length} emails`)
        console.log(`  Run ID: ${r.runId}`)
        console.log(`  Est. cost: $${r.estimatedCost?.toFixed(2) || 'N/A'}`)
        console.log(`  Poll: scrapercity status ${r.runId}`)
        break
      }

      // ── Email Find ────────────────────────────────────────
      case 'email-find': {
        const first = flag('--first')
        const last = flag('--last')
        const fullName = flag('--full-name')
        const domain = flag('--domain')
        const company = flag('--company')
        const file = flag('--file')
        const validate = flagBool('--validate')
        const mobiles = flagBool('--mobiles')

        let contacts = []
        if (file) {
          // Expect CSV: first_name,last_name,domain
          const lines = fs.readFileSync(file, 'utf-8').split('\n').filter(Boolean)
          const header = lines[0].toLowerCase()
          if (header.includes('first')) {
            for (const line of lines.slice(1)) {
              const [fn, ln, d, cn] = line.split(',').map(s => s.trim())
              contacts.push({ first_name: fn, last_name: ln, domain: d, company_name: cn || '' })
            }
          }
        } else if (first || fullName) {
          contacts.push({ first_name: first || '', last_name: last || '', full_name: fullName || '', domain: domain || '', company_name: company || '' })
        }

        if (!contacts.length) die('Usage: scrapercity email-find --first John --last Doe --domain acme.com  OR  --file contacts.csv')
        const r = await sc.emailFind(contacts, { validate, mobiles })
        console.log(`✓ Finding emails for ${r.contactCount || contacts.length} contacts`)
        console.log(`  Run ID: ${r.runId}`)
        console.log(`  Poll: scrapercity status ${r.runId}`)
        break
      }

      // ── Mobile Finder ─────────────────────────────────────
      case 'mobile-find': {
        let inputs = args.filter(a => !a.startsWith('-'))
        const file = flag('--file')
        if (file) {
          inputs = [...inputs, ...fs.readFileSync(file, 'utf-8').split('\n').map(l => l.trim()).filter(Boolean)]
        }
        if (!inputs.length) die('Usage: scrapercity mobile-find linkedin.com/in/johndoe user@company.com  OR  --file inputs.txt')
        const r = await sc.mobileFinder(inputs)
        console.log(`✓ Finding mobiles for ${r.inputCount || inputs.length} inputs`)
        console.log(`  Run ID: ${r.runId}`)
        console.log(`  Poll: scrapercity status ${r.runId}`)
        break
      }

      // ── People Finder / Skip Trace ────────────────────────
      case 'people-find': {
        const name = flag('--name')
        const email = flag('--email')
        const phone = flag('--phone')
        const address = flag('--address')
        const maxResults = flag('--max-results') || 1
        const params = { max_results: +maxResults }
        if (name) params.name = name.includes(',') ? name.split(',').map(s => s.trim()) : [name]
        if (email) params.email = email.includes(',') ? email.split(',').map(s => s.trim()) : [email]
        if (phone) params.phone_number = phone.includes(',') ? phone.split(',').map(s => s.trim()) : [phone]
        if (address) params.street_citystatezip = address.includes('|') ? address.split('|').map(s => s.trim()) : [address]
        if (!name && !email && !phone && !address) die('Usage: scrapercity people-find --name "John Doe" [--email a@b.com] [--address "123 Main St, City, ST 12345"]')
        const r = await sc.peopleFinder(params)
        console.log(`✓ People finder started`)
        console.log(`  Run ID: ${r.runId}`)
        console.log(`  Est. cost: $${r.estimatedCost?.toFixed(2) || 'N/A'}`)
        console.log(`  Poll: scrapercity status ${r.runId}`)
        break
      }

      // ── Store Leads ───────────────────────────────────────
      case 'store-leads': {
        const params = {}
        for (const f of ['--platform', '--country', '--category', '--city', '--technologies', '--apps', '--total-leads', '--name']) {
          const v = flag(f)
          if (v === undefined) continue
          const key = { '--platform': 'platform', '--country': 'countryCode', '--category': 'category',
                        '--city': 'city', '--technologies': 'technologies', '--apps': 'apps',
                        '--total-leads': 'totalLeads', '--name': 'fileName' }[f]
          params[key] = f === '--total-leads' ? +v : v
        }
        for (const f of ['--emails', '--phones', '--instagram', '--facebook', '--tiktok', '--youtube', '--linkedin']) {
          if (flagBool(f)) params[f.slice(2)] = true
        }
        if (!params.totalLeads) params.totalLeads = 1000
        const r = await sc.storeLeads(params)
        console.log(`✓ Store leads started - ${r.totalLeads || 'N/A'} leads`)
        console.log(`  Run ID: ${r.runId}`)
        console.log(`  Est. cost: $${r.estimatedCost?.toFixed(2) || 'N/A'}`)
        console.log(`  Poll: scrapercity status ${r.runId}`)
        break
      }

      // ── BuiltWith ─────────────────────────────────────────
      case 'builtwith': {
        const tech = args.filter(a => !a.startsWith('-')).join(' ') || flag('--tech')
        if (!tech) die('Usage: scrapercity builtwith "Shopify"')
        const name = flag('--name')
        const r = await sc.builtwith(tech, name)
        console.log(`✓ BuiltWith search started for "${r.technology}"`)
        console.log(`  Run ID: ${r.runId}`)
        console.log(`  Est. cost: $${r.estimatedCost?.toFixed(2) || 'N/A'}`)
        console.log(`  Poll: scrapercity status ${r.runId}`)
        break
      }

      // ── Criminal Records ──────────────────────────────────
      case 'criminal': {
        const name = flag('--name') || args.filter(a => !a.startsWith('-')).join(' ')
        const state = flag('--state')
        const dob = flag('--dob')
        if (!name) die('Usage: scrapercity criminal --name "John Smith" [--state CA] [--dob 02/07/1992]')
        const r = await sc.criminal(name, state, dob)
        console.log(`✓ Criminal search queued: "${r.name}"`)
        console.log(`  Run ID: ${r.runId}`)
        console.log(`  State: ${r.state || 'all'}`)
        console.log(`  ${r.note || ''}`)
        break
      }

      // ── Airbnb Email ──────────────────────────────────────
      case 'airbnb': {
        const city = flag('--city')
        const listingUrl = flag('--url')
        const maxResults = flag('--max-results') || flag('--limit') || 100
        const mode = listingUrl ? 'single' : 'city'
        const params = { mode, maxResults: +maxResults }
        if (city) params.city = city.split(',').map(s => s.trim())
        if (listingUrl) params.listingUrl = listingUrl
        const checkin = flag('--checkin'); if (checkin) params.checkin = checkin
        const checkout = flag('--checkout'); if (checkout) params.checkout = checkout
        if (!city && !listingUrl) die('Usage: scrapercity airbnb --city "Miami, FL" --limit 100  OR  --url <airbnb-listing-url>')
        const r = await sc.airbnb(params)
        console.log(`✓ Airbnb scrape started`)
        console.log(`  Run ID: ${r.runId}`)
        console.log(`  Poll: scrapercity status ${r.runId}`)
        break
      }

      // ── Website Finder ────────────────────────────────────
      case 'website-finder': {
        let domains = args.filter(a => !a.startsWith('-'))
        const file = flag('--file')
        const jobTitle = flag('--title')
        if (file) {
          domains = [...domains, ...fs.readFileSync(file, 'utf-8').split('\n').map(l => l.trim()).filter(Boolean)]
        }
        if (!domains.length) die('Usage: scrapercity website-finder acme.com example.com  OR  --file domains.txt [--title "CEO"]')
        const r = await sc.websiteFinder(domains, jobTitle)
        console.log(`✓ Website finder started for ${domains.length} domains`)
        console.log(`  Run ID: ${r.runId}`)
        console.log(`  Poll: scrapercity status ${r.runId}`)
        break
      }

      // ── Yelp ──────────────────────────────────────────────
      case 'yelp': {
        const searchTerms = flag('--query') || flag('-q')
        const locations = flag('--location') || flag('-l')
        const directUrls = flag('--urls')
        const limit = flag('--limit') || 10
        const params = { searchLimit: +limit }
        if (searchTerms) params.searchTerms = searchTerms.split(',').map(s => s.trim())
        if (locations) params.locations = locations.split(',').map(s => s.trim())
        if (directUrls) params.directUrls = directUrls.split(',').map(s => s.trim())
        if (!searchTerms && !directUrls) die('Usage: scrapercity yelp -q "plumbers" -l "Denver, CO" [--limit 10]  OR  --urls <yelp-urls>')
        const r = await sc.yelp(params)
        console.log(`✓ Yelp scrape started`)
        console.log(`  Run ID: ${r.runId}`)
        console.log(`  Poll: scrapercity status ${r.runId}`)
        break
      }

      // ── Angi (Angie's List) ───────────────────────────────
      case 'angi': {
        const keyword = flag('--query') || flag('-q')
        const zipCodes = flag('--zips')
        const maxItems = flag('--limit') || 100
        if (!keyword) die('Usage: scrapercity angi -q "plumbers" --zips "80202,80203" [--limit 100]')
        const zips = zipCodes ? zipCodes.split(',').map(s => s.trim()) : []
        const r = await sc.angi(keyword, zips, +maxItems)
        console.log(`✓ Angi scrape started`)
        console.log(`  Run ID: ${r.runId}`)
        console.log(`  Poll: scrapercity status ${r.runId}`)
        break
      }

      // ── Zillow Agents ─────────────────────────────────────
      case 'zillow-agents': {
        const location = flag('--location') || flag('-l')
        const specialty = flag('--specialty')
        const language = flag('--language')
        const limit = flag('--limit') || 10
        if (!location) die('Usage: scrapercity zillow-agents -l "Denver, CO" [--specialty "buyer" ] [--limit 10]')
        const r = await sc.zillowAgents(location, { specialty, language, searchLimit: +limit })
        console.log(`✓ Zillow agents scrape started`)
        console.log(`  Run ID: ${r.runId}`)
        console.log(`  Poll: scrapercity status ${r.runId}`)
        break
      }

      // ── BizBuySell ────────────────────────────────────────
      case 'bizbuysell': {
        const urls = args.filter(a => !a.startsWith('-'))
        const limit = flag('--limit') || 100
        if (!urls.length) die('Usage: scrapercity bizbuysell <bizbuysell-search-url> [--limit 100]')
        const r = await sc.bizbuysell(urls, +limit)
        console.log(`✓ BizBuySell scrape started`)
        console.log(`  Run ID: ${r.runId}`)
        console.log(`  Poll: scrapercity status ${r.runId}`)
        break
      }

      // ── Crexi ─────────────────────────────────────────────
      case 'crexi': {
        const urls = args.filter(a => !a.startsWith('-'))
        if (!urls.length) die('Usage: scrapercity crexi <crexi-search-url>')
        const r = await sc.crexi(urls)
        console.log(`✓ Crexi scrape started`)
        console.log(`  Run ID: ${r.runId}`)
        console.log(`  Poll: scrapercity status ${r.runId}`)
        break
      }

      // ── Deal Finder (distressed properties) ───────────────
      case 'distress-list': {
        const search = args.find(a => !a.startsWith('-'))
        if (!search) die('Usage: scrapercity distress-list "Tampa, FL" [--types preForeclosure,auction] [--max 100]')
        const body = { search }
        const types = flag('--types'); if (types) body.distressTypes = types.split(',').map(s => s.trim())
        const max = flag('--max'); if (max) body.maxItems = +max
        const r = await sc.distressList(body)
        console.log(`✓ Deal Finder scrape started`)
        console.log(`  Run ID: ${r.runId}`)
        console.log(`  Poll: scrapercity status ${r.runId}`)
        break
      }

      // ── Database: Leads ($149/mo plan and up) ─────────────
      case 'db-leads': {
        const params = {}
        const keyFor = { '--title': 'title', '--industry': 'industry', '--country': 'country',
                        '--state': 'state', '--city': 'city', '--city-exact': 'cityExact', '--company': 'companyName',
                        '--domain': 'companyDomain',
                        '--seniority': 'seniority', '--department': 'department',
                        '--page': 'page', '--limit': 'limit',
                        '--min-employees': 'minEmployees', '--max-employees': 'maxEmployees',
                        '--after': 'after', '--url': 'url', '--apollo-url': 'apolloUrl',
                        '--keywords': 'keywords', '--revenue-min': 'revenueMin', '--revenue-max': 'revenueMax',
                        '--company-country': 'companyCountry', '--company-state': 'companyState',
                        '--company-city': 'companyCity', '--not-title': 'notTitle',
                        '--not-keywords': 'notKeywords', '--not-industry': 'notIndustry',
                        '--email-status': 'emailStatus',
                        '--technologies': 'technologies', '--technologies-all': 'technologiesAll',
                        '--not-technologies': 'notTechnologies',
                        '--signals': 'signals', '--signal-days': 'signalDays' }
        // List filters take commas: --country "United States,Canada" sends both.
        const lists = new Set(['--industry', '--country', '--state', '--seniority', '--department',
                               '--company-country', '--company-state', '--not-industry',
                               '--technologies', '--technologies-all', '--not-technologies', '--signals', '--city-exact'])
        for (const f of Object.keys(keyFor)) {
          const v = flag(f)
          if (v === undefined) continue
          params[keyFor[f]] = lists.has(f) ? v.split(',').map(s => s.trim()).filter(Boolean) : v
        }
        if (flagBool('--has-email')) params.hasEmail = 'true'
        if (flagBool('--has-phone')) params.hasPhone = 'true'
        if (flagBool('--exclude-delivered')) params.excludeDelivered = 'true'
        if (flagBool('--replace-left-contacts')) params.replaceLeftContacts = 'true'
        const r = await sc.dbLeads(params)
        console.log(totalsLine(r.pagination, 'leads'))
        if (r.pagination?.next_after) console.log(`Next page: --after ${r.pagination.next_after}`)
        if (r.replacement?.run_id) console.log(`Contacts who have left are being replaced: scrapercity status ${r.replacement.run_id}, then scrapercity download ${r.replacement.run_id}`)
        const tr = r.search_translation || r.apollo_translation
        if (tr?.not_supported?.length) console.log(`Not supported from the search URL: ${tr.not_supported.join(', ')}`)
        console.log(json(r.data?.slice(0, 3) || r))
        if (r.data?.length > 3) console.log(`... and ${r.data.length - 3} more`)
        break
      }

      // ── Database: Local businesses ($149/mo plan and up) ──
      case 'db-local': {
        const params = {}
        const keyFor = { '--category': 'category', '--country': 'country', '--state': 'state', '--city': 'city',
                        '--postal-code': 'postalCode', '--query': 'query', '--min-rating': 'minRating', '--max-rating': 'maxRating',
                        '--min-reviews': 'minReviews', '--max-reviews': 'maxReviews', '--page': 'page', '--limit': 'limit',
                        '--after': 'after', '--url': 'url', '--title': 'title', '--not-category': 'notCategory',
                        '--box': 'box', '--keyword': 'keyword', '--location': 'location', '--max-locations': 'maxLocations',
                        '--contact-max-listings': 'contactMaxListings',
                        '--radius-miles': 'radiusMiles', '--exclude-industry': 'excludeIndustry', '--employees-min': 'employeesMin', '--employees-max': 'employeesMax',
                        '--dataset': 'dataset', '--provider-type': 'providerType', '--npi': 'npi' }
        // List filters take commas: --category "Dentist,Orthodontist" sends both. Locations take semicolons, since a
        // place has commas of its own: --location "Houston, TX; Austin, TX"
        // (--keyword goes as typed: the server splits a list on commas and keeps "plumbers in Austin, TX" whole)
        const lists = new Set(['--category', '--country', '--not-category', '--npi', '--exclude-industry'])
        for (const f of Object.keys(keyFor)) {
          const v = flag(f)
          if (v === undefined) continue
          params[keyFor[f]] = lists.has(f) ? String(v).split(',').map(s => s.trim()).filter(Boolean)
            : f === '--location' ? String(v).split(';').map(s => s.trim()).filter(Boolean) : v
        }
        if (flagBool('--has-email')) params.hasEmail = 'true'
        if (flagBool('--has-phone')) params.hasPhone = 'true'
        if (flagBool('--has-website')) params.hasWebsite = 'true'
        if (flagBool('--has-contact')) params.hasContact = 'true'
        if (flagBool('--contact-domain-match')) params.contactDomainMatch = 'true'
        if (flagBool('--exclude-delivered')) params.excludeDelivered = 'true'
        if (flagBool('--replace-left-contacts')) params.replaceLeftContacts = 'true'
        const r = await sc.dbLocalBusinesses(params)
        console.log(totalsLine(r.pagination, 'businesses'))
        if (r.pagination?.next_after) console.log(`Next page: --after ${r.pagination.next_after}`)
        if (r.replacement?.run_id) console.log(`Contacts who have left are being replaced: scrapercity status ${r.replacement.run_id}, then scrapercity download ${r.replacement.run_id}`)
        if (r.search_translation?.not_supported?.length) console.log(`Not supported from the search URL: ${r.search_translation.not_supported.join(', ')}`)
        if (r.searched_as) {
          const places = (r.searched_as.places || []).map(p => p.not_found ? `${p.text} (not found)` : p.read_as)
          if (places.length) console.log(`Places: ${places.slice(0, 10).join('; ')}${places.length > 10 ? ` and ${places.length - 10} more` : ''}`)
          const none = (r.searched_as.keywords || []).filter(k => k.matches_nothing).map(k => k.text)
          if (none.length) console.log(`Keywords no business name or category has: ${none.join(', ')}`)
        }
        if (r.lead_database) console.log(`Nothing here, but the Lead Database has ${r.lead_database.count} people for this search by ${r.lead_database.read_as}: ${r.lead_database.dashboard_url}`)
        console.log(json(r.data?.slice(0, 3) || r))
        if (r.data?.length > 3) console.log(`... and ${r.data.length - 3} more`)
        break
      }

      // ── Database: US doctors and healthcare providers ($149/mo plan and up) ──
      case 'db-doctors': {
        const params = {}
        const keyFor = { '--keyword': 'keyword', '--category': 'category', '--not-category': 'notCategory', '--location': 'location',
                        '--state': 'state', '--city': 'city', '--postal-code': 'postalCode', '--radius-miles': 'radiusMiles', '--provider-type': 'providerType',
                        '--npi': 'npi', '--title': 'title', '--query': 'query', '--page': 'page', '--limit': 'limit', '--after': 'after' }
        // as db-local: list filters take commas, locations semicolons
        const lists = new Set(['--category', '--not-category', '--npi'])
        for (const f of Object.keys(keyFor)) {
          const v = flag(f)
          if (v === undefined) continue
          params[keyFor[f]] = lists.has(f) ? String(v).split(',').map(s => s.trim()).filter(Boolean)
            : f === '--location' ? String(v).split(';').map(s => s.trim()).filter(Boolean) : v
        }
        if (flagBool('--has-email')) params.hasEmail = 'true'
        if (flagBool('--has-phone')) params.hasPhone = 'true'
        if (flagBool('--has-website')) params.hasWebsite = 'true'
        if (flagBool('--exclude-delivered')) params.excludeDelivered = 'true'
        const r = await sc.dbDoctors(params)
        console.log(totalsLine(r.pagination, 'providers'))
        if (r.pagination?.next_after) console.log(`Next page: --after ${r.pagination.next_after}`)
        if (r.searched_as) {
          const places = (r.searched_as.places || []).map(p => p.not_found ? `${p.text} (not found)` : p.read_as)
          if (places.length) console.log(`Places: ${places.slice(0, 10).join('; ')}${places.length > 10 ? ` and ${places.length - 10} more` : ''}`)
          const none = (r.searched_as.keywords || []).filter(k => k.matches_nothing).map(k => k.text)
          if (none.length) console.log(`Keywords no provider name or specialty has: ${none.join(', ')}`)
        }
        console.log(json(r.data?.slice(0, 3) || r))
        if (r.data?.length > 3) console.log(`... and ${r.data.length - 3} more`)
        break
      }

      // ── Plan: plain English -> database searches ($149/mo plan and up) ──
      // ── Start here (no key needed) ──
      case 'start': {
        const query = args.join(' ').trim()
        const r = await sc.startHere(query || undefined)
        console.log(json(r))
        break
      }

      case 'plan': {
        const database = flag('--database')
        const query = args.join(' ').trim()
        if (!query) die('Usage: scrapercity plan "dentists in Austin" [--database leads|local|ecommerce]')
        const r = await sc.planSearch(query, typeof database === 'string' ? database : undefined)
        if (r.targeting) console.log(r.targeting)
        for (const s of r.searches || []) {
          console.log(`\n${s.name} (${s.database}): ${Number(s.count || 0).toLocaleString()} matches`)
          console.log(`  ${s.apiEndpoint}: ${JSON.stringify(s.apiParams)}`)
          console.log(`  ${s.link}`)
        }
        if (!(r.searches || []).length) console.log('No search found for that. Try naming who or what you want.')
        break
      }

      // ── Lookalike groups from your customers (every plan, $0.01 per site read) ──
      case 'lookalike': {
        const file = flag('--file')
        let domains = [...args]
        if (typeof file === 'string') domains = [...domains, ...fs.readFileSync(file, 'utf-8').split(/[\n,;\t]+/).map(l => l.trim()).filter(Boolean)]
        if (!domains.length) die('Usage: scrapercity lookalike acme.com mike@globex.com ... [--file customers.txt]')
        const start = await sc.lookalikeStart(domains)
        let job = start.job
        console.log(`Job ${job.id}: ${job.sites} sites, up to $${Number(job.max_cost).toFixed(2)}`)
        while (job.status === 'running') {
          await new Promise(r => setTimeout(r, 10000))
          job = (await sc.lookalikeJob(job.id)).job
          process.stdout.write(`\r  ${job.stage} ${job.percent}%   `)
        }
        console.log('')
        if (job.status !== 'done') die(job.error || 'The job did not finish.')
        console.log(`${job.sites_read} of ${job.sites} sites read, $${Number(job.charged).toFixed(2)} charged, ${job.groups.length} groups`)
        for (const g of job.groups) {
          console.log(`\n${g.name} (${g.database}): ${Number(g.count).toLocaleString()} matches, ${g.sites.length} of your customers`)
          console.log(`  ${g.description}`)
          console.log(`  Best tool: ${g.tool}${g.addOn ? ' + ' + g.addOn : ''}`)
          console.log(`  filters: ${JSON.stringify(g.filters)}`)
        }
        break
      }

      case 'lookalike-csv': {
        const out = flag('-o') || flag('--output')
        if (!args[0]) die('Usage: scrapercity lookalike-csv <jobId> [-o lookalike.csv]')
        const dl = await sc.lookalikeCsv(args[0], typeof out === 'string' ? out : undefined)
        console.log(`✓ Saved ${dl.path} (${Math.round(dl.bytes / 1024)} KB)`)
        break
      }

      case 'lookalike-status': {
        if (!args[0]) die('Usage: scrapercity lookalike-status <jobId>')
        console.log(json((await sc.lookalikeJob(args[0])).job))
        break
      }

      // ── Poll (convenience) ────────────────────────────────
      case 'poll': {
        if (!args[0]) die('Usage: scrapercity poll <runId> [--interval 15]')
        const interval = +(flag('--interval') || 15) * 1000
        console.log(`Polling ${args[0]} every ${interval / 1000}s...`)
        const result = await sc.pollUntilDone(args[0], {
          interval,
          onStatus: (s) => process.stdout.write(`\r  ${s.status} - ${s.handled}/${s.requested} leads`)
        })
        console.log(`\n✓ Done: ${result.handled} leads`)
        console.log(`  Download: scrapercity download ${args[0]}`)
        break
      }

      // ── Help ──────────────────────────────────────────────
      case 'help': case '--help': case '-h': case undefined: {
        console.log(`
ScraperCity CLI - B2B lead generation from your terminal

  Start here (no API key needed):
    scrapercity start "dentists in Austin"   Guided tour: what ScraperCity is, signup, plans and trial,
                                             real searches with live counts (with a key: your account's plan)

  Auth:
    scrapercity login [key]                  Save API key to ~/.scrapercityrc
    scrapercity mcp                          Start the MCP server (stdio)
    scrapercity wallet                       Check balance and plan

  Scrapers:
    scrapercity apollo <url> [--count N]     Apollo scrape (URL-based, ~4 day delivery)
    scrapercity maps -q <query> -l <loc>     Google Maps scrape
    scrapercity email-validate <emails>      Validate email addresses
    scrapercity email-find --first X --last Y --domain Z    Find business emails
    scrapercity mobile-find <linkedin/email> Find mobile numbers
    scrapercity people-find --name "X"       Skip trace / people finder
    scrapercity store-leads [--platform X]   Ecommerce store leads
    scrapercity builtwith "Technology"       Sites using a technology
    scrapercity criminal --name "X"          Criminal records search
    scrapercity airbnb --city "Miami, FL"    Airbnb host emails
    scrapercity website-finder acme.com      Contact info from domains
    scrapercity yelp -q "query" -l "City"    Yelp business scraper
    scrapercity angi -q "query" --zips X     Angi (Angie's List) scraper
    scrapercity zillow-agents -l "City"      Zillow real estate agents
    scrapercity bizbuysell <url>             BizBuySell listings
    scrapercity crexi <url>                  Crexi commercial real estate
    scrapercity distress-list \"City, ST\"   Distressed / motivated-seller properties

  Status:
    scrapercity status <runId>               Check run status
    scrapercity poll <runId>                 Poll until complete
    scrapercity download <runId> [-o f.csv]  Download results CSV
    scrapercity cancel <runId>               Cancel a running scrape
    scrapercity logs <runId>                 View run logs
    scrapercity runs [--hours 24]            List recent runs

  Plan (every plan, trials included):
    scrapercity plan "dentists in Austin"    Plain English -> ready-to-run database searches
      --database leads|local|ecommerce       Only this database (default: the ones that fit)

  Lookalike groups (every plan, $0.01 per site read):
    scrapercity lookalike acme.com mike@globex.com ...   Group your customers into lookalike audiences
      --file customers.txt                   One website or work email per line
    scrapercity lookalike-status <jobId>     Read a lookalike job
    scrapercity lookalike-csv <jobId> [-o f.csv]  Every site of a finished job as a CSV

  Database (included on $149/mo and up; per record from credits on a trial or $49):
    scrapercity db-leads [filters]           Query lead database
      --title --industry --country --state --city --city-exact --company --domain --seniority --department
      --min-employees --max-employees --has-email --has-phone
      --email-status valid   Only people whose email our checker answered valid in the last 90 days
      --keywords --revenue-min --revenue-max --company-country --company-state --company-city
      --not-title --not-keywords --not-industry
      --technologies --technologies-all --not-technologies   Website technologies: any of / all of / none of (comma separated)
      --signals hiring,ads,retirement_plan,benefits_plan,funding   Buyer signals: companies hiring, running ads, with a 401(k)/retirement or benefit plan on file, or recently funded (any of)
      --signal-days N   How recent a signal must be (default 90 for hiring and ads, 730 for the plans, 365 for funding)
      --url "<people-search URL>"  Search with that URL's filters
      --exclude-delivered                    Only leads you don't already have
      --replace-left-contacts                Also start a run that swaps contacts who have left for the person in that role now
      --after <id>                           Cursor paging (start with 0, then use the printed next id)
    scrapercity db-local [filters]           Query local business database
      --keyword "thai restaurant,sushi"      What the businesses do or are called (any of them)
      --location "Houston, TX; Austin, TX"   Cities, states, countries or postal codes (separate with ;)
      --category --country --state --city --postal-code --query --title
      --min-rating --max-rating --min-reviews --max-reviews
      --has-email --has-phone --has-website --has-contact (only businesses with a named contact person)
      --max-locations 3                      Skip businesses with over 3 locations (businesses with the same website)
      --contact-max-listings 10              Leave out the contact person when over 10 listings share the website (chain staff)
      --contact-domain-match                 Leave out the contact person when their email is at another company
      --postal-code 77002 --radius-miles 25  A ZIP code and the businesses within 25 miles of it
      --exclude-industry "insurance,public sector"  Leave out whole industries
      --employees-min 10 --employees-max 200 Company size (businesses with no known size are left out)
      --dataset doctors                      US doctors and healthcare providers (same as db-doctors)
      --provider-type individual             With doctors: individual or organization
      --npi 1234567893,1679576722            Look up providers by NPI number
      --not-category
      --box "minLat,minLng,maxLat,maxLng"    Only businesses inside this map area
      --url "<Google Maps search URL>"  Search with that URL's keyword and place
      --exclude-delivered                    Only businesses you don't already have
      --replace-left-contacts                Also start a run that swaps contact people who have left for the person in that role now
      --after <id>                           Cursor paging (start with 0, then use the printed next id)
    scrapercity db-doctors [filters]         Query the US doctors and healthcare providers database (NPI registry)
      --keyword "pediatric dentist"          A specialty or what the provider does
      --location "Houston, TX; 78701"        US states, cities or ZIP codes (separate with ;)
      --category "Family Medicine"           Specialties as the registry names them (comma separated)
      --provider-type individual             individual or organization
      --npi 1234567893,1679576722            Look up providers by NPI number
      --state --city --postal-code --title --query --not-category
      --postal-code 77002 --radius-miles 10  Also the providers within 10 miles of that ZIP
      --has-email --has-phone --has-website
      --exclude-delivered                    Only providers you don't already have
      --after <id>                           Cursor paging (start with 0, then use the printed next id)

  Env: SCRAPERCITY_API_KEY=...  or  scrapercity login
  Docs: https://scrapercity.com/agents
`)
        break
      }

      default:
        die(`Unknown command: ${cmd}. Run: scrapercity help`)
    }
  } catch (e) {
    die(e.message)
  }
}

function ask(prompt) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stderr })
  return new Promise(resolve => rl.question(prompt, (a) => { rl.close(); resolve(a) }))
}

main()
