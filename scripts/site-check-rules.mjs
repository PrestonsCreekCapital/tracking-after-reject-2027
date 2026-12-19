/**
 * Exact CMP detection, Reject-button, and Tracker classification rules
 * extracted from Cookie Free Analytics Site Check v1.2.0, plus documented
 * multilingual first-layer banner/Reject extensions for non-CMP banners.
 */

export const SITE_CHECK_VERSION = "1.2.0";

// 28 tracker definitions directly from Site Check v1.2.0
export const SITE_CHECK_TRACKERS = [
  {
    id: "gtm", name: "Google Tag Manager", category: "tag-manager", cookieNote: true, operatorHq: "US",
    presence: [/googletagmanager\.com\/gtm\.js/i, /googletagmanager\.com\/gtm\/js/i, /googletagmanager\.com\/ns\.html/i],
    beacon: [/googletagmanager\.com\/gtm\.js/i, /googletagmanager\.com\/gtm\/js/i],
  },
  {
    id: "ga4", name: "Google Analytics 4", category: "analytics", cookieNote: true, operatorHq: "US",
    presence: [/googletagmanager\.com\/gtag\/js\?[^#]*\bid=G-/i, /google-analytics\.com\/g\/collect/i, /analytics\.google\.com\/g\/collect/i],
    beacon: [/google-analytics\.com\/g\/collect/i, /analytics\.google\.com\/g\/collect/i, /[?&]tid=G-[A-Z0-9]+/i],
  },
  {
    id: "ua", name: "Universal Analytics", category: "analytics", cookieNote: true, operatorHq: "US",
    presence: [/google-analytics\.com\/analytics\.js/i, /google-analytics\.com\/ga\.js/i, /google-analytics\.com\/(?:r\/|j\/)?collect(?:\?|$)/i],
    beacon: [/google-analytics\.com\/(?:r\/|j\/)?collect(?:\?|$)/i],
  },
  {
    id: "google-ads", name: "Google Ads", category: "ads", cookieNote: true, operatorHq: "US",
    presence: [/googletagmanager\.com\/gtag\/js\?[^#]*\bid=AW-/i, /googleadservices\.com/i, /googleads\.g\.doubleclick\.net/i, /googlesyndication\.com\/pagead/i, /pagead\/viewthroughconversion/i],
    beacon: [/googleadservices\.com/i, /googleads\.g\.doubleclick\.net/i, /googlesyndication\.com\/pagead/i, /pagead\/viewthroughconversion/i, /[?&]tid=AW-\d+/i],
  },
  {
    id: "google-tag", name: "Google tag", category: "tag-manager", cookieNote: true, operatorHq: "US",
    presence: [/googletagmanager\.com\/gtag\/js\?[^#]*\bid=GT-/i],
    beacon: [/googletagmanager\.com\/gtag\/js\?[^#]*\bid=GT-/i, /[?&]tid=GT-[A-Z0-9]+/i],
  },
  {
    id: "campaign-manager", name: "Campaign Manager", category: "ads", cookieNote: true, operatorHq: "US",
    presence: [/googletagmanager\.com\/gtag\/js\?[^#]*\bid=DC-/i, /fls\.doubleclick\.net/i],
    beacon: [/[?&]tid=DC-\d+/i, /fls\.doubleclick\.net/i],
  },
  {
    id: "meta-pixel", name: "Meta Pixel", category: "ads", cookieNote: true, operatorHq: "US",
    presence: [/connect\.facebook\.net\/[^#]*fbevents\.js/i, /facebook\.com\/tr(?:\/|\?|$)/i],
    beacon: [/facebook\.com\/tr(?:\/|\?|$)/i],
  },
  {
    id: "linkedin", name: "LinkedIn Insight", category: "ads", cookieNote: true, operatorHq: "US",
    presence: [/snap\.licdn\.com/i, /px\.ads\.linkedin\.com/i, /linkedin\.com\/px/i],
    beacon: [/px\.ads\.linkedin\.com/i, /linkedin\.com\/px/i],
  },
  {
    id: "tiktok", name: "TikTok Pixel", category: "ads", cookieNote: true, operatorHq: "NON-EU",
    presence: [/analytics\.tiktok\.com/i],
    beacon: [/analytics\.tiktok\.com\/api\//i],
  },
  {
    id: "hotjar", name: "Hotjar", category: "session-replay", cookieNote: true, operatorHq: "EU",
    presence: [/static\.hotjar\.com/i, /script\.hotjar\.com/i, /hotjar-\d+\.js/i],
    beacon: [/in\.hotjar\.com/i, /vc\.hotjar\.io/i, /insights\.hotjar\.com/i],
  },
  {
    id: "clarity", name: "Microsoft Clarity", category: "session-replay", cookieNote: true, operatorHq: "US",
    presence: [/clarity\.ms\/tag\//i, /clarity\.ms\/s\//i, /scripts\.clarity\.ms/i],
    beacon: [/clarity\.ms\/collect/i, /\/\/[a-z]\.clarity\.ms/i],
  },
  {
    id: "bing-uet", name: "Microsoft Ads", category: "ads", cookieNote: true, operatorHq: "US",
    presence: [/bat\.bing\.com/i],
    beacon: [/bat\.bing\.com/i],
  },
  {
    id: "pinterest", name: "Pinterest Tag", category: "ads", cookieNote: true, operatorHq: "US",
    presence: [/s\.pinimg\.com\/ct\//i, /ct\.pinterest\.com/i],
    beacon: [/ct\.pinterest\.com/i],
  },
  {
    id: "x-ads", name: "X Ads", category: "ads", cookieNote: true, operatorHq: "US",
    presence: [/static\.ads-twitter\.com/i, /t\.co\/i\/adsct/i, /analytics\.twitter\.com/i],
    beacon: [/t\.co\/i\/adsct/i, /analytics\.twitter\.com/i],
  },
  {
    id: "snap", name: "Snap Pixel", category: "ads", cookieNote: true, operatorHq: "US",
    presence: [/sc-static\.net\/scevent/i, /tr\.snapchat\.com/i],
    beacon: [/tr\.snapchat\.com/i],
  },
  {
    id: "reddit", name: "Reddit Pixel", category: "ads", cookieNote: true, operatorHq: "US",
    presence: [/redditstatic\.com\/ads/i, /alb\.reddit\.com/i],
    beacon: [/alb\.reddit\.com/i],
  },
  {
    id: "quora", name: "Quora Pixel", category: "ads", cookieNote: true, operatorHq: "US",
    presence: [/a\.quora\.com\/qevents/i, /q\.quora\.com/i],
    beacon: [/q\.quora\.com/i],
  },
  {
    id: "matomo", name: "Matomo", category: "analytics", cookieNote: true, operatorHq: "NON-EU",
    presence: [/matomo\.js/i, /piwik\.js/i, /matomo\.php/i, /piwik\.php/i],
    beacon: [/matomo\.php/i, /piwik\.php/i],
  },
  {
    id: "plausible", name: "Plausible", category: "analytics", cookieNote: false, operatorHq: "EU",
    presence: [/plausible\.io\/js\//i, /plausible\.io\/api\/event/i],
    beacon: [/plausible\.io\/api\/event/i],
  },
  {
    id: "cloudflare-analytics", name: "Cloudflare Web Analytics", category: "analytics", cookieNote: false, operatorHq: "US",
    presence: [/cloudflareinsights\.com/i],
    beacon: [/cloudflareinsights\.com\/cdn-cgi\//i],
  },
  {
    id: "segment", name: "Segment", category: "analytics", cookieNote: true, operatorHq: "US",
    presence: [/cdn\.segment\.com/i, /api\.segment\.io/i],
    beacon: [/api\.segment\.io/i],
  },
  {
    id: "mixpanel", name: "Mixpanel", category: "analytics", cookieNote: true, operatorHq: "US",
    presence: [/cdn\.mxpnl\.com/i, /api(?:-js)?\.mixpanel\.com/i],
    beacon: [/api(?:-js)?\.mixpanel\.com/i],
  },
  {
    id: "posthog", name: "PostHog", category: "analytics", cookieNote: true, operatorHq: "US",
    presence: [/posthog\.com/i],
    beacon: [/posthog\.com\/(?:e|i|batch|capture|decide)\b/i, /i\.posthog\.com/i],
  },
  {
    id: "fullstory", name: "FullStory", category: "session-replay", cookieNote: true, operatorHq: "US",
    presence: [/fullstory\.com\/s\/fs\.js/i, /edge\.fullstory\.com/i, /rs\.fullstory\.com/i],
    beacon: [/rs\.fullstory\.com/i],
  },
  {
    id: "crazyegg", name: "Crazy Egg", category: "session-replay", cookieNote: true, operatorHq: "US",
    presence: [/script\.crazyegg\.com/i],
    beacon: [/script\.crazyegg\.com\/pages\//i],
  },
  {
    id: "hubspot", name: "HubSpot", category: "analytics", cookieNote: true, operatorHq: "US",
    presence: [/js\.hs-scripts\.com/i, /js\.hs-analytics\.net/i, /track\.hubspot\.com/i, /js\.hubspot\.com/i],
    beacon: [/track\.hubspot\.com/i, /js\.hs-analytics\.net/i],
  },
  {
    id: "klaviyo", name: "Klaviyo", category: "ads", cookieNote: true, operatorHq: "US",
    presence: [/static\.klaviyo\.com/i, /a\.klaviyo\.com/i],
    beacon: [/a\.klaviyo\.com/i],
  },
  {
    id: "cfa", name: "Cookie Free Analytics", category: "analytics", cookieNote: false, operatorHq: "EU",
    presence: [/cookiefreeanalytics\.com\/cf\.js/i, /cookiefreeanalytics\.com\/api\/collect/i],
    beacon: [/cookiefreeanalytics\.com\/api\/collect/i],
  },
];

export function classifyRequestUrl(url) {
  const matches = [];
  for (const t of SITE_CHECK_TRACKERS) {
    const isPresence = t.presence.some(re => re.test(url));
    const isBeacon = t.beacon.some(re => re.test(url));
    if (isPresence || isBeacon) {
      matches.push({
        id: t.id,
        name: t.name,
        category: t.category,
        cookieNote: t.cookieNote,
        operatorHq: t.operatorHq,
        isPresence,
        isBeacon,
      });
    }
  }
  return matches;
}

export const EU_COUNTRIES = new Set([
  "AT","BE","BG","HR","CY","CZ","DK","EE","FI","FR","DE","GR","HU","IE","IT",
  "LV","LT","LU","MT","NL","PL","PT","RO","SK","SI","ES","SE",
  // EEA + CH
  "NO","IS","LI","CH"
]);

/**
 * In-page evaluation script: detects CMPs, visible cookie banners, and
 * visible first-layer Reject controls using Site Check v1.2.0 rules +
 * documented multilingual generic banner/Reject fallbacks.
 */
export const IN_PAGE_BANNER_EVAL = () => {
  const acceptGuardSelectors = [
    "#onetrust-accept-btn-handler",
    "#accept-recommended-btn-handler",
    "[data-cky-tag='accept-button']",
    ".cmplz-accept",
    ".osano-cm-accept",
    ".iubenda-cs-accept-btn",
    "#didomi-notice-agree-button",
    "#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll",
    "#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowall",
    "#CybotCookiebotDialogBodyButtonAccept",
    "#truste-consent-button",
    "button[data-testid='uc-accept-all-button']",
    "button[data-cookiefirst-action='accept']",
  ].join(",");

  const cmpDefs = [
    {
      id: "cookiebot",
      hosts: [/^(?:consent|consentcdn)\.cookiebot\.(?:com|eu)$/],
      urls: [],
      selectors: ["#CybotCookiebotDialog", "#CookiebotWidget", "script#Cookiebot"],
      rejectSelectors: ["#CybotCookiebotDialogBodyLevelButtonLevelOptinDecline", "#CybotCookiebotDialogBodyButtonDecline"],
      globalCheck: () => typeof window.Cookiebot === "object" && window.Cookiebot !== null,
      hasApi: () => typeof window.Cookiebot?.submitCustomConsent === "function",
    },
    {
      id: "onetrust",
      hosts: [/(^|\.)cookielaw\.org$/, /(^|\.)cookiepro\.com$/, /^geolocation\.onetrust\.com$/, /^privacyportal\.onetrust\.com$/, /^cdn\.onetrust\.com$/, /^optanon\.blob\.core\.windows\.net$/],
      urls: [],
      selectors: ["#onetrust-consent-sdk", "#onetrust-banner-sdk", "#onetrust-pc-sdk"],
      rejectSelectors: ["#onetrust-reject-all-handler"],
      globalCheck: () => Boolean(window.OneTrust || window.Optanon),
      hasApi: () => typeof window.OneTrust?.RejectAll === "function" || typeof window.Optanon?.RejectAll === "function",
    },
    {
      id: "cookieyes",
      hosts: [/^cdn-cookieyes\.com$/, /(^|\.)cookieyes\.com$/],
      urls: [],
      selectors: ["#cookieyes-banner", ".cky-consent-container", "#cky-consent"],
      rejectSelectors: ["[data-cky-tag='reject-button']"],
      globalCheck: () => Boolean(window.cookieyes),
      hasApi: () => false,
    },
    {
      id: "complianz",
      hosts: [],
      urls: [/\/plugins\/complianz-gdpr\//i, /\/plugins\/complianz\//i],
      selectors: ["#cmplz-cookiebanner-container", "#cmplz-cookiebanner", ".cmplz-cookiebanner"],
      rejectSelectors: [".cmplz-deny"],
      globalCheck: () => Boolean(window.complianz),
      hasApi: () => false,
    },
    {
      id: "osano",
      hosts: [/^cmp\.osano\.com$/],
      urls: [],
      selectors: [".osano-cm-window", ".osano-cm-dialog"],
      rejectSelectors: ["button.osano-cm-deny"],
      globalCheck: () => Boolean(window.Osano && "cm" in window.Osano),
      hasApi: () => false,
    },
    {
      id: "usercentrics",
      hosts: [/(^|\.)usercentrics\.eu$/],
      urls: [],
      selectors: ["#usercentrics-root"],
      rejectSelectors: ["button[data-testid='uc-deny-all-button']"],
      globalCheck: () => Boolean(window.UC_UI),
      hasApi: () => typeof window.UC_UI?.denyAllConsents === "function",
    },
    {
      id: "quantcast",
      hosts: [/^quantcast\.mgr\.consensu\.org$/, /^cmp\.quantcast\.com$/],
      urls: [],
      selectors: ["#qc-cmp2-container", ".qc-cmp2-container"],
      rejectSelectors: [".qc-cmp2-summary-buttons button[mode='secondary']"],
      globalCheck: () => false,
      hasApi: () => false,
    },
    {
      id: "trustarc",
      hosts: [/^consent\.trustarc\.com$/, /^consent-pref\.trustarc\.com$/, /^consent\.truste\.com$/],
      urls: [],
      selectors: ["#truste-consent-track", "#truste-consent-content", "#consent_blackbar"],
      rejectSelectors: ["#truste-consent-required"],
      globalCheck: () => Boolean(window.truste),
      hasApi: () => false,
    },
    {
      id: "didomi",
      hosts: [/^sdk\.privacy-center\.org$/],
      urls: [],
      selectors: ["#didomi-host", "#didomi-notice"],
      rejectSelectors: ["#didomi-notice-disagree-button", ".didomi-continue-without-agreeing"],
      globalCheck: () => Boolean(window.Didomi || Array.isArray(window.didomiOnReady)),
      hasApi: () => typeof window.Didomi?.setUserDisagreeToAll === "function",
    },
    {
      id: "cookiefirst",
      hosts: [/^consent\.cookiefirst\.com$/, /^cdn\.cookiefirst\.com$/, /^app\.cookiefirst\.com$/],
      urls: [],
      selectors: [".cookiefirst-root", "#cookiefirst-root"],
      rejectSelectors: [
        '.cookiefirst-root button[data-cookiefirst-action="reject"]',
        '#cookiefirst-root button[data-cookiefirst-action="reject"]',
        'button[data-cookiefirst-action="reject"]',
      ],
      globalCheck: () => Boolean(window.CookieFirst),
      hasApi: () => typeof window.CookieFirst?.declineAllCategories === "function",
    },
    {
      id: "iubenda",
      hosts: [],
      urls: [/cdn\.iubenda\.com\/cs\//i],
      selectors: ["#iubenda-cs-banner", ".iubenda-cs-container"],
      rejectSelectors: [".iubenda-cs-reject-btn"],
      globalCheck: () => Boolean(window._iub && "cs" in window._iub),
      hasApi: () => false,
    },
    // Additional common EU CMPs (tagged separately as extended)
    {
      id: "borlabs",
      hosts: [],
      urls: [/borlabs-cookie/i],
      selectors: ["#BorlabsCookieBox", ".BorlabsCookie"],
      rejectSelectors: ["a[data-cookie-refuse]", "._brlbs-refuse-btn", "button.brlbs-cmpnt-btn-reject"],
      globalCheck: () => Boolean(window.BorlabsCookie),
      hasApi: () => false,
      extended: true,
    },
    {
      id: "axeptio",
      hosts: [/static\.axept\.io$/],
      urls: [],
      selectors: ["#axeptio_overlay", ".axeptio_mount"],
      rejectSelectors: ["button[id*='axeptio_btn_dismiss']", "button[data-testid='axeptio-btn-dismiss']"],
      globalCheck: () => Boolean(window._axcb),
      hasApi: () => false,
      extended: true,
    },
    {
      id: "tarteaucitron",
      hosts: [],
      urls: [/tarteaucitron/i],
      selectors: ["#tarteaucitronRoot", "#tarteaucitronAlertBig"],
      rejectSelectors: ["#tarteaucitronAllDenied2", "#tarteaucitronAllDenied"],
      globalCheck: () => Boolean(window.tarteaucitron),
      hasApi: () => false,
      extended: true,
    },
    {
      id: "consentmanager",
      hosts: [/consentmanager\.net$/, /consentmanager\.mgr\.consensu\.org$/],
      urls: [],
      selectors: ["#cmpbox", ".cmpbox"],
      rejectSelectors: [".cmpboxbtnno", "#cmpbntyestxt"],
      globalCheck: () => Boolean(window.__cmp),
      hasApi: () => false,
      extended: true,
    },
    {
      id: "cookie-script",
      hosts: [/cdn\.cookie-script\.com$/],
      urls: [],
      selectors: ["#cookiescript_injected"],
      rejectSelectors: ["#cookiescript_reject"],
      globalCheck: () => Boolean(window.CookieScript),
      hasApi: () => false,
      extended: true,
    },
    {
      id: "hubspot-banner",
      hosts: [],
      urls: [],
      selectors: ["#hs-eu-cookie-confirmation"],
      rejectSelectors: ["#hs-eu-decline-button"],
      globalCheck: () => false,
      hasApi: () => false,
      extended: true,
    },
  ];

  function isElement(n) {
    return Boolean(n && typeof n === "object" && typeof n.tagName === "string" && typeof n.getAttribute === "function");
  }

  function isClickable(el) {
    const tag = el.tagName.toUpperCase();
    if (tag === "BUTTON" || tag === "A") return true;
    if (tag === "INPUT") {
      const t = (el.getAttribute("type") || "").toLowerCase();
      return t === "button" || t === "submit";
    }
    if (el.getAttribute("role") === "button") return true;
    return false;
  }

  function isAcceptGuard(el) {
    try {
      if (el.matches(acceptGuardSelectors) || el.closest(acceptGuardSelectors)) return true;
    } catch {}
    return false;
  }

  function isHidden(el) {
    let cur = el;
    for (let i = 0; i < 8 && cur; i++) {
      if (cur.hasAttribute?.("hidden") || cur.getAttribute?.("aria-hidden") === "true") return true;
      const parent = cur.parentElement || (cur.getRootNode?.()?.host ?? null);
      if (!parent || parent === cur) break;
      cur = parent;
    }
    try {
      const cs = window.getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) === 0) return true;
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return true;
    } catch {}
    return false;
  }

  function queryDeep(root, selector, depth = 0) {
    if (depth > 3) return [];
    let out = [];
    try { out = Array.from(root.querySelectorAll(selector)); } catch { return []; }
    let all = [];
    try { all = Array.from(root.querySelectorAll("*")); } catch { return out; }
    if (all.length > 5000) return out;
    for (const el of all) {
      if (el.shadowRoot) out.push(...queryDeep(el.shadowRoot, selector, depth + 1));
    }
    return out.filter(isElement);
  }

  const scriptSrcs = Array.from(document.querySelectorAll("script[src]")).map(s => s.src || s.getAttribute("src") || "").filter(Boolean);
  const iframeSrcs = Array.from(document.querySelectorAll("iframe[src]")).map(s => s.src || s.getAttribute("src") || "").filter(Boolean);
  const allUrls = [...scriptSrcs, ...iframeSrcs];

  const detectedCmps = [];
  for (const cmp of cmpDefs) {
    const hostHit = allUrls.some(u => {
      try {
        const h = new URL(u).hostname.toLowerCase();
        return cmp.hosts.some(re => re.test(h));
      } catch { return false; }
    });
    const urlHit = allUrls.some(u => cmp.urls.some(re => re.test(u)));
    const selHit = cmp.selectors.some(sel => queryDeep(document, sel).length > 0);
    let globHit = false;
    try { globHit = cmp.globalCheck(); } catch {}
    if (hostHit || urlHit || selHit || globHit) {
      detectedCmps.push({ id: cmp.id, extended: Boolean(cmp.extended), selHit, hasApi: cmp.hasApi() });
    }
  }

  // Check if any Site Check CMP has a visible first-layer Reject button
  let matchedReject = null;
  for (const cmp of cmpDefs) {
    if (!detectedCmps.some(d => d.id === cmp.id)) continue;
    for (const sel of cmp.rejectSelectors) {
      const nodes = queryDeep(document, sel);
      for (const n of nodes) {
        if (isClickable(n) && !isAcceptGuard(n) && !isHidden(n)) {
          matchedReject = {
            source: cmp.extended ? "extended-cmp" : "site-check-cmp",
            cmpId: cmp.id,
            selector: sel,
            text: (n.innerText || n.textContent || "").replace(/\s+/g, " ").trim().slice(0, 80),
          };
          break;
        }
      }
      if (matchedReject) break;
    }
    if (matchedReject) break;
  }

  // Detect generic visible cookie banner container even when no named CMP matched
  const cookieTextRe = /\b(cookie|cookies|consent|toestemming|datenschutz|einwilligung|confidentialit[eé]|t[eé]moins|privacy preferences|we value your privacy|wij gebruiken cookies|wir verwenden cookies|nous utilisons des cookies)\b/i;
  let genericBannerVisible = false;
  let genericBannerHasAccept = false;
  const rejectLabelRe = /^\s*(reject all|decline all|deny all|refuse all|reject|decline|deny|refuse|disagree|only necessary|necessary only|essential only|only essential|strictly necessary|essential cookies only|use necessary cookies only|continue without accepting|alles weigeren|weigeren|weiger alles|alles afwijzen|afwijzen|alleen noodzakelijk|alleen noodzakelijke|alleen functioneel|noodzakelijk|alle ablehnen|ablehnen|alles ablehnen|nur notwendige|nur essenzielle|nur erforderliche|ohne einwilligung|verweigern|tout refuser|refuser tout|refuser|continuer sans accepter|refuser et fermer|uniquement n[eé]cessaires|essentiels uniquement|rechazar todo|rifiuta tutto|avvisa alla|neka alla|afvis alle|kun n[øo]dvendige|endast n[öo]dv[äa]ndiga|hylk[äa][äa] kaikki)\s*$/i;
  const rejectLooseRe = /\b(reject all|decline all|deny all|refuse all|only necessary|necessary only|essential only|continue without accepting|alles weigeren|alleen noodzakelijk|alle ablehnen|nur notwendige|nur essenzielle|tout refuser|continuer sans accepter|refuser tout|rechazar todo|rifiuta tutto|avvisa alla|afvis alle)\b/i;
  const acceptOrSettingsRe = /\b(accept|agree|allow|akzeptieren|accepteren|accepter|zustimmen|settings|preferences|customize|manage|instellingen|einstellungen|param[eé]trer|personalize)\b/i;

  const candidateBanners = queryDeep(document, "[id*='cookie' i], [class*='cookie' i], [id*='consent' i], [class*='consent' i], [id*='gdpr' i], [class*='gdpr' i], [id*='cmp' i], [role='dialog'], [aria-modal='true']");
  for (const el of candidateBanners.slice(0, 80)) {
    if (isHidden(el)) continue;
    const txt = (el.innerText || "").replace(/\s+/g, " ").trim();
    if (txt.length < 25 || txt.length > 5000) continue;
    if (!cookieTextRe.test(txt)) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width < 150 || rect.height < 40) continue;
    genericBannerVisible = true;
    const buttons = queryDeep(el, "button, a, input[type='button'], input[type='submit'], [role='button']");
    for (const b of buttons) {
      if (isHidden(b)) continue;
      const bt = (b.innerText || b.textContent || b.value || b.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim();
      if (!bt || bt.length > 60) continue;
      if (acceptOrSettingsRe.test(bt)) genericBannerHasAccept = true;
      if (!matchedReject && !isAcceptGuard(b) && (rejectLabelRe.test(bt) || (rejectLooseRe.test(bt) && !acceptOrSettingsRe.test(bt)))) {
        b.setAttribute("data-study1-reject-target", "1");
        matchedReject = {
          source: "generic-banner-text",
          cmpId: detectedCmps[0]?.id || "generic",
          selector: "[data-study1-reject-target='1']",
          text: bt.slice(0, 80),
        };
      }
    }
  }

  // Also check if any CMP selector itself is visible
  const visibleCmpBanner = cmpDefs.some(cmp =>
    detectedCmps.some(d => d.id === cmp.id) &&
    cmp.selectors.some(sel => !sel.startsWith("script") && queryDeep(document, sel).some(el => !isHidden(el)))
  );

  return {
    detectedCmps: detectedCmps.map(d => d.id),
    siteCheckCmps: detectedCmps.filter(d => !d.extended).map(d => d.id),
    bannerVisible: visibleCmpBanner || genericBannerVisible,
    genericBannerHasAccept,
    matchedReject,
    tcfApi: typeof window.__tcfapi === "function",
  };
};

/**
 * In-page Reject clicker using Site Check v1.2.0 rules first, then generic matched button.
 */
export const IN_PAGE_CLICK_REJECT = (matchedReject) => {
  const tryCall = (obj, fn, args) => {
    try {
      if (obj && typeof obj[fn] === "function") {
        obj[fn].apply(obj, args);
        return true;
      }
    } catch {}
    return false;
  };

  function queryDeep(root, selector, depth = 0) {
    if (depth > 3) return [];
    let out = [];
    try { out = Array.from(root.querySelectorAll(selector)); } catch { return []; }
    let all = [];
    try { all = Array.from(root.querySelectorAll("*")); } catch { return out; }
    if (all.length > 5000) return out;
    for (const el of all) {
      if (el.shadowRoot) out.push(...queryDeep(el.shadowRoot, selector, depth + 1));
    }
    return out;
  }

  if (!matchedReject) return { clicked: false, how: null };

  // Site Check v1.2.0 prefers CMP API when a visible Reject button is present
  if (matchedReject.source === "site-check-cmp") {
    const id = matchedReject.cmpId;
    if (id === "cookiebot" && tryCall(window.Cookiebot, "submitCustomConsent", [false, false, false])) return { clicked: true, how: "cookiebot-api" };
    if (id === "onetrust" && (tryCall(window.OneTrust, "RejectAll", []) || tryCall(window.Optanon, "RejectAll", []))) return { clicked: true, how: "onetrust-api" };
    if (id === "usercentrics" && tryCall(window.UC_UI, "denyAllConsents", [])) return { clicked: true, how: "usercentrics-api" };
    if (id === "didomi" && tryCall(window.Didomi, "setUserDisagreeToAll", [])) return { clicked: true, how: "didomi-api" };
    if (id === "cookiefirst" && tryCall(window.CookieFirst, "declineAllCategories", [])) return { clicked: true, how: "cookiefirst-api" };
  }

  const els = queryDeep(document, matchedReject.selector);
  for (const el of els) {
    if (typeof el.click === "function") {
      try {
        el.click();
        return { clicked: true, how: matchedReject.source + ":" + matchedReject.cmpId };
      } catch {}
    }
  }
  return { clicked: false, how: null };
};
