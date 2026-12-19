# Methodology — Tracking after Reject: 500 EU Homepages (2027)

- **Measured date:** `2026-12-19`
- **Test vantage:** Dinkelsbühl, Bavaria, Germany (`DE`, `AS3320 Deutsche Telekom AG`, `Europe/Berlin`)
- **Browser & automation:** Headless Google Chrome `157.0.8103.78` driven via `playwright-core` (fresh incognito context per homepage, `1440×900` viewport, `en-US` locale)
- **Rule base:** Exact CMP detection, Reject-button, and 28-tracker classifier rules extracted from **Cookie Free Analytics Site Check v1.2.0**, extended with documented multilingual first-layer banner/Reject matching for non-CMP banners.

## 1. Sample Selection (500 Public EU Homepages)

The sample (`data/sites-list.csv`) consists of **500 deduplicated, live-verified public European homepages** across three predefined buckets:

1. **200 EU SaaS (`eu_saas`):** Extracted from the public `european-saas.eu/companies` directory on `2026-12-19`, excluding `cookiefreeanalytics.com` (to avoid self-inclusion bias), non-product domains, and infrastructure/CDN subdomains. The first 200 live-verified unique domains were selected.
2. **150 NL / DE / FR Ecommerce (`ecommerce`):** 50 Netherlands, 50 Germany, and 50 France public retail/ecommerce homepages drawn from public market rankings (Twinkle100 for NL, EHI Top 100 Onlineshops for DE, FEVAD Top E-commerce for FR) and live-verified via HTTPS.
3. **150 EU Digital Agencies (`agency`):** Public European digital, web, and marketing agencies across NL (Dutch Digital Agencies / Emerce 100), DE/AT (BVDW Internetagentur-Ranking), BE, FR, SE, DK, NO, and FI, live-verified via HTTPS.

No domains were fabricated. Every site in `data/sites-list.csv` was probed for live DNS and HTTPS reachability prior to the headless browser crawl.

## 2. Two-Phase Headless Crawl Protocol

Each homepage is visited in a fresh, isolated incognito browser context with bounded concurrency (8 parallel contexts) and a hard 48-second per-site timeout:

### Phase A — Pre-Consent Observation
1. Navigate to the homepage (`domcontentloaded` up to 15 s, `load` up to 6 s) and wait **3.5 seconds** for deferred consent banners and tags to settle.
2. Record all outgoing HTTP/HTTPS requests, third-party hostnames, and browser cookies set before any user interaction.
3. Classify every request URL against Site Check v1.2.0's **28 tracker rules** (`presence` and `beacon` URL patterns):
   - **25 consent-requiring analytics, tag-manager, advertising, and session-replay tools** (`cookieNote: true`), including GA4, Universal Analytics, GTM, Google tag, Google Ads, Campaign Manager, Meta Pixel, LinkedIn Insight, TikTok Pixel, Hotjar, Microsoft Clarity, Microsoft Ads, Pinterest Tag, X Ads, Snap Pixel, Reddit Pixel, Quora Pixel, Matomo, Segment, Mixpanel, PostHog, FullStory, Crazy Egg, HubSpot, and Klaviyo.
   - **3 cookieless analytics tools** (`cookieNote: false`): Plausible, Cloudflare Web Analytics, and Cookie Free Analytics. Headline "tracking before consent" and "tracking after Reject" rates strictly report the **25 consent-requiring trackers**; all tools are preserved in the raw JSONL.
4. Measure **analytics script payload** for every loaded `analytics` and `tag-manager` JavaScript response: both wire transfer size (`Content-Length` or compressed bytes) and deterministic `gzip -9 -n` byte size, compared against Cookie Free Analytics `cf.js` (`1,191 B` `gzip -9 -n`, from `PrestonsCreekCapital/analytics-script-benchmark`).

### Banner & First-Layer Reject Classification
After Phase A settles, the crawler evaluates the live DOM (including Shadow DOM up to depth 3) and cross-origin CMP iframes:
- **Named CMP detection:** Site Check v1.2.0's 11 core CMPs (Cookiebot, OneTrust, CookieYes, Complianz, Osano, Usercentrics, Quantcast Choice, TrustArc, Didomi, CookieFirst, iubenda) plus 6 additional European CMPs (Borlabs, Axeptio, Tarteaucitron, Consentmanager, Cookie-Script, HubSpot Banner).
- **Generic cookie banner detection:** Visible dialog/overlay containers whose text references cookies or consent (`cookie`, `consent`, `toestemming`, `datenschutz`, `confidentialité`, etc.).
- **First-layer Reject vs. no first-layer Reject:** A site is marked `first_layer_reject = true` only if a visible, clickable first-layer Reject control is matched (Site Check CMP Reject selectors with accept-button guard, or explicit multilingual Reject labels such as *"Reject all"*, *"Decline"*, *"Alles weigeren"*, *"Alle ablehnen"*, *"Tout refuser"*, *"Nur notwendige"*, *"Alleen noodzakelijk"*). Sites showing a cookie banner with no visible first-layer Reject control (e.g. accept-only or Reject hidden behind *"Manage settings"*) are recorded as `dark_pattern_no_first_layer_reject = true`.

### Phase B — Post-Reject Observation (10 Seconds)
When a first-layer Reject control is detected:
1. Trigger Reject using Site Check v1.2.0's exact precedence (official CMP Reject API when a visible Reject button is present, otherwise clicking the matched visible Reject element or CMP iframe Reject button).
2. Wait 250 ms for click dispatch, then record all network requests for **10,000 ms** (`10 s`).
3. Classify every post-Reject request against the same 25 consent-requiring tracker rules, distinguishing **any tracker request** from **active beacon/collect endpoints** (`post_tracker_beacons_consent_req`).

## 3. Endpoint Geolocation (IP Location vs. Operator HQ)

Every unique tracker hostname contacted across the 500 sites is resolved to public IPv4 A records via DNS-over-HTTPS (`dns.google/resolve` with our Germany `DE` vantage subnet `edns_client_subnet=80.136.150.0/24`) and geolocated via `api.country.is`. We strictly separate and report two distinct columns:
- **`endpoint_ip_regions`:** The physical IP country/region (`EU`, `US`, `OTHER`) of the edge server reached from Germany. Note that many US-headquartered vendors serve scripts or collect hits through EU CDN edges (e.g. `region1.google-analytics.com`).
- **`operator_hq_regions`:** The corporate headquarters region (`US`, `EU`, `NON-EU`) of the tracker operator.

## 4. Scope, Limitations & Editorial Neutrality

- **Observations only, no legal verdicts:** This dataset records technical network requests, script weights, and UI controls observed in a single headless browser session on `2026-12-19`. It does **not** constitute legal advice, a GDPR compliance audit, or a legal determination for any individual website.
- **Consent Mode / cookieless pings:** Some sites using Google Consent Mode v2 may send cookieless pings to `google-analytics.com/g/collect` after Reject; these are still network contacts to a Google analytics endpoint and are recorded transparently with the exact tracker ID and hostname.
- **Bot/WAF challenges:** A minority of ecommerce and enterprise sites return HTTP 403/503 or bot challenges to headless browsers; these are excluded from the `sites_loaded_ok` denominator and recorded transparently in the CSV.
- **Reproducibility:** Run `npm install && node scripts/crawl.mjs && node scripts/summarize.mjs` from an EU vantage to reproduce the crawl and summary tables.
