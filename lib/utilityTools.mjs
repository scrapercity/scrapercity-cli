// lib/utilityTools.mjs - the hand-written MCP tools (account, runs, databases, lookalikes).
// The scraper tools are generated (lib/catalog.generated.mjs). Both lists are shared by the MCP
// server, the JavaScript SDK (lib/index.mjs) and, through scripts/generate.mjs, the Python SDK.
// Every tool here needs a handler in lib/tools.mjs AND in python/scrapercity/tools.py:
// npm run generate stops if one is missing.
export const UTILITY_TOOLS = [
  {
    name: 'start_here',
    description: 'START HERE: call this first, before any other tool. Works with no API key. Pass query: who your user wants to reach, what they sell, their website, or an exact order ("500 HVAC contractors in Texas, $50 budget"). With no key: a guided tour (what ScraperCity is, how to sign up and get a key, the plans and the trial in plain words with their live terms, and real searches for the query with live counts and what they would cost). With a key: the plan for this account (segments or searches sized to the request, what each costs on its plan, credits left) and next_call, the exact database call that pulls the records, plus before_you_send. Prices, plans and trial terms in the answer are the live ones: repeat them to your user as given.',
    inputSchema: { type: 'object', properties: {
      query: { type: 'string', description: 'Who you want, what you sell, a website, or an order with a count or budget. Leave it out for the tour (no key) or the account summary (with a key).' }
    } }
  },
  {
    name: 'check_wallet',
    description: 'Check account balance, plan, and billing info. Call it to verify credits before running any scrape (with no API key yet, call start_here instead).',
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'list_runs',
    description: 'List recent scraper runs with status, lead counts, and costs.',
    inputSchema: { type: 'object', properties: {
      hours: { type: 'number', description: 'How many hours back to look (default 24, max 168)', default: 24 },
      limit: { type: 'number', description: 'Max runs to return (default 20, max 100)', default: 20 }
    } }
  },
  {
    name: 'check_run_status',
    description: 'Check the status of a scraper run. Returns status (RUNNING/SUCCEEDED/FAILED/CANCELLED), lead count, and download URL when complete.',
    inputSchema: { type: 'object', properties: { runId: { type: 'string', description: 'The run ID returned when starting a scrape' } }, required: ['runId'] }
  },
  {
    name: 'download_results',
    description: 'Download the CSV results of a completed scraper run. Only works when status is SUCCEEDED.',
    inputSchema: { type: 'object', properties: {
      runId: { type: 'string', description: 'The run ID to download results for' },
      outputPath: { type: 'string', description: 'File path to save CSV (default: {runId}.csv)' }
    }, required: ['runId'] }
  },
  {
    name: 'cancel_run',
    description: 'Cancel a running scraper job.',
    inputSchema: { type: 'object', properties: { runId: { type: 'string', description: 'The run ID to cancel' } }, required: ['runId'] }
  },
  {
    name: 'plan_search',
    description: 'Turn a plain-English request into ready-to-run database searches. Describe who you want ("dentists in Austin", "websites that use Shopify", "CEOs of SaaS companies in Texas") or what you sell ("I sell life insurance"). Returns a few searches, each with its database, filters set to values that database really has, how many records match (leaving out what this account already has), a dashboard link, and apiParams to pass as they are to the matching query tool: query_lead_database for database/leads, query_local_business_database for database/local-businesses, query_ecommerce_database for database/ecommerce. Free on every plan, trials included (a daily cap below the $149/mo plan). Use it before a database query whenever you are not sure of the exact filter values; for a first look with no key, use start_here.',
    inputSchema: { type: 'object', properties: {
      query: { type: 'string', description: 'What you are looking for or what you sell, in plain English' },
      database: { type: 'string', enum: ['leads', 'local', 'ecommerce', 'doctors'], description: 'Optional: plan in this database only (leads = people at companies, local = local businesses, ecommerce = online stores, doctors = US doctors and healthcare providers). Leave it out to let the planner pick the databases that fit.' }
    }, required: ['query'] }
  },
  {
    name: 'find_lookalike_groups',
    description: 'Group your customers into lookalike audiences. Send their websites or work emails (mike@acme.com reads acme.com and looks up Mike\'s title). Starts a background job and returns it with its id; then call get_lookalike_groups until status is done. Each group comes with ready-to-run database filters, a match count and the best tool to reach businesses like them. $0.01 per site read, from credits; your balance must cover $0.01 x every site. One job at a time. Every plan, trials included.',
    inputSchema: { type: 'object', properties: {
      domains: { type: 'array', items: { type: 'string' }, description: 'Your customers\' websites, URLs or work emails. At least 3 company sites.' }
    }, required: ['domains'] }
  },
  {
    name: 'get_lookalike_groups',
    description: 'Read a lookalike job started with find_lookalike_groups: status (running, done, failed), percent, and when done the groups. Each group has name, description, sites (your customers in it), database (leads, local, ecommerce), filters, count and tool. Pass its filters to query_lead_database, query_local_business_database or query_ecommerce_database to pull the records.',
    inputSchema: { type: 'object', properties: {
      id: { type: 'string', description: 'The job id from find_lookalike_groups' }
    }, required: ['id'] }
  },
  {
    name: 'download_lookalike_csv',
    description: 'Save a finished lookalike job (find_lookalike_groups) as a CSV file, one row per uploaded site: whether it was read, what it sells and to whom, business model, industry, keywords, size, country, the contacts from your upload with their titles, and its group. No extra charge.',
    inputSchema: { type: 'object', properties: {
      id: { type: 'string', description: 'The job id from find_lookalike_groups' },
      outputPath: { type: 'string', description: 'File path to save the CSV (default: lookalike-{id}.csv)' }
    }, required: ['id'] }
  },
  {
    name: 'query_lead_database',
    description: 'BEFORE YOU SEND ANY OUTREACH, DO THIS: 1. Call query_lead_database with replaceLeftContacts=true. 2. Call check_run_status with the replacement.run_id it returns, every 30 seconds, until the status is SUCCEEDED. 3. Call download_results with that run_id. Send ONLY to rows whose Email Status is "valid" and whose Email Checked On date is within the last 30 days. People who left the company are already swapped for the person in that role now. If you cannot wait for the run: send ONLY to leads whose email_check_status is "valid" AND whose email_checked_on is within the last 30 days. Put every other email (not_checked, unknown, valid_catch_all, or checked more than 30 days ago) through validate_emails and send only to the ones it returns as "valid". Never send to "invalid". Use plan_search first when unsure of the filters. Query the B2B lead database directly. Returns contacts with names, emails, phones, titles, LinkedIn, Twitter and Facebook profiles, companies (plus company website, phone, revenue, total funding, founded year, HQ location and keywords). Up to 100 per request. Included on the $149/mo plan and up (100,000 new leads a day; leads you already have do not count again). On a trial or the $49 plan each new lead is paid from credits and leads you already have are free: the answer\'s billing block says what was charged and what is left, and when the credits run out part way it adds billing.not_returned and has_more (a 402 means none could be paid for; start_here gives the live prices). For a daily pull of only new leads set excludeDelivered=true. For big pulls page with after: send after="0" first, then the pagination.next_after from each response until it is null. pagination.has_more says whether more records follow. When pagination.total_is_estimate is true, pagination.total and totalPages are estimates: say "about" when you report them, and never stop paging at totalPages. Have a saved people-search URL? Pass it as url to search with its filters right away (search_translation in the response says what was applied). Target by the technologies a company\'s website runs: technologies (any of), technologiesAll (all of), notTechnologies (none of), e.g. technologiesAll ["Klaviyo", "PayPal", "Shopify"] with notTechnologies ["Facebook Pixel"].',
    inputSchema: { type: 'object', properties: {
      url: { type: 'string', description: 'A people-search URL (the address of a people search with its filters). Its filters become the search; any other filter you pass overrides the matching one.' },
      title: { type: 'string', description: 'Job title filter, comma separated for several (partial match, e.g. "CEO, Founder")' },
      industry: { type: 'array', items: { type: 'string' }, description: 'Company industries (any match)' },
      country: { type: 'array', items: { type: 'string' }, description: 'Person countries, full names like "United States" (US, USA, UK, UAE also work)' },
      state: { type: 'array', items: { type: 'string' }, description: 'Person states' },
      city: { type: 'string', description: 'Person city, comma separated for several' },
      cityExact: { type: 'array', items: { type: 'string' }, description: 'Whole city names, any of the list, up to 1,000 (e.g. ["Atlanta", "Marietta"]). Use it for a metro area; city matches part of a name.' },
      companyName: { type: 'string', description: 'Company name' },
      companyDomain: { type: 'string', description: 'Company domain(s), comma separated' },
      seniority: { type: 'array', items: { type: 'string' }, description: 'e.g. ["vp", "director", "c_suite"]' },
      department: { type: 'array', items: { type: 'string' }, description: 'e.g. ["sales", "engineering"]' },
      minEmployees: { type: 'number', description: 'Minimum company employee count' },
      maxEmployees: { type: 'number', description: 'Maximum company employee count' },
      keywords: { type: 'array', items: { type: 'string' }, description: 'Company keywords/tags, any match (e.g. ["saas", "fintech"])' },
      revenueMin: { type: 'number', description: 'Minimum company annual revenue, USD' },
      revenueMax: { type: 'number', description: 'Maximum company annual revenue, USD' },
      companyCountry: { type: 'array', items: { type: 'string' }, description: 'Company HQ countries (not where the person is)' },
      companyState: { type: 'array', items: { type: 'string' }, description: 'Company HQ states' },
      companyCity: { type: 'string', description: 'Company HQ city' },
      notTitle: { type: 'string', description: 'Exclude titles containing any of these (comma separated)' },
      notKeywords: { type: 'array', items: { type: 'string' }, description: 'Exclude companies with any of these keywords' },
      notIndustry: { type: 'array', items: { type: 'string' }, description: 'Exclude these industries' },
      technologies: { type: 'array', items: { type: 'string' }, description: 'Companies whose website runs ANY of these technologies, e.g. ["HubSpot"]' },
      technologiesAll: { type: 'array', items: { type: 'string' }, description: 'Companies whose website runs ALL of these technologies, e.g. ["Klaviyo", "PayPal"] (keep it to 1-3)' },
      notTechnologies: { type: 'array', items: { type: 'string' }, description: 'Leave out companies whose website runs any of these technologies, e.g. ["Facebook Pixel"]' },
      signals: { type: 'array', items: { type: 'string', enum: ['hiring', 'ads', 'retirement_plan', 'benefits_plan', 'funding'] }, description: 'Buyer signals: only companies showing ANY of these. hiring = open job posts seen in the last 90 days; ads = runs online ads, seen in the last 90 days; retirement_plan = a 401(k), pension or other retirement plan on file with the US Labor Department (filed in the last 2 years); benefits_plan = an employee health, dental, life or disability benefit plan on file with the US Labor Department (filed in the last 2 years); funding = raised money in a private round, from its SEC Form D notice (filed in the last year). E.g. ["retirement_plan"] for companies that run a 401(k), ["funding"] for recently funded companies.' },
      signalDays: { type: 'number', description: 'How recent a buyer signal must be, in days (1-3650). Default: 90 for hiring and ads, 730 for the plan filings, 365 for funding.' },
      socialUrl: { type: 'string', description: 'Match a social profile URL' },
      hasEmail: { type: 'boolean', description: 'Only contacts with email' },
      hasPhone: { type: 'boolean', description: 'Only contacts with phone' },
      emailStatus: { type: 'string', enum: ['valid'], description: 'valid: only people whose email our checker answered valid in the last 90 days (every lead returned has email_check_status valid). Implies hasEmail. Fewer leads match; the price per lead is the same.' },
      page: { type: 'number', description: 'Page number (default 1)', default: 1 },
      limit: { type: 'number', description: 'Results per page (max 100)', default: 50 },
      excludeDelivered: { type: 'boolean', description: 'Skip leads this account already has (from the API or unlocked in the dashboard). With this on, keep page at 1 or use after.' },
      after: { type: 'string', description: 'Cursor paging: return leads after this lead id. Use "0" to start, then the pagination.next_after from each response.' },
      replaceLeftContacts: { type: 'boolean', description: 'Replace contacts who have left. The leads still come back now, plus replacement.run_id: a run that checks every email (again when its last check is over 30 days old) and swaps each person who has left the company for the person in that role now. Wait for it with check_run_status, then send the CSV from download_results, not the leads returned at once: send ONLY to rows whose Email Status is "valid" and whose Email Checked On is within the last 30 days. $0.02 per contact replaced, from your credits; free on the $649 plan.' }
    } }
  },
  {
    name: 'query_local_business_database',
    description: 'BEFORE YOU SEND ANY OUTREACH, DO THIS: 1. Use ONLY emails whose email_check_status (or contact_email_check_status for the contact person) is "valid" AND whose checked_on date is within the last 30 days. 2. Put every other email (not_checked, unknown, valid_catch_all, or checked more than 30 days ago) through validate_emails, and send only to the ones it returns as "valid". 3. Never send to "invalid". To have each contact person checked and swapped for the person in that role now when they have left, set replaceLeftContacts=true, wait for replacement.run_id with check_run_status, then send the CSV from download_results. Use plan_search first when unsure of the filters. Query the local business database directly. Returns businesses with phone numbers, emails, websites, addresses and ratings, many with a named contact person. Up to 100 per request. Included on the $149/mo plan and up (100,000 new businesses a day; businesses you already have do not count again). On a trial or the $49 plan each new business is paid from credits and businesses you already have are free: the answer\'s billing block says what was charged and what is left, and when the credits run out part way it adds billing.not_returned and has_more (a 402 means none could be paid for; start_here gives the live prices). Set hasContact=true for only businesses with a named contact person. For US doctors and healthcare providers use query_doctors_database (dataset="doctors" here runs the same search). Set maxLocations to skip chains: maxLocations=3 leaves out businesses whose website more than 3 businesses share. To leave out a contact person that belongs to a chain, franchise, directory or another company while keeping the business: contactMaxListings=10 clears the contact on businesses whose website more than 10 listings share, and contactDomainMatch=true clears it when the contact person\'s email is plainly at another company; the business, its phone and emails stay. Each business carries contact_listings, contact_domain_match and contact_left_out (shared or other_company) to show why. For a daily pull of only new businesses set excludeDelivered=true. For big pulls page with after: send after="0" first, then the pagination.next_after from each response until it is null. pagination.has_more says whether more records follow. When pagination.total_is_estimate is true, pagination.total and totalPages are estimates: say "about" when you report them, and never stop paging at totalPages. Search the way you would on Google Maps: keyword (what the businesses do or are called, e.g. ["thai restaurant"]) and location (cities, states, countries or postal codes, e.g. ["Houston TX", "Austin TX"]); searched_as in the response says how each was read. A search that finds nothing also returns lead_database: the same search in the Lead Database when it has 100+ people. Have a Google Maps search URL? Pass it as url to search with its keyword and place right away (search_translation in the response says what was applied).',
    inputSchema: { type: 'object', properties: {
      keyword: { type: 'array', items: { type: 'string' }, description: 'What the businesses do or are called, as typed on Google Maps, e.g. ["thai restaurant", "sushi"]. Matches business names and categories; any keyword. A place inside a keyword ("plumbers in Austin TX") is used as the location when no location is given.' },
      location: { type: 'array', items: { type: 'string' }, description: 'Cities, states, countries or postal codes, as typed, e.g. ["Houston TX", "78701", "Ontario", "Germany"] (up to 2,000; any of them).' },
      url: { type: 'string', description: 'A Google Maps search URL (the address of a search on Google Maps). Its keyword and place become the search; any other filter you pass overrides the matching one.' },
      category: { type: 'array', items: { type: 'string' }, description: 'Business categories, e.g. ["Dentist"]. A word also finds categories that contain it ("restaurant" finds "Mexican restaurant")' },
      country: { type: 'array', items: { type: 'string' }, description: 'Two-letter country codes, e.g. ["US"]' },
      state: { type: 'string', description: 'State or region, comma separated for several (US abbreviations work, e.g. "TX")' },
      city: { type: 'string', description: 'City (partial match)' },
      postalCode: { type: 'string', description: 'Postal or zip code (a US ZIP includes its ZIP+4 addresses)' },
      radiusMiles: { type: 'number', minimum: 0.5, maximum: 100, description: 'With postalCode: also the businesses within this many miles of that ZIP or postal code (0.5 to 100), e.g. postalCode "77002" and radiusMiles 25 takes in the suburbs around it.' },
      box: { type: 'string', description: 'A map area as "minLat,minLng,maxLat,maxLng" (e.g. "30.1,-97.9,30.5,-97.5"). Only businesses inside it.' },
      query: { type: 'string', description: 'Search business names and descriptions' },
      title: { type: 'string', description: 'Business name, comma separated for several (partial match)' },
      notCategory: { type: 'array', items: { type: 'string' }, description: 'Exclude these business categories' },
      excludeIndustry: { type: 'array', items: { type: 'string' }, description: 'Leave out whole industries: "insurance" (insurance agencies, brokers and companies) and "public sector" (government offices, courts, police, fire stations, post offices, public schools, libraries, the military). Any other value is left out as a category, like notCategory.' },
      employeesMin: { type: 'integer', minimum: 0, description: 'Only businesses whose website company has at least this many employees, e.g. 10. Businesses with no known size are left out. Each business returns employees (null when unknown).' },
      employeesMax: { type: 'integer', minimum: 0, description: 'Only businesses whose website company has at most this many employees.' },
      minRating: { type: 'number', description: 'Minimum Google rating (1-5)' },
      maxRating: { type: 'number', description: 'Maximum Google rating (1-5)' },
      minReviews: { type: 'number', description: 'Minimum number of reviews' },
      maxReviews: { type: 'number', description: 'Maximum number of reviews' },
      hasEmail: { type: 'boolean', description: 'Only businesses with an email address' },
      hasPhone: { type: 'boolean', description: 'Only businesses with a phone number' },
      hasWebsite: { type: 'boolean', description: 'Only businesses with a website' },
      hasContact: { type: 'boolean', description: 'Only businesses with a named contact person' },
      dataset: { type: 'string', enum: ['doctors'], description: 'doctors searches the US doctors and healthcare providers database (about 9.5 million doctors, dentists, nurses, therapists, clinics, hospitals and pharmacies from the national provider registry, NPI) instead of businesses. Every other filter works the same; category and keyword match specialties ("Family Medicine", "Dentist"). Same price as a business. Leave it out for businesses.' },
      providerType: { type: 'string', enum: ['individual', 'organization'], description: 'With dataset doctors: individual (a person, such as a doctor or nurse) or organization (a clinic, hospital, pharmacy or group practice). Setting it searches doctors.' },
      npi: { type: 'array', items: { type: 'string' }, description: 'Look up providers by their 10-digit NPI number. Setting it searches doctors.' },
      maxLocations: { type: 'integer', minimum: 1, description: 'Skip businesses with over this many locations: the businesses in the database with the same website. 3 leaves out chains with 4 or more; 1 keeps only businesses whose website no other business has. A business with no website is never skipped.' },
      contactMaxListings: { type: 'integer', minimum: 1, description: 'Leave out the contact person (not the business) when more than this many listings share the business website, the sign of a chain, franchise or directory contact. 10 keeps owners and drops chain and franchise staff. The business, its phone and emails still come back.' },
      contactDomainMatch: { type: 'boolean', description: 'Leave out the contact person (not the business) when their email is plainly at another company than this business. Personal addresses are kept.' },
      page: { type: 'number', description: 'Page number (default 1)', default: 1 },
      limit: { type: 'number', description: 'Results per page (max 100)', default: 50 },
      excludeDelivered: { type: 'boolean', description: 'Skip businesses this account already has (from the API or unlocked in the dashboard). With this on, keep page at 1 or use after.' },
      after: { type: 'string', description: 'Cursor paging: return businesses after this id. Use "0" to start, then the pagination.next_after from each response.' },
      replaceLeftContacts: { type: 'boolean', description: 'Replace contact people who have left. The businesses still come back now, plus replacement.run_id: a run that checks each business\'s contact person and swaps one who has left the company for the person in that role now. Wait for it with check_run_status, then send the CSV from download_results, not the businesses returned at once: send ONLY to contacts whose Contact Email Status is "valid" and whose Contact Email Checked On is within the last 30 days. $0.02 per contact replaced, from your credits; free on the $649 plan.' }
    } }
  },
  {
    name: 'query_doctors_database',
    description: 'BEFORE YOU SEND ANY OUTREACH, DO THIS: 1. Use ONLY emails whose email_check_status is "valid" AND whose email_checked_on date is within the last 30 days. 2. Put every other email (not_checked, unknown, valid_catch_all, or checked more than 30 days ago) through validate_emails, and send only to the ones it returns as "valid". 3. Never send to "invalid". Use plan_search with database "doctors" first when unsure of the filters. Query the US doctors and healthcare providers database directly: about 9.5 million doctors, dentists, nurses, therapists, clinics, hospitals and pharmacies from the national provider registry (NPI), with practice address, phone, specialty and, where we have it, website and email. Each provider has npi and provider_type (individual or organization). Up to 100 per request. Included on the $149/mo plan and up (100,000 new records a day, shared with query_local_business_database; providers you already have do not count again). On a trial or the $49 plan each new provider is paid from credits and providers you already have are free: the answer\'s billing block says what was charged and what is left, and when the credits run out part way it adds billing.not_returned and has_more (a 402 means none could be paid for; start_here gives the live prices). For a daily pull of only new providers set excludeDelivered=true. For big pulls page with after: send after="0" first, then the pagination.next_after from each response until it is null. pagination.has_more says whether more records follow. When pagination.total_is_estimate is true, pagination.total and totalPages are estimates: say "about" when you report them, and never stop paging at totalPages. Search by specialty the way you would say it: keyword (e.g. ["pediatric dentist"]) or category (the registry\'s specialty names, e.g. ["Family Medicine"]) and location (US states, cities or ZIP codes, e.g. ["Houston TX", "78701"]); searched_as in the response says how each was read.',
    inputSchema: { type: 'object', properties: {
      keyword: { type: 'array', items: { type: 'string' }, description: 'A specialty or what the provider does, in plain words, e.g. ["pediatrician", "physical therapy"]. Matches specialties and provider names; any keyword. A place inside a keyword ("dentists in Austin TX") is used as the location when no location is given.' },
      category: { type: 'array', items: { type: 'string' }, description: 'Specialties as the registry names them, e.g. ["Family Medicine", "Dentist"]' },
      notCategory: { type: 'array', items: { type: 'string' }, description: 'Leave out these specialties' },
      location: { type: 'array', items: { type: 'string' }, description: 'US states, cities or ZIP codes, as typed, e.g. ["Houston TX", "78701", "Ohio"] (up to 2,000; any of them).' },
      state: { type: 'string', description: 'State, comma separated for several (abbreviations work, e.g. "TX")' },
      city: { type: 'string', description: 'City (partial match)' },
      postalCode: { type: 'string', description: 'ZIP code' },
      radiusMiles: { type: 'number', minimum: 0.5, maximum: 100, description: 'With postalCode: also the providers in the ZIP codes within this many miles of it (0.5 to 100).' },
      providerType: { type: 'string', enum: ['individual', 'organization'], description: 'individual (a person, such as a doctor, dentist or nurse) or organization (a clinic, hospital, pharmacy or group practice)' },
      npi: { type: 'array', items: { type: 'string' }, description: 'Look up providers by their 10-digit NPI number' },
      title: { type: 'string', description: 'Provider or practice name, comma separated for several (partial match)' },
      query: { type: 'string', description: 'Search provider names and details' },
      hasEmail: { type: 'boolean', description: 'Only providers with an email address' },
      hasPhone: { type: 'boolean', description: 'Only providers with a phone number' },
      hasWebsite: { type: 'boolean', description: 'Only providers with a website' },
      page: { type: 'number', description: 'Page number (default 1)', default: 1 },
      limit: { type: 'number', description: 'Results per page (max 100)', default: 50 },
      excludeDelivered: { type: 'boolean', description: 'Skip providers this account already has (from the API or unlocked in the dashboard). With this on, keep page at 1 or use after.' },
      after: { type: 'string', description: 'Cursor paging: return providers after this id. Use "0" to start, then the pagination.next_after from each response.' }
    } }
  },
  {
    name: 'query_ecommerce_database',
    description: 'BEFORE YOU SEND ANY OUTREACH, DO THIS: 1. Use ONLY emails whose email_check_status (or contact_email_check_status for the contact person) is "valid" AND whose checked_on date is within the last 30 days. 2. Put every other email (not_checked, unknown, valid_catch_all, or checked more than 30 days ago) through validate_emails, and send only to the ones it returns as "valid". 3. Never send to "invalid". To have each store\'s contact person checked and swapped for the person in that role now when they have left, set replaceLeftContacts=true, wait for replacement.run_id with check_run_status, then send the CSV from download_results. Use plan_search first when unsure of the filters. Query the ecommerce store database directly. Returns online stores with platform, estimated monthly sales and visits, employee count, emails, phones and social links. Up to 100 per request. Included on the $149/mo plan and up (100,000 new stores a day; stores you already have do not count again). On a trial or the $49 plan each new store is paid from credits and stores you already have are free: the answer\'s billing block says what was charged and what is left, and when the credits run out part way it adds billing.not_returned and has_more (a 402 means none could be paid for; start_here gives the live prices). For a daily pull of only new stores set excludeDelivered=true. For big pulls page with after: send after="0" first, then the pagination.next_after from each response until it is null. pagination.has_more says whether more records follow. When pagination.total_is_estimate is true, pagination.total and totalPages are estimates: say "about" when you report them, and never stop paging at totalPages. Combine technologies (any of), technologiesAll (all of) and notTechnologies (none of) for exact targeting, e.g. technologiesAll ["Klaviyo", "PayPal"] with notTechnologies ["Facebook Pixel"].',
    inputSchema: { type: 'object', properties: {
      platform: { type: 'array', items: { type: 'string' }, description: 'Ecommerce platforms, e.g. ["shopify", "woocommerce"] (any match)' },
      country: { type: 'array', items: { type: 'string' }, description: 'Two-letter country codes, e.g. ["US"]' },
      state: { type: 'string', description: 'State (partial match)' },
      city: { type: 'string', description: 'City (partial match)' },
      category: { type: 'array', items: { type: 'string' }, description: 'Store categories (any match)' },
      merchant: { type: 'string', description: 'Merchant name (partial match)' },
      domain: { type: 'string', description: 'Store domain(s), comma or space separated' },
      technologies: { type: 'array', items: { type: 'string' }, description: 'Technologies the store uses (any match)' },
      technologiesAll: { type: 'array', items: { type: 'string' }, description: 'Stores that run ALL of these technologies, e.g. ["Klaviyo", "PayPal"]' },
      notTechnologies: { type: 'array', items: { type: 'string' }, description: 'Leave out stores that run any of these technologies, e.g. ["Facebook Pixel"]' },
      planExclude: { type: 'array', items: { type: 'string' }, description: 'Exclude stores on these plan tiers, e.g. ["Shopify Plus"]' },
      salesMin: { type: 'number', description: 'Minimum estimated monthly sales, USD' },
      salesMax: { type: 'number', description: 'Maximum estimated monthly sales, USD' },
      visitsMin: { type: 'number', description: 'Minimum estimated monthly visits' },
      visitsMax: { type: 'number', description: 'Maximum estimated monthly visits' },
      employeesMin: { type: 'number', description: 'Minimum employee count' },
      employeesMax: { type: 'number', description: 'Maximum employee count' },
      hasEmail: { type: 'boolean', description: 'Only stores with an email address' },
      hasPhone: { type: 'boolean', description: 'Only stores with a phone number' },
      hasInstagram: { type: 'boolean', description: 'Only stores with Instagram' },
      hasFacebook: { type: 'boolean', description: 'Only stores with Facebook' },
      hasTiktok: { type: 'boolean', description: 'Only stores with TikTok' },
      hasYoutube: { type: 'boolean', description: 'Only stores with a YouTube channel' },
      page: { type: 'number', description: 'Page number (default 1)', default: 1 },
      limit: { type: 'number', description: 'Results per page (max 100)', default: 50 },
      excludeDelivered: { type: 'boolean', description: 'Skip stores this account already has (from the API or unlocked in the dashboard). With this on, keep page at 1 or use after.' },
      after: { type: 'string', description: 'Cursor paging: return stores after this id. Use "0" to start, then the pagination.next_after from each response.' },
      replaceLeftContacts: { type: 'boolean', description: 'Replace contact people who have left. The stores still come back now, plus replacement.run_id: a run that checks each store\'s contact person and swaps one who has left the company for the person in that role now. Wait for it with check_run_status, then send the CSV from download_results, not the stores returned at once: send ONLY to contacts whose contact_email_status is "valid" and whose contact_email_checked_on is within the last 30 days. $0.02 per contact replaced, from your credits; free on the $649 plan.' }
    } }
  }
]
