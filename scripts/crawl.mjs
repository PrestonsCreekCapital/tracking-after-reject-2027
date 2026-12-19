#!/usr/bin/env node
/**
 * Study 1 ("Tracking after Reject: 500 EU homepages, 2027")
 * Headless Chromium crawler reusing Site Check v1.2.0 CMP, Reject-button,
 * and 28-tracker detection rules.
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { chromium } from "playwright-core";
import {
  classifyRequestUrl,
  IN_PAGE_BANNER_EVAL,
  IN_PAGE_CLICK_REJECT,
  SITE_CHECK_VERSION,
} from "./site-check-rules.mjs";

const CHROME_PATH = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const SITES_CSV = path.resolve("data/sites-list.csv");

function parseArgs(argv) {
  const args = {
    concurrency: 8,
    limit: 0,
    resume: false,
    out: path.resolve("data/2026-12-19-crawl.jsonl"),
    sampleMix: false,
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--concurrency") args.concurrency = Number(argv[++i]) || 8;
    else if (a === "--limit") args.limit = Number(argv[++i]) || 0;
    else if (a === "--resume") args.resume = true;
    else if (a === "--out") args.out = path.resolve(argv[++i]);
    else if (a === "--sample-mix") args.sampleMix = true;
  }
  return args;
}

function readSitesCsv(filePath) {
  const lines = fs.readFileSync(filePath, "utf8").trim().split(/\r?\n/);
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const [rank, domain, url, bucket, country, source] = lines[i].split(",");
    if (!domain) continue;
    rows.push({ rank: Number(rank), domain, url, bucket, country, source });
  }
  return rows;
}

function gzip9nLength(buf) {
  const gz = zlib.gzipSync(buf, { level: 9 });
  // Zero mtime (bytes 4..7) & OS byte (byte 9) just like gzip -9 -n (length identical)
  return gz.length;
}

function rootDomain(host) {
  const parts = host.toLowerCase().replace(/^www\./, "").split(".");
  if (parts.length <= 2) return parts.join(".");
  const last2 = parts.slice(-2).join(".");
  if (/^(co\.uk|org\.uk|com\.au|co\.nl)$/.test(last2) && parts.length >= 3) {
    return parts.slice(-3).join(".");
  }
  return last2;
}

function safeHost(u) {
  try {
    return new URL(u).hostname.toLowerCase();
  } catch {
    return null;
  }
}

async function detectAndClickIframeReject(page) {
  // Some EU CMPs (Sourcepoint, Didomi, TrustArc, Quantcast) render banners in cross-origin iframes
  const rejectRe = /^\s*(reject all|decline all|deny all|refuse all|only necessary|essential only|continue without accepting|alles weigeren|weigeren|alleen noodzakelijk|alle ablehnen|ablehnen|nur notwendige|nur essenzielle|tout refuser|refuser tout|continuer sans accepter)\s*$/i;
  for (const frame of page.frames()) {
    if (frame === page.mainFrame()) continue;
    const fUrl = frame.url() || "";
    if (!/consent|privacy|cookie|cmp|sourcepoint|sp-prod|trustarc|didomi|quantcast|usercentrics|onetrust|cookiebot/i.test(fUrl)) {
      continue;
    }
    try {
      const res = await frame.evaluate((reSrc) => {
        const re = new RegExp(reSrc, "i");
        const btns = Array.from(document.querySelectorAll("button, a, [role='button']"));
        for (const b of btns) {
          const txt = (b.innerText || b.textContent || "").replace(/\s+/g, " ").trim();
          if (!txt || txt.length > 50) continue;
          const r = b.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          if (re.test(txt)) {
            b.click();
            return { found: true, clicked: true, text: txt, frameUrl: location.href };
          }
        }
        return { found: false, clicked: false, hasDialog: document.body && document.body.innerText.length > 30 };
      }, rejectRe.source);
      if (res.clicked) return res;
    } catch {}
  }
  return { found: false, clicked: false };
}

async function crawlOneSite(browser, site) {
  const startedAt = Date.now();
  const siteRoot = rootDomain(site.domain);
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: "en-US",
    userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.8103.78 Safari/537.36",
    ignoreHTTPSErrors: true,
  });

  const page = await context.newPage();
  let phase = "pre";

  const state = {
    preRequestsTotal: 0,
    preThirdPartyHosts: new Set(),
    preTrackersAll: new Set(),
    preTrackersConsentReq: new Set(),
    preTrackerBeaconsConsentReq: new Set(),
    preTrackerReqConsentReq: 0,
    preTrackerHostsConsentReq: new Set(),
    preTrackerHostsAll: new Set(),

    postRequestsTotal: 0,
    postTrackersAll: new Set(),
    postTrackersConsentReq: new Set(),
    postTrackerBeaconsConsentReq: new Set(),
    postTrackerReqConsentReq: 0,
    postTrackerHostsConsentReq: new Set(),
    postTrackerHostsAll: new Set(),

    analyticsJsSeen: new Set(),
    analyticsJsWireBytes: 0,
    analyticsJsGzipBytes: 0,
    analyticsJsFilesCount: 0,

    allTrackerJsSeen: new Set(),
    allTrackerJsWireBytes: 0,
    allTrackerJsGzipBytes: 0,
  };

  page.on("request", (req) => {
    const u = req.url();
    if (!u.startsWith("http")) return;
    const h = safeHost(u);
    const matches = classifyRequestUrl(u);

    if (phase === "pre") {
      state.preRequestsTotal++;
      if (h && rootDomain(h) !== siteRoot) state.preThirdPartyHosts.add(h);
      let anyConsentReq = false;
      for (const m of matches) {
        state.preTrackersAll.add(m.id);
        if (h) state.preTrackerHostsAll.add(h);
        if (m.cookieNote) {
          anyConsentReq = true;
          state.preTrackersConsentReq.add(m.id);
          if (m.isBeacon) state.preTrackerBeaconsConsentReq.add(m.id);
          if (h) state.preTrackerHostsConsentReq.add(h);
        }
      }
      if (anyConsentReq) state.preTrackerReqConsentReq++;
    } else if (phase === "post") {
      state.postRequestsTotal++;
      let anyConsentReq = false;
      for (const m of matches) {
        state.postTrackersAll.add(m.id);
        if (h) state.postTrackerHostsAll.add(h);
        if (m.cookieNote) {
          anyConsentReq = true;
          state.postTrackersConsentReq.add(m.id);
          if (m.isBeacon) state.postTrackerBeaconsConsentReq.add(m.id);
          if (h) state.postTrackerHostsConsentReq.add(h);
        }
      }
      if (anyConsentReq) state.postTrackerReqConsentReq++;
    }
  });

  // Measure analytics & tracker script sizes (wire & gzip -9 -n) on responses
  const sizePromises = [];
  page.on("response", (res) => {
    if (phase !== "pre") return;
    const u = res.url();
    if (!u.startsWith("http")) return;
    const matches = classifyRequestUrl(u);
    if (matches.length === 0) return;

    const reqType = res.request().resourceType();
    const ct = (res.headers()["content-type"] || "").toLowerCase();
    const isScript = reqType === "script" || ct.includes("javascript") || /\.js(?:[?#]|$)/i.test(u) || /\/gtag\/js|\/gtm\.js/i.test(u);
    if (!isScript) return;

    const isAnalyticsOrTm = matches.some(m => m.category === "analytics" || m.category === "tag-manager");
    const dedupeKey = u.split("#")[0];

    const p = (async () => {
      try {
        const status = res.status();
        if (status < 200 || status >= 300) return;
        const buf = await res.body();
        if (!buf || buf.length === 0) return;
        const gzLen = gzip9nLength(buf);
        const clHeader = Number(res.headers()["content-length"] || 0);
        const wireLen = clHeader > 0 ? clHeader : gzLen;

        if (!state.allTrackerJsSeen.has(dedupeKey)) {
          state.allTrackerJsSeen.add(dedupeKey);
          state.allTrackerJsWireBytes += wireLen;
          state.allTrackerJsGzipBytes += gzLen;
        }
        if (isAnalyticsOrTm && !state.analyticsJsSeen.has(dedupeKey)) {
          state.analyticsJsSeen.add(dedupeKey);
          state.analyticsJsWireBytes += wireLen;
          state.analyticsJsGzipBytes += gzLen;
          state.analyticsJsFilesCount++;
        }
      } catch {}
    })();
    sizePromises.push(p);
  });

  let httpStatus = 0;
  let finalUrl = site.url;
  let loadedOk = false;
  let errorMsg = "";
  let bannerEval = {
    detectedCmps: [],
    siteCheckCmps: [],
    bannerVisible: false,
    genericBannerHasAccept: false,
    matchedReject: null,
    tcfApi: false,
  };
  let preCookiesCount = 0;
  let postCookiesCount = 0;
  let rejectClicked = false;
  let rejectHow = "";
  let firstLayerReject = false;
  let rejectSource = "";
  let rejectButtonText = "";

  try {
    const resp = await page.goto(site.url, { waitUntil: "domcontentloaded", timeout: 15000 });
    httpStatus = resp ? resp.status() : 0;
    finalUrl = page.url();
    // Wait for load up to 6s, then 3.5s settle for banners & deferred trackers
    await page.waitForLoadState("load", { timeout: 6000 }).catch(() => {});
    await page.waitForTimeout(3500);
    await Promise.allSettled(sizePromises);

    loadedOk = httpStatus >= 200 && httpStatus < 400;
    if (!loadedOk) {
      // Check if page actually rendered meaningful content even if status was 403/503 challenge
      const bodyLen = await page.evaluate(() => (document.body?.innerText || "").trim().length).catch(() => 0);
      if (httpStatus === 0 && bodyLen > 100) loadedOk = true;
    }

    const preCookies = await context.cookies().catch(() => []);
    preCookiesCount = preCookies.length;

    if (loadedOk) {
      bannerEval = await page.evaluate(IN_PAGE_BANNER_EVAL).catch(() => bannerEval);

      if (bannerEval.matchedReject) {
        firstLayerReject = true;
        rejectSource = bannerEval.matchedReject.source;
        rejectButtonText = bannerEval.matchedReject.text || "";

        // Switch to post-reject phase right before click + 250ms settle
        phase = "clicking";
        const clickRes = await page.evaluate(IN_PAGE_CLICK_REJECT, bannerEval.matchedReject).catch(() => ({ clicked: false, how: null }));
        if (clickRes.clicked) {
          rejectClicked = true;
          rejectHow = clickRes.how || "";
          await page.waitForTimeout(250);
          phase = "post";
          await page.waitForTimeout(10000);
        }
      } else {
        // Check cross-origin CMP iframes for first-layer Reject button
        phase = "clicking";
        const iframeRes = await detectAndClickIframeReject(page);
        if (iframeRes.clicked) {
          bannerEval.bannerVisible = true;
          firstLayerReject = true;
          rejectSource = "cmp-iframe-text";
          rejectButtonText = (iframeRes.text || "").slice(0, 80);
          rejectClicked = true;
          rejectHow = "iframe-click";
          await page.waitForTimeout(250);
          phase = "post";
          await page.waitForTimeout(10000);
        }
      }

      const postCookies = await context.cookies().catch(() => []);
      postCookiesCount = postCookies.length;
    }
  } catch (err) {
    errorMsg = String(err?.message || err).replace(/\s+/g, " ").slice(0, 200);
  } finally {
    await context.close().catch(() => {});
  }

  const bannerDetected = Boolean(bannerEval.bannerVisible || bannerEval.detectedCmps.length > 0);
  const darkPatternNoFirstLayerReject = Boolean(bannerDetected && !firstLayerReject);

  return {
    rank: site.rank,
    domain: site.domain,
    url: site.url,
    bucket: site.bucket,
    country: site.country,
    source: site.source,
    crawled_at: new Date().toISOString(),
    site_check_rules_version: SITE_CHECK_VERSION,
    loaded_ok: loadedOk,
    http_status: httpStatus,
    final_url: finalUrl,
    error: errorMsg,
    duration_ms: Date.now() - startedAt,

    detected_cmps: bannerEval.detectedCmps,
    site_check_cmps: bannerEval.siteCheckCmps,
    tcf_api: Boolean(bannerEval.tcfApi),
    banner_detected: bannerDetected,
    banner_visible: Boolean(bannerEval.bannerVisible),
    first_layer_reject: firstLayerReject,
    dark_pattern_no_first_layer_reject: darkPatternNoFirstLayerReject,
    reject_source: rejectSource,
    reject_button_text: rejectButtonText,
    reject_clicked: rejectClicked,
    reject_how: rejectHow,

    pre_requests_total: state.preRequestsTotal,
    pre_third_party_hosts_count: state.preThirdPartyHosts.size,
    pre_trackers_all: [...state.preTrackersAll],
    pre_trackers_consent_req: [...state.preTrackersConsentReq],
    pre_tracker_beacons_consent_req: [...state.preTrackerBeaconsConsentReq],
    pre_tracker_requests_consent_req: state.preTrackerReqConsentReq,
    pre_tracker_hosts_consent_req: [...state.preTrackerHostsConsentReq],
    pre_tracker_hosts_all: [...state.preTrackerHostsAll],
    pre_cookies_count: preCookiesCount,

    analytics_js_wire_bytes: state.analyticsJsWireBytes,
    analytics_js_gzip_bytes: state.analyticsJsGzipBytes,
    analytics_js_files_count: state.analyticsJsFilesCount,
    all_tracker_js_wire_bytes: state.allTrackerJsWireBytes,
    all_tracker_js_gzip_bytes: state.allTrackerJsGzipBytes,

    post_requests_total: state.postRequestsTotal,
    post_trackers_all: [...state.postTrackersAll],
    post_trackers_consent_req: [...state.postTrackersConsentReq],
    post_tracker_beacons_consent_req: [...state.postTrackerBeaconsConsentReq],
    post_tracker_requests_consent_req: state.postTrackerReqConsentReq,
    post_tracker_hosts_consent_req: [...state.postTrackerHostsConsentReq],
    post_tracker_hosts_all: [...state.postTrackerHostsAll],
    post_cookies_count: postCookiesCount,
  };
}

async function crawlWithHardTimeout(browser, site, ms = 48000) {
  let timer;
  try {
    return await Promise.race([
      crawlOneSite(browser, site),
      new Promise((resolve) => {
        timer = setTimeout(() => {
          resolve({
            rank: site.rank,
            domain: site.domain,
            url: site.url,
            bucket: site.bucket,
            country: site.country,
            source: site.source,
            crawled_at: new Date().toISOString(),
            site_check_rules_version: SITE_CHECK_VERSION,
            loaded_ok: false,
            http_status: 0,
            final_url: site.url,
            error: "hard-timeout-" + ms + "ms",
            duration_ms: ms,
            detected_cmps: [],
            site_check_cmps: [],
            tcf_api: false,
            banner_detected: false,
            banner_visible: false,
            first_layer_reject: false,
            dark_pattern_no_first_layer_reject: false,
            reject_source: "",
            reject_button_text: "",
            reject_clicked: false,
            reject_how: "",
            pre_requests_total: 0,
            pre_third_party_hosts_count: 0,
            pre_trackers_all: [],
            pre_trackers_consent_req: [],
            pre_tracker_beacons_consent_req: [],
            pre_tracker_requests_consent_req: 0,
            pre_tracker_hosts_consent_req: [],
            pre_tracker_hosts_all: [],
            pre_cookies_count: 0,
            analytics_js_wire_bytes: 0,
            analytics_js_gzip_bytes: 0,
            analytics_js_files_count: 0,
            all_tracker_js_wire_bytes: 0,
            all_tracker_js_gzip_bytes: 0,
            post_requests_total: 0,
            post_trackers_all: [],
            post_trackers_consent_req: [],
            post_tracker_beacons_consent_req: [],
            post_tracker_requests_consent_req: 0,
            post_tracker_hosts_consent_req: [],
            post_tracker_hosts_all: [],
            post_cookies_count: 0,
          });
        }, ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  const args = parseArgs(process.argv);
  let sites = readSitesCsv(SITES_CSV);

  if (args.sampleMix && args.limit > 0) {
    const per = Math.ceil(args.limit / 3);
    sites = [
      ...sites.filter(s => s.bucket === "eu_saas").slice(0, per),
      ...sites.filter(s => s.bucket === "ecommerce").slice(0, per),
      ...sites.filter(s => s.bucket === "agency").slice(0, per),
    ].slice(0, args.limit);
  } else if (args.limit > 0) {
    sites = sites.slice(0, args.limit);
  }

  const doneDomains = new Set();
  if (args.resume && fs.existsSync(args.out)) {
    const existing = fs.readFileSync(args.out, "utf8").trim().split(/\r?\n/).filter(Boolean);
    for (const line of existing) {
      try {
        const obj = JSON.parse(line);
        if (obj.domain) doneDomains.add(obj.domain);
      } catch {}
    }
    console.log("Resuming: skipping", doneDomains.size, "already crawled domains.");
  } else {
    fs.writeFileSync(args.out, "", "utf8");
  }

  const queue = sites.filter(s => !doneDomains.has(s.domain));
  console.log(`Starting crawl: ${queue.length} sites (concurrency=${args.concurrency}, out=${args.out})`);

  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-blink-features=AutomationControlled",
      "--disable-gpu",
    ],
  });

  let idx = 0;
  let completed = 0;
  let okCount = 0;
  let bannerCount = 0;
  let rejectClickedCount = 0;
  let preTrackerCount = 0;
  let postTrackerCount = 0;
  const t0 = Date.now();

  async function worker() {
    while (idx < queue.length) {
      const site = queue[idx++];
      const res = await crawlWithHardTimeout(browser, site, 48000);
      fs.appendFileSync(args.out, JSON.stringify(res) + "\n", "utf8");
      completed++;
      if (res.loaded_ok) okCount++;
      if (res.banner_detected) bannerCount++;
      if (res.reject_clicked) rejectClickedCount++;
      if (res.pre_trackers_consent_req.length > 0) preTrackerCount++;
      if (res.post_trackers_consent_req.length > 0) postTrackerCount++;

      if (completed % 10 === 0 || completed === queue.length) {
        const elapsedSec = ((Date.now() - t0) / 1000).toFixed(1);
        console.log(
          `[${completed}/${queue.length}] ${elapsedSec}s | ok=${okCount} banner=${bannerCount} reject=${rejectClickedCount} preTrk=${preTrackerCount} postTrk=${postTrackerCount}`
        );
      }
    }
  }

  try {
    await Promise.all(Array.from({ length: args.concurrency }, worker));
  } finally {
    await browser.close().catch(() => {});
  }

  console.log("Crawl complete in " + ((Date.now() - t0) / 1000).toFixed(1) + "s.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
