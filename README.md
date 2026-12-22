# ScraperCity - B2B Lead Generation for AI Agents

Pull leads, validate emails, find mobile numbers, and scrape business data - all from your AI agent, CLI, or code. One package: the MCP server, the CLI and the JavaScript SDK. The Python SDK is `pip install scrapercity`.

ScraperCity gives AI agents access to 15+ B2B data tools: Apollo scraping, Google Maps extraction, email finding/validation, mobile number lookup, skip tracing, ecommerce store data, criminal records, and more.

## Start Here (no API key needed)

```bash
npx scrapercity start "dentists in Austin"
```

Or have your agent call the `start_here` MCP tool, or `GET https://app.scrapercity.com/api/v1/start?query=...`. With no key you get a guided tour: what ScraperCity is, how to sign up, the plans and the trial with their live terms, and real searches with live counts. With a key it plans for your account and returns the exact next call.

**The trial, plainly:** The trial is real usage, not a demo or a free tier: $5 of credit for 7 days that works on every tool and database at the normal prices, so you can pull real records on day one and judge the data. A card is required at signup. When the 7 days end, the plan picked at signup starts; cancel before then from billing and nothing more is charged. If the credit runs out sooner, database pulls wait (nothing is charged for them); a scraper run that goes past the credit starts the plan early. Planning searches and checking counts are free. start_here returns the live terms.

## Quick Start

### Option 1: CLI

```bash
npx scrapercity login            # enter your API key
npx scrapercity wallet           # check balance
npx scrapercity maps -q "plumbers" -l "Denver, CO"
npx scrapercity poll <runId>     # wait for results
npx scrapercity download <runId> # save CSV
```

### Option 2: MCP Server (Claude Code, Cursor, Windsurf, etc.)

Add to your MCP config (e.g. `~/.claude/claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "scrapercity": {
      "command": "npx",
      "args": ["-y", "--package", "scrapercity", "scrapercity-mcp"],
      "env": {
        "SCRAPERCITY_API_KEY": "your_api_key_here"
      }
    }
  }
}
```

Then tell your AI: *"Find 1000 plumbers in Denver with emails using ScraperCity"*

### Option 3: Skill File (Claude Code)

Copy the skill file into your project:

```bash
npx scrapercity-mcp --print-skill > SCRAPERCITY_SKILL.md
```

Or download from: `https://scrapercity.com/agents/SKILL.md`

Then in Claude Code: *"Read SCRAPERCITY_SKILL.md and find me 2000 marketing directors at SaaS companies in California, validate their emails, and save to leads.csv"*

### Option 4: Direct API

```bash
# Start a Maps scrape
curl -X POST https://app.scrapercity.com/api/v1/scrape/maps \
  -H "Authorization: Bearer $SCRAPERCITY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"searchStringsArray":["plumbers"],"locationQuery":"Denver, CO","maxCrawledPlacesPerSearch":500}'

# Check status
curl https://app.scrapercity.com/api/v1/scrape/status/RUN_ID \
  -H "Authorization: Bearer $SCRAPERCITY_API_KEY"

# Download CSV when SUCCEEDED
curl -O https://app.scrapercity.com/api/downloads/RUN_ID \
  -H "Authorization: Bearer $SCRAPERCITY_API_KEY"
```

### Option 5: JavaScript SDK

```bash
npm install scrapercity
```

```js
import { configure, wallet, dbLeads, callTool, TOOLS, openaiTools, anthropicTools } from 'scrapercity'

configure({ apiKey: process.env.SCRAPERCITY_API_KEY })
await wallet()
await dbLeads({ title: 'CEO', country: ['United States'], hasEmail: 'true', limit: 25 })

// Every tool the MCP server offers, by name, with the same arguments
await callTool('plan_search', { query: 'dentists in Austin, Texas' })

// Hand the whole tool list to OpenAI or Anthropic tool calling
const tools = openaiTools()        // or anthropicTools()
```

### Option 6: Python SDK

```bash
pip install scrapercity                 # add [langchain] or [openai] for agent tools
```

```python
from scrapercity import ScraperCity, langchain_tools
sc = ScraperCity()                      # reads SCRAPERCITY_API_KEY
sc.call_tool("query_lead_database", {"title": "CEO", "limit": 10})
tools = langchain_tools()               # LangChain / LangGraph
```

Both SDKs carry the same tool list as the MCP server, regenerated from the live API docs on every release. Guide: [scrapercity.com/sdk](https://scrapercity.com/sdk). Python package: [pypi.org/project/scrapercity](https://pypi.org/project/scrapercity/).

## Pricing (auto-generated from the live catalog — do not edit)

<!-- GENERATED:pricing:start -->
| Tool | Endpoint | Price |
|------|----------|-------|
| `scrape_apollo` | /api/v1/scrape/apollo | $0.0039 per lead |
| `scrape_website_finder` | /api/v1/scrape/website-finder | $0.0499 per contact found |
| `find_people` | /api/v1/scrape/skip-trace | $0.0199 per row returned, up to max_results (rows with no match count; a search that finds nobody is billed as 1 row) |
| `scrape_distress_list` | /api/v1/scrape/distress-list | $0.05 per property |
| `validate_emails` | /api/v1/scrape/email-validator | $0.0017 per email |
| `scrape_maps` | /api/v1/scrape/maps | $0.0099 per business |
| `scrape_airbnb` | /api/v1/scrape/airbnb-email | $0.019 per result ($19.00 per 1,000) |
| `scrape_bizbuysell` | /api/v1/scrape/bizbuysell-scraper | $0.0099 per listing |
| `scrape_crexi` | /api/v1/scrape/crexi-scraper | $0.029 per property |
| `scrape_angi` | /api/v1/scrape/angi-angies-list-scraper | $0.0099 per listing |
| `scrape_yelp` | /api/v1/scrape/yelp-scraper | $0.0099 per result |
| `scrape_zillow_agents` | /api/v1/scrape/zillow-agents | $0.029 per agent |
| `scrape_property_lookup` | /api/v1/scrape/property-lookup | $0.15 per property (+$0.10 for owner contact) |
| `search_criminal_records` | /api/v1/scrape/criminal-records | $1.00 per search (only charged if records found) |
| `scrape_store_leads` | /api/v1/scrape/store-leads | $0.0039 per lead |
| `scrape_builtwith` | /api/v1/scrape/techstack | $4.99 per technology |
| `scrape_signals` | /api/v1/scrape/signals | $0.0094 per company running ads, $0.0009 per website per platform checked, $0.0043 per company hiring; minimum charge per search |
| `scrape_ucc_filings` | /api/v1/scrape/ucc-filings | $0.0028 per filing |
| `scrape_facebook_pages` | /api/v1/scrape/facebook-pages | $0.0012 per page from page links, $0.0028 per page from a search |
| `scrape_cold_email_sender` | /api/v1/scrape/cold-email-sender | $0.25 per person emailed (the first email plus one follow-up); a preview is free |
| `scrape_bulk_llm_prompts` | /api/v1/scrape/bulk-llm-prompts | $0.00005 per 1,000 tokens (prompts plus answers, the run's total), minimum charge $0.12 a run |
| `scrape_ai_for_every_row` | /api/v1/scrape/ai-for-every-row | $0.0019 per row answered, minimum charge $0.12 a run |
| `scrape_ai_image_upscaler` | /api/v1/scrape/ai-image-upscaler | $0.019 per image upscaled, minimum charge $0.058 a run |
| `scrape_ai_image_generator` | /api/v1/scrape/ai-image-generator | $0.0038 per image up to about 1.1 megapixels (a bigger image counts as 2), minimum charge $0.052 a run |
| `scrape_ai_web_scraper` | /api/v1/scrape/ai-web-scraper | $0.019 per page extracted |
| `scrape_search_results` | /api/v1/scrape/search-results | $0.00017 per search answered; $0.00126 per result page read when readPages is on |
| `scrape_website_to_markdown` | /api/v1/scrape/website-to-markdown | $0.00099 per page with text |
| `scrape_reverse_email_lookup` | /api/v1/scrape/reverse-email-lookup | $0.02 per person found, included on the $149 and $649 plans (up to 100,000 a day) |
| `scrape_personal_to_work_email` | /api/v1/scrape/personal-to-work-email | $0.02 per work email found, included on the $149 and $649 plans (up to 100,000 a day) |
| `scrape_personal_email_finder` | /api/v1/scrape/personal-email-finder | $0.0475 per personal email found |
| `scrape_profile_data_lookup` | /api/v1/scrape/profile-data-lookup | $0.02 per profile found, included on the $149 and $649 plans (up to 100,000 a day) |
| `scrape_profile_url_to_email` | /api/v1/scrape/profile-url-to-email | $0.00095 per email found |
| `scrape_people_search_by_name` | /api/v1/scrape/people-search-by-name | $0.000579 per person found |
| `scrape_company_data_by_domain` | /api/v1/scrape/company-data-by-domain | $0.00285 per company found |
| `scrape_company_search` | /api/v1/scrape/company-search | $0.001425 per company |
| `scrape_company_name_to_domain` | /api/v1/scrape/company-name-to-domain | $0.00076 per website found |
| `scrape_website_tech_stack_lookup` | /api/v1/scrape/website-tech-stack-lookup | $0.000228 per website found |
| `scrape_people_search` | /api/v1/scrape/people-search | $0.0049 per person, included on the $149 and $649 plans (up to 100,000 a day) |
| `scrape_company_employees_finder` | /api/v1/scrape/company-employees-finder | $0.0049 per employee found, included on the $149 and $649 plans (up to 100,000 a day) |
| `scrape_decision_maker_finder` | /api/v1/scrape/decision-maker-finder | $0.0049 per person found, included on the $149 and $649 plans (up to 100,000 a day) |
| `scrape_job_change_checker` | /api/v1/scrape/job-change-checker | $0.02 per replacement found, free on the $649 plan |
| `scrape_website_contacts` | /api/v1/scrape/website-contacts | $0.004 per website with an email or phone found |
| `find_job_posts` | /api/v1/scrape/job-scraper | $0.0009 per job post, decision maker included; minimum charge per search |
| `scrape_instagram_leads` | /api/v1/scrape/instagram-leads | $0.0024 per profile found by keyword or hashtag, $0.0015 per profile from your own list (until December 19, 2026: $0.0023 and $0.0006) |
| `scrape_instagram_posts` | /api/v1/scrape/instagram-posts | $0.0015 per post |
| `scrape_instagram_comments` | /api/v1/scrape/instagram-comments | $0.0009 per comment |
| `scrape_instagram_followers` | /api/v1/scrape/instagram-followers | $0.0020 per account |
| `scrape_facebook_posts` | /api/v1/scrape/facebook-posts | $0.0032 per post |
| `scrape_facebook_comments` | /api/v1/scrape/facebook-comments | $0.0007 per comment |
| `scrape_facebook_reviews` | /api/v1/scrape/facebook-reviews | $0.0051 per review |
| `scrape_facebook_ads` | /api/v1/scrape/facebook-ads | $0.0006 per ad |
| `scrape_facebook_groups` | /api/v1/scrape/facebook-groups | $0.0051 per post |
| `scrape_facebook_marketplace` | /api/v1/scrape/facebook-marketplace | $0.0015 per listing |
| `scrape_facebook_events` | /api/v1/scrape/facebook-events | $0.0259 per event |
| `scrape_threads_posts` | /api/v1/scrape/threads-posts | $0.0047 per post by keyword, $0.0058 per post from profiles |
| `scrape_google_ads` | /api/v1/scrape/google-ads | $0.00142 per ad |
| `find_linkedin_post_engagers` | /api/v1/linkedin-post-engagers | $0.004 per person |
| `find_emails` | /api/v1/scrape/email-finder | $0.05 per email found (FREE if not found) |
| `find_mobiles` | /api/v1/scrape/mobile-finder | $0.25 per number found (FREE if not found) |
<!-- GENERATED:pricing:end -->

## Available Tools

| Tool | What it does | Cost |
|------|-------------|------|
| **Apollo** | B2B contacts by job title, industry, location | $0.0039/lead |
| **Google Maps** | Local businesses with phones, emails, reviews | $0.01/place |
| **Email Validator** | Verify deliverability, catch-all, MX records | $0.0036/email |
| **Email Finder** | Find business email from name + company | $0.05/contact |
| **Mobile Finder** | Phone numbers from LinkedIn or email | $0.25/input |
| **People Finder** | Skip trace by name, email, phone, address | $0.02/result |
| **Store Leads** | Shopify/WooCommerce stores with contacts | $0.0039/lead |
| **BuiltWith** | All sites using a technology | $4.99/search |
| **Criminal Records** | Background check by name | $1.00 if found |
| **Lead Database** | B2B contacts, instant query | Included on $149/mo and up; per new lead from credits below it |
| **Local Business Database** | Local businesses with phones, emails and ratings, instant query | Included on $149/mo and up; per new business from credits below it |
| **Doctors Database** | US doctors, dentists and clinics from the NPI registry, instant query | Included on $149/mo and up; per new provider from credits below it |

## Before You Send

Leads from any database: check them before outreach. Every record carries `email_check_status` (our own email checker: valid, valid_catch_all, invalid, unknown, not_checked): send ONLY to `valid` emails checked in the last 30 days (`email_checked_on`), and put every other email through `validate_emails` first. For people (Lead Database), pass `replaceLeftContacts: true` to `query_lead_database` (`query_local_business_database` and `query_ecommerce_database` take it too, for each business's or store's contact person); the response adds `replacement.run_id`, a run that checks every email and swaps each person who has left for the person in that role now. Wait for it with `check_run_status`, then send the CSV from `download_results` ($0.02 per contact replaced, free on the $649 plan). At minimum, run the emails through `validate_emails` and send only to the valid ones.

## How It Works

1. **Start a scrape** → get a `runId`
2. **Poll status** (or use webhooks) → wait for `SUCCEEDED`
3. **Download CSV** → leads with full contact info

Apollo scrapes usually take 15-30 minutes. All other scrapers: 1-30 minutes. Store leads are instant.

## Authentication

Get your API key at [app.scrapercity.com/dashboard/api-docs](https://app.scrapercity.com/dashboard/api-docs)

```bash
# Environment variable (recommended)
export SCRAPERCITY_API_KEY="your_key"

# Or save to config file
npx scrapercity login
```

## Webhooks

For Apollo and long-running scrapes, configure a webhook at [app.scrapercity.com/dashboard/webhooks](https://app.scrapercity.com/dashboard/webhooks) to get notified when results are ready.

## Plans

| Plan | Price | Credits |
|------|-------|---------|
| Trial | 7 days, card required, then the plan picked at signup | $5 of usage credit |
| Starter | $49/mo | $49 (databases per record from credits) |
| Growth | $149/mo | $149 + 10% bonus, databases included |
| Scale | $649/mo | $649 + 30% bonus, databases included, higher limits |

Buy additional credits anytime. [scrapercity.com/pricing](https://scrapercity.com/pricing)

## Links

- [Agent Docs](https://scrapercity.com/agents) - setup guide
- [API Reference](https://scrapercity.com/api-docs) - full documentation
- [SDK guide](https://scrapercity.com/sdk) - JavaScript and Python SDKs
- [Python SDK on PyPI](https://pypi.org/project/scrapercity/) - `pip install scrapercity`
- [Skill File](https://scrapercity.com/agents/SKILL.md) - for Claude Code
- [MCP Server Listing](https://scrapercity.com/agents) - configuration

## License

MIT
