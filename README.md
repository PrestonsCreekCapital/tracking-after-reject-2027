# Tracking after Reject: 500 EU Homepages (2027)

An open, reproducible headless browser study measuring pre-consent tracker requests, first-layer Reject availability, post-Reject network activity, analytics script weight, and endpoint geography across **500 public European homepages**.

- **Measured date:** `2026-12-19`
- **Test vantage:** Dinkelsbühl, Bavaria, Germany (`DE`, `AS3320 Deutsche Telekom AG`, `Europe/Berlin`)
- **Runtime environment:** Node `v24.24.0`, Google Chrome `157.0.8103.78` (headless), `playwright-core`, Site Check v1.2.0 rules
- **Published datasets:**
  - Site list (500 sites): [`data/sites-list.csv`](data/sites-list.csv)
  - Per-site observations: [`data/2026-12-19-results.csv`](data/2026-12-19-results.csv)
  - Summary metrics JSON: [`data/2026-12-19-summary.json`](data/2026-12-19-summary.json)
  - Tracker endpoint IP map: [`data/2026-12-19-tracker-endpoints.json`](data/2026-12-19-tracker-endpoints.json)
  - Full methodology: [`METHODOLOGY.md`](METHODOLOGY.md)

> **Editorial note:** This repository reports technical network observations, script byte sizes, and banner UI controls measured in a single automated Chromium crawl on `2026-12-19`. It contains no legal opinions or compliance verdicts. Summary tables are aggregated by category; full per-site observations are included transparently in the CSV.

## Headline Findings (`2026-12-19`)

Across **500 attempted EU homepages** (**466 loaded successfully**, `93.2%`):

- **56.4%** (`263 / 466`) contacted at least one consent-requiring analytics, advertising, tag-manager, or session-replay tracker **before any consent interaction** (`54.1%` fired active beacon/collect endpoints pre-consent).
- **72.1%** (`336 / 466`) displayed a cookie banner or CMP. Among those banner sites, **72.3%** (`243 / 336`) offered a visible 1-click **first-layer Reject** button, while **27.7%** (`93 / 336`) showed no visible first-layer Reject control (accept-only or hidden behind a second-layer settings menu).
- **22.2%** (`54 / 243`) of sites where Reject was clicked **still contacted consent-requiring trackers within 10 seconds after Reject** (`11.6%` of all `466` loaded sites).
- **182,754 B** (`178.5 KiB` `gzip -9 -n`; `185,089 B` wire transfer) was the **median analytics/tag-manager script weight** across the `267` sites loading analytics JS — **153.4× heavier** than Cookie Free Analytics `cf.js` (`1,191 B` `gzip -9 -n`).
- **95.8%** (`252 / 263`) of sites contacting consent-requiring trackers contacted at least one **US-headquartered operator**, and **96.2%** (`253 / 263`) resolved at least one tracker hostname to a **US-geolocated IP** (from Germany via DNS-over-HTTPS with `DE` subnet); **20.9%** (`55 / 263`) also contacted an EU-geolocated IP (`90.2%` US vs. `9.8%` EU across all geolocated tracker host hits).

## Breakdown by Category

| Category | Attempted | Loaded OK | Banner Detected | 1st-Layer Reject (% of banners) | No 1st-Layer Reject (% of banners) | Tracking Before Consent (% of loaded) | Tracking After Reject (% of clicked / % of loaded) | Median Analytics JS `gzip -9 -n` (vs. `cf.js`) | US-HQ Operator (% of tracker sites) | US Edge IP (% of tracker sites) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Overall** | **500** | **466** (93.2%) | **336** (72.1%) | **243** (72.3%) | **93** (27.7%) | **263** (56.4%) | **54 / 243** (22.2% / 11.6%) | **182,754 B** (153.4×) | **95.8%** | **96.2%** |
| **EU SaaS** | 200 | 196 (98.0%) | 111 (56.6%) | 75 (67.6%) | 36 (32.4%) | 76 (38.8%) | 14 / 75 (18.7% / 7.1%) | 191,794 B (161.0×) | 94.7% | 93.4% |
| **NL/DE/FR Ecommerce** | 150 | 126 (84.0%) | 116 (92.1%) | 87 (75.0%) | 29 (25.0%) | 93 (73.8%) | 22 / 87 (25.3% / 17.5%) | 10,429 B (8.8×) | 97.8% | 97.8% |
| **EU Agencies** | 150 | 144 (96.0%) | 109 (75.7%) | 81 (74.3%) | 28 (25.7%) | 94 (65.3%) | 18 / 81 (22.2% / 12.5%) | 185,911 B (156.1×) | 94.7% | 96.8% |

### Ecommerce Country Breakdown (NL / DE / FR)

| Country | Attempted | Loaded OK | Banner Detected | 1st-Layer Reject (% of banners) | Tracking Before Consent | Tracking After Reject (% of clicked) |
|---|---:|---:|---:|---:|---:|---:|
| **Netherlands (NL)** | 50 | 44 | 39 (88.6%) | 30 (76.9%) | 34 (77.3%) | 14 / 30 (46.7%) |
| **Germany (DE)** | 50 | 47 | 44 (93.6%) | 29 (65.9%) | 30 (63.8%) | 6 / 29 (20.7%) |
| **France (FR)** | 50 | 35 | 33 (94.3%) | 28 (84.8%) | 29 (82.9%) | 2 / 28 (7.1%) |

## Most Frequently Observed Trackers & CMPs

- **Top consent-requiring trackers before consent (sites):** Google Tag Manager (`192`), Google Analytics 4 (`143`), Google Ads (`97`), LinkedIn Insight (`19`), Matomo (`18`), Microsoft Ads (`17`), Microsoft Clarity (`17`), Meta Pixel (`16`), HubSpot (`10`), Universal Analytics (`8`).
- **Top consent-requiring trackers in the 10 s post-Reject window (sites):** Google Analytics 4 (`30`), Microsoft Clarity (`11`), Google Tag Manager (`9`), Google Ads (`8`), Microsoft Ads (`8`), PostHog (`4`), TikTok Pixel (`3`), LinkedIn Insight (`2`), Matomo (`2`), X Ads (`1`).
- **Top detected CMPs (sites):** Cookiebot (`51`), Usercentrics (`45`), OneTrust (`42`), Didomi (`22`), HubSpot Banner (`10`), Consentmanager (`8`), Axeptio (`5`), Cookie-Script (`4`), Borlabs (`3`).

## Reproduce Locally

```bash
npm install
node scripts/crawl.mjs --concurrency 8 --out data/2026-12-19-crawl.jsonl
node scripts/summarize.mjs data/2026-12-19-crawl.jsonl
```

Set `CHROME_PATH` if Google Chrome or Chromium is installed outside `/usr/bin/google-chrome`.

## License

MIT — Prestons Creek Capital ([Cookie Free Analytics](https://www.cookiefreeanalytics.com/)).
