#!/usr/bin/env node
/**
 * Summarizes data/2026-12-19-crawl.jsonl, resolves & geolocates all unique
 * tracker hostnames (separating endpoint IP region vs operator HQ region),
 * and writes:
 *   - data/2026-12-19-results.csv
 *   - data/2026-12-19-summary.json
 *   - data/2026-12-19-tracker-endpoints.json
 */
import fs from "node:fs";
import path from "node:path";
import dns from "node:dns/promises";
import { SITE_CHECK_TRACKERS, EU_COUNTRIES, SITE_CHECK_VERSION } from "./site-check-rules.mjs";

const IN_JSONL = path.resolve(process.argv[2] || "data/2026-12-19-crawl.jsonl");
const OUT_CSV = path.resolve("data/2026-12-19-results.csv");
const OUT_SUMMARY = path.resolve("data/2026-12-19-summary.json");
const OUT_ENDPOINTS = path.resolve("data/2026-12-19-tracker-endpoints.json");

const CF_JS_GZIP_BYTES = 1191;
const CF_JS_WIRE_BYTES = 1274;

const TRACKER_BY_ID = new Map(SITE_CHECK_TRACKERS.map(t => [t.id, t]));

function pct(num, den) {
  if (!den) return 0;
  return Number(((num / den) * 100).toFixed(1));
}

function median(nums) {
  const arr = nums.filter(n => Number.isFinite(n) && n > 0).sort((a, b) => a - b);
  if (arr.length === 0) return 0;
  const mid = Math.floor(arr.length / 2);
  return arr.length % 2 === 1 ? arr[mid] : Math.round((arr[mid - 1] + arr[mid]) / 2);
}

function percentile(nums, p) {
  const arr = nums.filter(n => Number.isFinite(n) && n > 0).sort((a, b) => a - b);
  if (arr.length === 0) return 0;
  const idx = Math.min(arr.length - 1, Math.floor((p / 100) * arr.length));
  return arr[idx];
}

function countryToRegion(cc) {
  if (!cc) return "UNKNOWN";
  const c = cc.toUpperCase();
  if (c === "US") return "US";
  if (EU_COUNTRIES.has(c)) return "EU";
  return "OTHER";
}

function csvCell(v) {
  const s = v === null || v === undefined ? "" : String(v);
  if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

async function resolveAndGeolocateHosts(hosts) {
  const hostMap = {};
  const uniqueIps = new Set();

  // Resolve real public A records via DNS-over-HTTPS with our DE vantage ECS subnet (80.136.150.0/24)
  const list = [...hosts].sort();
  for (let i = 0; i < list.length; i += 20) {
    const batch = list.slice(i, i + 20);
    await Promise.all(batch.map(async (h) => {
      try {
        const res = await fetch(
          `https://dns.google/resolve?name=${encodeURIComponent(h)}&type=A&edns_client_subnet=80.136.150.0/24`,
          { headers: { Accept: "application/dns-json" }, signal: AbortSignal.timeout(10000) }
        );
        if (res.ok) {
          const data = await res.json();
          const ans = (data.Answer || []).find(a => a.type === 1 && /^\d+\.\d+\.\d+\.\d+$/.test(a.data));
          const ip = ans ? ans.data : null;
          hostMap[h] = { host: h, ip, ip_country: null, ip_region: "UNKNOWN", org: null };
          if (ip) uniqueIps.add(ip);
          return;
        }
      } catch {}
      hostMap[h] = { host: h, ip: null, ip_country: null, ip_region: "UNKNOWN", org: null };
    }));
  }

  // Geolocate unique public IPs via api.country.is (with ip-api.com batch fallback)
  const ipList = [...uniqueIps];
  const ipGeo = {};
  for (let i = 0; i < ipList.length; i += 20) {
    const chunk = ipList.slice(i, i + 20);
    await Promise.all(chunk.map(async (ip) => {
      try {
        const r = await fetch(`https://api.country.is/${ip}`, { signal: AbortSignal.timeout(8000) });
        if (r.ok) {
          const d = await r.json();
          if (d && d.country) {
            ipGeo[ip] = { country: d.country, region: countryToRegion(d.country), org: null };
            return;
          }
        }
      } catch {}
    }));
  }

  for (const h of Object.keys(hostMap)) {
    const ip = hostMap[h].ip;
    if (ip && ipGeo[ip]) {
      hostMap[h].ip_country = ipGeo[ip].country;
      hostMap[h].ip_region = ipGeo[ip].region;
      hostMap[h].org = ipGeo[ip].org;
    }
  }
  return hostMap;
}

function summarizeGroup(rows, hostGeo) {
  const attempted = rows.length;
  const loaded = rows.filter(r => r.loaded_ok);
  const nLoaded = loaded.length;

  const withBanner = loaded.filter(r => r.banner_detected);
  const withFirstLayerReject = loaded.filter(r => r.first_layer_reject);
  const withDarkPattern = loaded.filter(r => r.dark_pattern_no_first_layer_reject);
  const rejectClicked = loaded.filter(r => r.reject_clicked);

  const preConsentTrackers = loaded.filter(r => r.pre_trackers_consent_req.length > 0);
  const preConsentBeacons = loaded.filter(r => r.pre_tracker_beacons_consent_req.length > 0);
  const preConsentAnyTracker = loaded.filter(r => r.pre_trackers_all.length > 0);

  const postRejectTrackersOfClicked = rejectClicked.filter(r => r.post_trackers_consent_req.length > 0);
  const postRejectBeaconsOfClicked = rejectClicked.filter(r => r.post_tracker_beacons_consent_req.length > 0);

  // Analytics script weight (sites where >=1 analytics/tag-manager script loaded)
  const analyticsGzipVals = loaded.map(r => r.analytics_js_gzip_bytes).filter(n => n > 0);
  const analyticsWireVals = loaded.map(r => r.analytics_js_wire_bytes).filter(n => n > 0);
  const allTrackerGzipVals = loaded.map(r => r.all_tracker_js_gzip_bytes).filter(n => n > 0);

  const medAnalyticsGzip = median(analyticsGzipVals);
  const medAnalyticsWire = median(analyticsWireVals);
  const medAllTrackerGzip = median(allTrackerGzipVals);

  // Endpoint geolocation (among sites contacting consent-requiring trackers)
  let sitesHittingUsHqOperator = 0;
  let sitesHittingEuHqOperatorOnly = 0;
  let sitesHittingUsIpEndpoint = 0;
  let sitesHittingEuIpEndpoint = 0;

  let hostHitsUsIp = 0;
  let hostHitsEuIp = 0;
  let hostHitsOtherIp = 0;

  for (const r of preConsentTrackers) {
    const hqs = new Set(r.pre_trackers_consent_req.map(id => TRACKER_BY_ID.get(id)?.operatorHq || "OTHER"));
    if (hqs.has("US")) sitesHittingUsHqOperator++;
    else if (hqs.has("EU") && !hqs.has("US") && !hqs.has("NON-EU")) sitesHittingEuHqOperatorOnly++;

    const ipRegs = new Set();
    for (const h of r.pre_tracker_hosts_consent_req) {
      const reg = hostGeo[h]?.ip_region || "UNKNOWN";
      ipRegs.add(reg);
      if (reg === "US") hostHitsUsIp++;
      else if (reg === "EU") hostHitsEuIp++;
      else if (reg !== "UNKNOWN") hostHitsOtherIp++;
    }
    if (ipRegs.has("US")) sitesHittingUsIpEndpoint++;
    if (ipRegs.has("EU")) sitesHittingEuIpEndpoint++;
  }

  const totalGeoHostHits = hostHitsUsIp + hostHitsEuIp + hostHitsOtherIp;

  return {
    sites_attempted: attempted,
    sites_loaded_ok: nLoaded,
    load_success_pct: pct(nLoaded, attempted),

    sites_with_banner: withBanner.length,
    pct_with_banner_of_loaded: pct(withBanner.length, nLoaded),

    sites_with_first_layer_reject: withFirstLayerReject.length,
    pct_first_layer_reject_of_banners: pct(withFirstLayerReject.length, withBanner.length),
    pct_first_layer_reject_of_loaded: pct(withFirstLayerReject.length, nLoaded),

    sites_with_dark_pattern_or_no_first_layer_reject: withDarkPattern.length,
    pct_dark_pattern_of_banners: pct(withDarkPattern.length, withBanner.length),

    sites_reject_clicked: rejectClicked.length,

    sites_tracking_before_consent: preConsentTrackers.length,
    pct_tracking_before_consent_of_loaded: pct(preConsentTrackers.length, nLoaded),
    sites_beacon_before_consent: preConsentBeacons.length,
    pct_beacon_before_consent_of_loaded: pct(preConsentBeacons.length, nLoaded),
    sites_any_tracker_including_cookieless_before_consent: preConsentAnyTracker.length,

    sites_tracking_after_reject: postRejectTrackersOfClicked.length,
    pct_tracking_after_reject_of_clicked: pct(postRejectTrackersOfClicked.length, rejectClicked.length),
    pct_tracking_after_reject_of_loaded: pct(postRejectTrackersOfClicked.length, nLoaded),
    sites_beacon_after_reject: postRejectBeaconsOfClicked.length,
    pct_beacon_after_reject_of_clicked: pct(postRejectBeaconsOfClicked.length, rejectClicked.length),

    analytics_js_sites_measured: analyticsGzipVals.length,
    median_analytics_js_gzip_bytes: medAnalyticsGzip,
    p75_analytics_js_gzip_bytes: percentile(analyticsGzipVals, 75),
    median_analytics_js_wire_bytes: medAnalyticsWire,
    median_all_tracker_js_gzip_bytes: medAllTrackerGzip,
    cf_js_gzip_bytes: CF_JS_GZIP_BYTES,
    median_analytics_vs_cf_js_multiple: medAnalyticsGzip > 0 ? Number((medAnalyticsGzip / CF_JS_GZIP_BYTES).toFixed(1)) : 0,

    sites_with_trackers_hitting_us_hq_operator: sitesHittingUsHqOperator,
    pct_tracker_sites_hitting_us_hq_operator: pct(sitesHittingUsHqOperator, preConsentTrackers.length),
    sites_with_trackers_hitting_eu_hq_operator_only: sitesHittingEuHqOperatorOnly,
    sites_with_trackers_hitting_us_ip_endpoint: sitesHittingUsIpEndpoint,
    pct_tracker_sites_hitting_us_ip_endpoint: pct(sitesHittingUsIpEndpoint, preConsentTrackers.length),
    sites_with_trackers_hitting_eu_ip_endpoint: sitesHittingEuIpEndpoint,
    pct_tracker_sites_hitting_eu_ip_endpoint: pct(sitesHittingEuIpEndpoint, preConsentTrackers.length),
    tracker_host_hits_us_ip_pct: pct(hostHitsUsIp, totalGeoHostHits),
    tracker_host_hits_eu_ip_pct: pct(hostHitsEuIp, totalGeoHostHits),
  };
}

function topCounts(rows, field) {
  const map = new Map();
  for (const r of rows) {
    for (const v of (r[field] || [])) {
      map.set(v, (map.get(v) || 0) + 1);
    }
  }
  return [...map.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id, count]) => ({ id, count }));
}

async function main() {
  const rawLines = fs.readFileSync(IN_JSONL, "utf8").trim().split(/\r?\n/).filter(Boolean);
  const byDomain = new Map();
  for (const line of rawLines) {
    const obj = JSON.parse(line);
    byDomain.set(obj.domain, obj);
  }
  const rows = [...byDomain.values()].sort((a, b) => a.rank - b.rank);
  console.log("Loaded", rows.length, "unique crawled sites from", IN_JSONL);

  const uniqueTrackerHosts = new Set();
  for (const r of rows) {
    for (const h of r.pre_tracker_hosts_all || []) uniqueTrackerHosts.add(h);
    for (const h of r.post_tracker_hosts_all || []) uniqueTrackerHosts.add(h);
  }
  console.log("Resolving & geolocating", uniqueTrackerHosts.size, "unique tracker hostnames...");
  const hostGeo = await resolveAndGeolocateHosts(uniqueTrackerHosts);
  fs.writeFileSync(OUT_ENDPOINTS, JSON.stringify(hostGeo, null, 2) + "\n", "utf8");

  const loaded = rows.filter(r => r.loaded_ok);
  const summary = {
    study: "Tracking after Reject: 500 EU homepages, 2027",
    measured_date: "2026-12-19",
    vantage: {
      city: "Dinkelsbühl",
      region: "Bavaria",
      country: "DE",
      asn: "AS3320 Deutsche Telekom AG",
      timezone: "Europe/Berlin",
    },
    runtime: {
      browser: "Google Chrome 157.0.8103.78 (headless)",
      automation: "playwright-core",
      site_check_rules_version: SITE_CHECK_VERSION,
      post_reject_window_ms: 10000,
    },
    cf_js_reference: {
      gzip_9_n_bytes: CF_JS_GZIP_BYTES,
      wire_bytes: CF_JS_WIRE_BYTES,
      source: "https://github.com/PrestonsCreekCapital/analytics-script-benchmark",
    },
    overall: summarizeGroup(rows, hostGeo),
    by_bucket: {
      eu_saas: summarizeGroup(rows.filter(r => r.bucket === "eu_saas"), hostGeo),
      ecommerce: summarizeGroup(rows.filter(r => r.bucket === "ecommerce"), hostGeo),
      agency: summarizeGroup(rows.filter(r => r.bucket === "agency"), hostGeo),
    },
    by_ecommerce_country: {
      NL: summarizeGroup(rows.filter(r => r.bucket === "ecommerce" && r.country === "NL"), hostGeo),
      DE: summarizeGroup(rows.filter(r => r.bucket === "ecommerce" && r.country === "DE"), hostGeo),
      FR: summarizeGroup(rows.filter(r => r.bucket === "ecommerce" && r.country === "FR"), hostGeo),
    },
    top_cmps: topCounts(loaded, "detected_cmps").slice(0, 15),
    top_pre_consent_trackers: topCounts(loaded, "pre_trackers_consent_req").slice(0, 15),
    top_post_reject_trackers: topCounts(loaded.filter(r => r.reject_clicked), "post_trackers_consent_req").slice(0, 15),
    unique_tracker_hosts_geolocated: Object.keys(hostGeo).length,
  };

  fs.writeFileSync(OUT_SUMMARY, JSON.stringify(summary, null, 2) + "\n", "utf8");

  // Write flat CSV
  const headers = [
    "rank","domain","url","bucket","country","source","loaded_ok","http_status","final_url","error",
    "detected_cmps","banner_detected","first_layer_reject","dark_pattern_no_first_layer_reject",
    "reject_source","reject_button_text","reject_clicked","reject_how",
    "pre_requests_total","pre_third_party_hosts_count","pre_cookies_count",
    "pre_trackers_consent_req","pre_tracker_beacons_consent_req","pre_tracker_requests_consent_req",
    "pre_tracker_hosts_consent_req","endpoint_ip_regions","operator_hq_regions",
    "analytics_js_wire_bytes","analytics_js_gzip_bytes","all_tracker_js_gzip_bytes",
    "post_requests_total","post_cookies_count",
    "post_trackers_consent_req","post_tracker_beacons_consent_req","post_tracker_requests_consent_req",
    "post_tracker_hosts_consent_req"
  ];
  const csvLines = [headers.join(",")];
  for (const r of rows) {
    const ipRegs = [...new Set((r.pre_tracker_hosts_consent_req || []).map(h => hostGeo[h]?.ip_region || "UNKNOWN"))].sort();
    const hqRegs = [...new Set((r.pre_trackers_consent_req || []).map(id => TRACKER_BY_ID.get(id)?.operatorHq || "OTHER"))].sort();
    const vals = [
      r.rank, r.domain, r.url, r.bucket, r.country, r.source, r.loaded_ok, r.http_status, r.final_url, r.error,
      (r.detected_cmps || []).join(";"), r.banner_detected, r.first_layer_reject, r.dark_pattern_no_first_layer_reject,
      r.reject_source, r.reject_button_text, r.reject_clicked, r.reject_how,
      r.pre_requests_total, r.pre_third_party_hosts_count, r.pre_cookies_count,
      (r.pre_trackers_consent_req || []).join(";"), (r.pre_tracker_beacons_consent_req || []).join(";"), r.pre_tracker_requests_consent_req,
      (r.pre_tracker_hosts_consent_req || []).join(";"), ipRegs.join(";"), hqRegs.join(";"),
      r.analytics_js_wire_bytes, r.analytics_js_gzip_bytes, r.all_tracker_js_gzip_bytes,
      r.post_requests_total, r.post_cookies_count,
      (r.post_trackers_consent_req || []).join(";"), (r.post_tracker_beacons_consent_req || []).join(";"), r.post_tracker_requests_consent_req,
      (r.post_tracker_hosts_consent_req || []).join(";")
    ];
    csvLines.push(vals.map(csvCell).join(","));
  }
  fs.writeFileSync(OUT_CSV, csvLines.join("\n") + "\n", "utf8");

  console.log("Wrote:", OUT_CSV, OUT_SUMMARY, OUT_ENDPOINTS);
  console.log("\n=== OVERALL HEADLINE ===");
  console.log(JSON.stringify(summary.overall, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
