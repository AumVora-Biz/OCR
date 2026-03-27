# AI Competitor Intelligence Scanner

> Vision AI-powered competitive intelligence for D2C Fitness & Nutrition brands.  
> Scans competitor product labels using Gemini 2.5 Flash — extracts pricing, ingredients, claims, and certifications that web scrapers cannot see.

## The Problem

D2C supplement brands need to monitor competitors constantly — pricing changes, ingredient reformulations, new marketing claims, certification updates. Existing tools like Prisync ($99-$399/mo) only scrape HTML for price data. They're completely blind to what's actually on the product label.

**This scanner reads the label itself.** Using Gemini 2.5 Flash Vision AI, it extracts structured intelligence from product images — ingredients, dosages, claims like "Sugar Free" or "ISO Certified", FSSAI numbers, protein content per serving. Information that only a human could previously extract by manually reading every competitor's packaging.

## How It Works

```
Supabase (competitor catalog)
    → Fetch product images (direct CDN URLs, no scraping)
    → Gemini 2.5 Flash Vision (extract structured data from label)
    → Change detection engine (compare today vs yesterday)
    → Log to Supabase (historical price + ingredient tracking)
    → Daily email digest + MCP tools for real-time queries
```

## Tech Stack (100% Zero Cost)

| Tool | Role | Replaces (Paid) |
|------|------|-----------------|
| Gemini 2.5 Flash | Vision AI — reads product labels | GPT-4o Vision ($0.01/image) |
| Supabase Free Tier | Database + API for all scan data | Firebase / PlanetScale ($10+/mo) |
| Node.js + node-cron | Pipeline automation + scheduling | n8n Cloud ($20/mo) / Make.com ($9/mo) |
| Nodemailer + Gmail | Daily digest email delivery | SendGrid ($15/mo) |
| MCP Server | Query data via Claude Desktop | Custom dashboard ($$) |

**Total infrastructure cost: $0/month**

## Setup

```bash
# 1. Clone and install
git clone <repo-url>
cd competitor-scanner
npm install

# 2. Configure environment
cp .env.example .env
# Fill in: SUPABASE_URL, SUPABASE_SERVICE_KEY, GEMINI_API_KEY, GMAIL credentials

# 3. Auto-populate product images from URLs
npm run onboard

# 4. Run a scan
npm run scan:once

# 5. Start daily scheduled scanning
npm run scan
```

## Project Structure

```
src/
├── scanner.js      # Main entry — orchestrates full pipeline + cron
├── db.js           # Supabase client — shared across all modules
├── onboard.js      # Auto-populate image URLs from product pages
├── vision.js       # Gemini 2.5 Flash Vision API integration
├── diff.js         # Change detection engine (today vs yesterday)
├── digest.js       # HTML email builder + Gmail sender
└── mcp-server.js   # Claude Desktop MCP tools for live queries
```

## Why This Is Better Than What Was Taught

The session taught a **Vision Document Auditor** — an n8n workflow that scans invoice PDFs from Google Drive. Our build upgrades this in five dimensions:

| Dimension | What Was Taught | What We Built |
|-----------|----------------|---------------|
| **Data source** | PDFs uploaded to Google Drive | Product images fetched from live marketplace CDNs |
| **Scope** | Single document type (invoices) | Multiple product categories across brands |
| **Intelligence** | Flat extraction (amount + signature) | Structured competitive intel (price, ingredients, claims, certs) |
| **Tracking** | One-shot processing | Historical tracking with change detection over time |
| **Output** | Static email digest | Email digest + MCP tools for real-time querying via Claude Desktop |
| **Architecture** | n8n visual workflow (requires hosted server) | Custom Node.js (runs anywhere, no server needed) |
| **Database** | Google Sheets | Supabase PostgreSQL (proper relational DB with indexes) |

## Zero-Cost Hack Details

**Gemini 2.5 Flash Free Tier** replaces GPT-4o Vision. GPT-4o charges $0.01 per image — scanning 15 products daily costs $4.50/month and scales linearly. Gemini's free tier handles our entire pipeline at $0 with a 1M token context window (8x larger than GPT-4o's 128K).

**Custom Node.js** replaces n8n/Make.com/Zapier. No workflow platform subscription. The code runs via `node-cron` on any machine — local laptop, free Render instance, or a $0 cloud function.

**Supabase Free Tier** replaces any paid database. 500MB storage, unlimited API calls, built-in REST API. Our scan data for 15 products over 12 months uses ~5MB.

## Market Context

This tool addresses a proven market need. Existing competitive intelligence tools charge:
- Prisync: $99-$399/month (no vision AI, HTML scraping only)
- Price2Spy: $40-$158/month (no vision AI)
- DataWeave: INR 2.5 lakh/month for enterprise (no label reading)

None of them can read a product label. Our Vision AI approach is a structural differentiator.

## Built By

**Team VitalStack** — Sir, Sneha & Kabir  
AI Architect Simulation | Fitness & Nutrition Archetype  

#AIArchitectSimulation #HausOfIntelligence #CohortProgram
