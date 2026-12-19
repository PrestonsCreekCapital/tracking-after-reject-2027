#!/usr/bin/env node
/**
 * Builds data/sites-list.csv: 500 live-verified, deduplicated public EU homepages:
 *   - 200 eu_saas (sourced from european-saas.eu directory + public EU SaaS companies)
 *   - 150 ecommerce (50 NL from Twinkle100/NL retail, 50 DE from EHI Top 100/DE retail, 50 FR from FEVAD/FR retail)
 *   - 150 agency (public EU digital/web/marketing agencies across NL, DE, BE, FR, SE, DK, etc.)
 */
import fs from "node:fs";
import path from "node:path";

const OUT_CSV = path.resolve("data/sites-list.csv");

const EXCLUDE_DOMAINS = new Set([
  "cookiefreeanalytics.com",
  "www.cookiefreeanalytics.com",
  "google.com",
  "www.google.com",
  "european-saas.eu",
  "www.european-saas.eu",
  "analytics.api.sexy",
  "example.com",
]);

function normHost(raw) {
  try {
    const u = new URL(raw.startsWith("http") ? raw : "https://" + raw);
    return u.hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}

async function fetchEuSaasCandidates() {
  const res = await fetch("https://www.european-saas.eu/companies", {
    headers: { "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/157.0.0.0 Safari/537.36" },
    signal: AbortSignal.timeout(15000),
  });
  const html = await res.text();
  const excludeRe = /european-saas\.eu|w3\.org|schema\.org|googleapis|gstatic|cloudflare|nextjs|vercel|cookiefreeanalytics|twitter|x\.com|linkedin|github|facebook|instagram|youtube|plausible|favicon|cdn\.|google\.com|stripe\.com|apple\.com|microsoft\.com|amazon|reddit|wikipedia|medium\.com|substack|notion|figma|sentry|intercom/i;
  const seen = new Set();
  const list = [];
  for (const m of html.matchAll(/https?:\/\/[a-z0-9][a-z0-9.-]*\.[a-z]{2,}/gi)) {
    const raw = m[0].toLowerCase();
    if (excludeRe.test(raw)) continue;
    const host = normHost(raw);
    if (!host || EXCLUDE_DOMAINS.has(host) || seen.has(host)) continue;
    // Skip obvious sub-assets or weird hosts
    if (/^(cdn|assets|static|img|images|media|api|docs|status|blog|app|login|auth)\./i.test(host)) continue;
    seen.add(host);
    list.push({ domain: host, url: raw, bucket: "eu_saas", country: "EU", source: "european-saas.eu" });
  }
  return list;
}

// Well-known public EU SaaS companies (backup pool if some european-saas.eu entries fail HTTP)
const EXTRA_EU_SAAS = [
  ["mollie.com","NL"],["bunq.com","NL"],["messagebird.com","NL"],["sendcloud.com","NL"],["channable.com","NL"],
  ["framer.com","NL"],["weglot.com","FR"],["brevo.com","FR"],["payfit.com","FR"],["pennylane.com","FR"],
  ["qonto.com","FR"],["alan.com","FR"],["swile.co","FR"],["contentsquare.com","FR"],["aircall.io","FR"],
  ["personio.com","DE"],["celonis.com","DE"],["n26.com","DE"],["contentful.com","DE"],["adjust.com","DE"],
  ["usercentrics.com","DE"],["pipedrive.com","EE"],["wise.com","EE"],["bolt.eu","EE"],["klarna.com","SE"],
  ["spotify.com","SE"],["mentimeter.com","SE"],["storyblok.com","AT"],["bitpanda.com","AT"],["typeform.com","ES"],
  ["factorialhr.com","ES"],["holded.com","ES"],["pleo.io","DK"],["trustpilot.com","DK"],["siteimprove.com","DK"],
  ["supermetrics.com","FI"],["aiven.io","FI"],["collibra.com","BE"],["teamleader.eu","BE"],["odoo.com","BE"],
  ["checkmk.com","DE"],["hetzner.com","DE"],["ovhcloud.com","FR"],["scaleway.com","FR"],["proton.me","CH"],
  ["matomo.org","EU"],["simpleanalytics.com","NL"],["pirsch.io","DE"],["fathom.com","EU"],["bunny.net","SI"]
].map(([domain, country]) => ({ domain, url: "https://" + domain, bucket: "eu_saas", country, source: "eu-saas-public-list" }));

// 150 NL/DE/FR Ecommerce (65+ per country -> verify -> select 50 per country)
const ECOM_NL = [
  "bol.com","coolblue.nl","ah.nl","jumbo.com","wehkamp.nl","belsimpel.nl","picnic.app","hema.nl","blokker.nl",
  "praxis.nl","gamma.nl","karwei.nl","hornbach.nl","kruidvat.nl","etos.nl","douglas.nl","iciparisxl.nl",
  "rituals.com","bijenkorf.nl","omoda.nl","van-haren.nl","shoeby.nl","zeeman.com","wibra.nl","xenos.nl",
  "action.com","kwantum.nl","leenbakker.nl","fonq.nl","flinders.nl","vtwonen.nl","beterbed.nl","auping.com",
  "swiss-sense.nl","megekko.nl","alternate.nl","azerty.nl","kamera-express.nl","bax-shop.nl","intertoys.nl",
  "lobbes.nl","top1toys.nl","decathlon.nl","bever.nl","perrysport.nl","aktiesport.nl","voetbalshop.nl",
  "futurumshop.nl","mantel.com","fietsenwinkel.nl","gazelle.nl","stellafietsen.nl","petsplace.nl","zooplus.nl",
  "brekz.nl","gall.nl","dirk.nl","plus.nl","dekampioen.nl","anwb.nl","bruna.nl","ako.nl","paagman.nl",
  "greetz.nl","bloomon.nl","fleurop.nl","kaartje2go.nl","albelli.nl","cewe.nl","hunkemoller.nl","scotch-soda.com",
  "suitsupply.com","wefashion.nl","c-and-a.com","hm.com","zalando.nl","aboutyou.nl","otto.nl","mediamarkt.nl",
  "expert.nl","ep.nl","bcc.nl","kleertjes.com","prénatal.nl","prenatal.nl","babypark.nl","vanastenbabysuperstore.nl"
].filter(d => /^[a-z0-9.-]+$/.test(d)).map(domain => ({ domain, url: "https://" + domain, bucket: "ecommerce", country: "NL", source: "twinkle100-nl-retail" }));

const ECOM_DE = [
  "otto.de","zalando.de","mediamarkt.de","saturn.de","rewe.de","edeka.de","lidl.de","aldi-nord.de","aldi-sued.de",
  "dm.de","rossmann.de","mueller.de","douglas.de","flaconi.de","parfumdreams.de","shop-apotheke.com","docmorris.de",
  "medpex.de","apo-discounter.de","aboutyou.de","breuninger.com","peek-cloppenburg.de","bonprix.de","baur.de",
  "heine.de","tchibo.de","hornbach.de","obi.de","bauhaus.info","toom.de","hagebau.de","home24.de","westwing.de",
  "wayfair.de","xxxlutz.de","poco.de","roller.de","ikea.com","notebooksbilliger.de","cyberport.de","alternate.de",
  "mindfactory.de","conrad.de","reichelt.de","thomann.de","thalia.de","hugendubel.de","medimops.de","momox.de",
  "reverkauf.de","zooplus.de","fressnapf.de","bergfreunde.de","globetrotter.de","sportscheck.com","intersport.de",
  "decathlon.de","fahrrad-xxl.de","rosebikes.de","canyon.com","engelbert-strauss.de","deichmann.com","gortz.de",
  "mytoys.de","baby-walz.de","babymarkt.de","flaschenpost.de","knuspr.de","hellofresh.de","bofrost.de",
  "eis.de","christ.de","fielmann.de","misterspex.de","apollo.de","kfzteile24.de","autodoc.de","reifen.com"
].map(domain => ({ domain, url: "https://" + domain, bucket: "ecommerce", country: "DE", source: "ehi-top100-de-retail" }));

const ECOM_FR = [
  "cdiscount.com","fnac.com","darty.com","boulanger.com","ldlc.com","materiel.net","rueducommerce.fr","leroymerlin.fr",
  "castorama.fr","bricodepot.fr","manomano.fr","mr-bricolage.fr","conforama.fr","but.fr","maisonsdumonde.com",
  "laredoute.fr","3suisses.fr","kiabi.com","celio.com","jules.com","etam.com","undiz.com","promod.fr","cache-cache.fr",
  "galerieslafayette.com","printemps.com","sephora.fr","nocibe.fr","marionnaud.fr","yves-rocher.fr","loccitane.com",
  "decathlon.fr","intersport.fr","alltricks.fr","probikeshop.fr","ekosport.fr","au-vieux-campeur.fr","carrefour.fr",
  "auchan.fr","e.leclerc","intermarche.com","monoprix.fr","franprix.fr","picard.fr","chronodrive.com","coursesu.com",
  "veepee.fr","showroomprive.com","backmarket.fr","rakuten.com","leboncoin.fr","vinted.fr","spartoo.com","sarenza.com",
  "zalando.fr","asos.fr","vertbaudet.fr","oxybul.com","king-jouet.com","joueclub.fr","cultura.com","furet.com",
  "decitre.fr","truffaut.com","jardiland.com","botanic.com","animalis.com","zoomalia.com","oscaro.com","norauto.fr",
  "feuvert.fr","allopneus.com","123pneus.fr","optical-center.fr","afflelou.com","krys.com","interflora.fr"
].map(domain => ({ domain, url: "https://" + domain, bucket: "ecommerce", country: "FR", source: "fevad-fr-retail" }));

// 150 EU Digital / Web / Marketing Agencies (NL, DE, BE, FR, SE, DK, FI, NO, AT, ES, IT)
const AGENCIES_RAW = [
  // NL (DDA / Emerce 100)
  ["deptagency.com","NL","dda-emerce100"],["iodigital.com","NL","dda-emerce100"],["fabrique.nl","NL","dda-emerce100"],
  ["info.nl","NL","dda-emerce100"],["valtech.com","NL","dda-emerce100"],["monks.com","NL","dda-emerce100"],
  ["happyhorizon.com","NL","dda-emerce100"],["endeavour.nl","NL","dda-emerce100"],["incentro.com","NL","dda-emerce100"],
  ["macaw.net","NL","dda-emerce100"],["adwise.nl","NL","dda-emerce100"],["labdigital.nl","NL","dda-emerce100"],
  ["freshheads.com","NL","dda-emerce100"],["hoppinger.com","NL","dda-emerce100"],["youweagency.com","NL","dda-emerce100"],
  ["trimm.nl","NL","dda-emerce100"],["jungleminds.com","NL","dda-emerce100"],["redkiwi.nl","NL","dda-emerce100"],
  ["snakeware.nl","NL","dda-emerce100"],["norday.com","NL","dda-emerce100"],["level-level.com","NL","dda-emerce100"],
  ["q42.nl","NL","dda-emerce100"],["grrr.nl","NL","dda-emerce100"],["cleverfranke.com","NL","dda-emerce100"],
  ["oberon.nl","NL","dda-emerce100"],["enrise.com","NL","dda-emerce100"],["limoen-groen.nl","NL","dda-emerce100"],
  ["limoengroen.nl","NL","dda-emerce100"],["swis.nl","NL","dda-emerce100"],["touchtribe.nl","NL","dda-emerce100"],
  ["isaac.nl","NL","dda-emerce100"],["handpickedagencies.com","NL","dda-emerce100"],["blauwemonsters.nl","NL","dda-emerce100"],
  ["orangevalley.nl","NL","dda-emerce100"],["trafficbuilders.nl","NL","dda-emerce100"],["stormdigital.nl","NL","dda-emerce100"],
  ["sdg.nl","NL","dda-emerce100"],["maxlead.com","NL","dda-emerce100"],["follo.nl","NL","dda-emerce100"],
  ["fingerspitz.nl","NL","dda-emerce100"],["emazing.nl","NL","dda-emerce100"],["onlinemarketingbureau.nl","NL","dda-emerce100"],
  ["dpdk.com","NL","dda-emerce100"],["buildinamsterdam.com","NL","dda-emerce100"],["studio-dumbar.com","NL","dda-emerce100"],
  ["weareyou.com","NL","dda-emerce100"],["lifely.nl","NL","dda-emerce100"],["elgentos.nl","NL","dda-emerce100"],
  ["hypernode.com","NL","dda-emerce100"],["code.nl","NL","dda-emerce100"],["askphill.com","NL","dda-emerce100"],
  // DE (BVDW Internetagentur-Ranking)
  ["plan-net.com","DE","bvdw-de-ranking"],["reply.com","DE","bvdw-de-ranking"],["init.de","DE","bvdw-de-ranking"],
  ["exxeta.com","DE","bvdw-de-ranking"],["valantic.com","DE","bvdw-de-ranking"],["diva-e.com","DE","bvdw-de-ranking"],
  ["diconium.com","DE","bvdw-de-ranking"],["t-systems-mms.com","DE","bvdw-de-ranking"],["telekom-mms.com","DE","bvdw-de-ranking"],
  ["udg.de","DE","bvdw-de-ranking"],["jungvonmatt.de","DE","bvdw-de-ranking"],["serviceplan.com","DE","bvdw-de-ranking"],
  ["fischerappelt.de","DE","bvdw-de-ranking"],["scholz-friends.com","DE","bvdw-de-ranking"],["demodern.com","DE","bvdw-de-ranking"],
  ["syzygy.de","DE","bvdw-de-ranking"],["virtual-identity.com","DE","bvdw-de-ranking"],["ray Sono.de","DE","bvdw-de-ranking"],
  ["raysono.com","DE","bvdw-de-ranking"],["fork.de","DE","bvdw-de-ranking"],["sinnerschrader.com","DE","bvdw-de-ranking"],
  ["dotSource.de","DE","bvdw-de-ranking"],["dotsource.de","DE","bvdw-de-ranking"],["netzkern.de","DE","bvdw-de-ranking"],
  ["wundermanthompson.de","DE","bvdw-de-ranking"],["towa-digital.com","DE","bvdw-de-ranking"],["interone.de","DE","bvdw-de-ranking"],
  ["elbdudler.de","DE","bvdw-de-ranking"],["denkwerk.com","DE","bvdw-de-ranking"],["strichpunkt-design.de","DE","bvdw-de-ranking"],
  ["peter-schmidt-group.de","DE","bvdw-de-ranking"],["mutabor.de","DE","bvdw-de-ranking"],["antoni.de","DE","bvdw-de-ranking"],
  ["heimat-tbwa.com","DE","bvdw-de-ranking"],["kolle-rebbe.de","DE","bvdw-de-ranking"],["grabarzundpartner.de","DE","bvdw-de-ranking"],
  ["thjnk.de","DE","bvdw-de-ranking"],["deptagency.de","DE","bvdw-de-ranking"],["peakace.agency","DE","bvdw-de-ranking"],
  ["claneo.com","DE","bvdw-de-ranking"],["dept.de","DE","bvdw-de-ranking"],["netconomy.net","AT","bvdw-de-ranking"],
  ["elements.at","AT","bvdw-de-ranking"],["loop.enterprises","AT","bvdw-de-ranking"],["wild.as","AT","bvdw-de-ranking"],
  ["aoe.com","DE","bvdw-de-ranking"],["hmmh.de","DE","bvdw-de-ranking"],["sunzinet.com","DE","bvdw-de-ranking"],
  ["brandung.de","DE","bvdw-de-ranking"],["mindshape.de","DE","bvdw-de-ranking"],["web-netz.de","DE","bvdw-de-ranking"],
  // BE (FeWeb / Belgian Digital Agencies)
  ["semetis.com","BE","eu-agency-directory"],["wijs.be","BE","eu-agency-directory"],["the-reference.com","BE","eu-agency-directory"],
  ["emakina.com","BE","eu-agency-directory"],["kunstmaan.be","BE","eu-agency-directory"],["craftzing.com","BE","eu-agency-directory"],
  ["dropsolid.com","BE","eu-agency-directory"],["intracto.com","BE","eu-agency-directory"],["nascom.be","BE","eu-agency-directory"],
  ["leapforward.be","BE","eu-agency-directory"],["bothrs.com","BE","eu-agency-directory"],["in-the-pocket.com","BE","eu-agency-directory"],
  ["inthepocket.com","BE","eu-agency-directory"],["marbles.be","BE","eu-agency-directory"],["statik.be","BE","eu-agency-directory"],
  ["calibrate.be","BE","eu-agency-directory"],["novemberfive.co","BE","eu-agency-directory"],["icapps.com","BE","eu-agency-directory"],
  ["duo.be","BE","eu-agency-directory"],["spatie.be","BE","eu-agency-directory"],
  // FR (French Digital Agencies)
  ["immersive-g.com","FR","eu-agency-directory"],["disko.fr","FR","eu-agency-directory"],["makemepulse.com","FR","eu-agency-directory"],
  ["eskimoz.fr","FR","eu-agency-directory"],["publicisconseil.fr","FR","eu-agency-directory"],["havasparis.com","FR","eu-agency-directory"],
  ["betc.com","FR","eu-agency-directory"],["marcelww.com","FR","eu-agency-directory"],["buzzman.eu","FR","eu-agency-directory"],
  ["rosaparis.com","FR","eu-agency-directory"],["fredfarid.com","FR","eu-agency-directory"],["wconception.com","FR","eu-agency-directory"],
  ["ekino.com","FR","eu-agency-directory"],["fabernovel.com","FR","eu-agency-directory"],["converteo.com","FR","eu-agency-directory"],
  ["fifty-five.com","FR","eu-agency-directory"],["jellyfish.com","FR","eu-agency-directory"],["artefact.com","FR","eu-agency-directory"],
  ["smile.eu","FR","eu-agency-directory"],["clever-age.com","FR","eu-agency-directory"],["kaliop.com","FR","eu-agency-directory"],
  ["theodo.com","FR","eu-agency-directory"],["bam.tech","FR","eu-agency-directory"],["lonestone.io","FR","eu-agency-directory"],
  ["ueno.co","FR","eu-agency-directory"],["beapi.fr","FR","eu-agency-directory"],["whodunit.fr","FR","eu-agency-directory"],
  // SE / DK / NO / FI (Nordic Digital Agencies)
  ["northkingdom.com","SE","eu-agency-directory"],["pineberry.com","SE","eu-agency-directory"],["precisdigital.com","SE","eu-agency-directory"],
  ["grebban.com","SE","eu-agency-directory"],["seventyagency.com","SE","eu-agency-directory"],["kurppa-hosk.com","SE","eu-agency-directory"],
  ["kurppahosk.com","SE","eu-agency-directory"],["b-reel.com","SE","eu-agency-directory"],["forsman.com","SE","eu-agency-directory"],
  ["akestamholst.se","SE","eu-agency-directory"],["animal.se","SE","eu-agency-directory"],["avensia.com","SE","eu-agency-directory"],
  ["starrepublic.com","SE","eu-agency-directory"],["vaimo.com","SE","eu-agency-directory"],["doberman.co","SE","eu-agency-directory"],
  ["signifly.com","DK","eu-agency-directory"],["springsummer.dk","DK","eu-agency-directory"],["everland.dk","DK","eu-agency-directory"],
  ["obsidian.dk","DK","eu-agency-directory"],["iihnordic.com","DK","eu-agency-directory"],["s360digital.com","DK","eu-agency-directory"],
  ["kontrapunkt.com","DK","eu-agency-directory"],["adapt.dk","DK","eu-agency-directory"],["vertica.dk","DK","eu-agency-directory"],
  ["novicell.dk","DK","eu-agency-directory"],["pentia.dk","DK","eu-agency-directory"],["1508.dk","DK","eu-agency-directory"],
  ["bakkenbaeck.com","NO","eu-agency-directory"],["netlife.com","NO","eu-agency-directory"],["bekk.no","NO","eu-agency-directory"],
  ["futurice.com","FI","eu-agency-directory"],["reaktor.com","FI","eu-agency-directory"],["vincit.com","FI","eu-agency-directory"],
  ["siili.com","FI","eu-agency-directory"],["nitor.com","FI","eu-agency-directory"],["columbiaroad.com","FI","eu-agency-directory"],
  // ES / IT / PL / IE / PT
  ["goodrebels.com","ES","eu-agency-directory"],["flat101.es","ES","eu-agency-directory"],["makingscience.com","ES","eu-agency-directory"],
  ["runroom.com","ES","eu-agency-directory"],["multiplica.com","ES","eu-agency-directory"],["akqa.com","IT","eu-agency-directory"],
  ["caffeina.com","IT","eu-agency-directory"],["bitmama.it","IT","eu-agency-directory"],["adacto.it","IT","eu-agency-directory"],
  ["netguru.com","PL","eu-agency-directory"],["10clouds.com","PL","eu-agency-directory"],["monterail.com","PL","eu-agency-directory"],
  ["boldare.com","PL","eu-agency-directory"],["merixstudio.com","PL","eu-agency-directory"],["imaginarycloud.com","PT","eu-agency-directory"]
].filter(([d]) => /^[a-z0-9.-]+$/.test(d)).map(([domain, country, source]) => ({
  domain: domain.toLowerCase(),
  url: "https://" + domain.toLowerCase(),
  bucket: "agency",
  country,
  source,
}));

async function probeSite(item) {
  const tryUrls = [item.url, "https://www." + item.domain];
  for (const u of [...new Set(tryUrls)]) {
    try {
      const res = await fetch(u, {
        method: "GET",
        redirect: "follow",
        headers: {
          "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36",
          "Accept": "text/html,application/xhtml+xml",
          "Accept-Language": "en-US,en;q=0.9",
        },
        signal: AbortSignal.timeout(7000),
      });
      // Accept 200-399 or 403/429/503 (Cloudflare/WAF protected real sites that still load in real Chrome!)
      // Reject DNS/network errors and 404/410/500/502/504
      if (res.status >= 200 && res.status < 400) {
        const finalHost = normHost(res.url) || item.domain;
        return { ...item, url: res.url, domain: item.domain, finalHost, status: res.status, ok: true };
      }
      if (res.status === 403 || res.status === 429 || res.status === 503) {
        return { ...item, url: u, domain: item.domain, finalHost: item.domain, status: res.status, ok: true };
      }
    } catch {}
  }
  return { ...item, ok: false, status: 0 };
}

async function runPool(items, concurrency, fn) {
  const results = new Array(items.length);
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const i = idx++;
      results[i] = await fn(items[i]);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  return results;
}

function dedupeByDomain(list, globalSeen) {
  const out = [];
  for (const item of list) {
    if (globalSeen.has(item.domain) || EXCLUDE_DOMAINS.has(item.domain)) continue;
    globalSeen.add(item.domain);
    out.push(item);
  }
  return out;
}

async function main() {
  console.log("Fetching european-saas.eu candidates...");
  const euSaasRaw = await fetchEuSaasCandidates();
  console.log("european-saas.eu raw candidates:", euSaasRaw.length);

  const globalSeen = new Set();
  const saasPool = dedupeByDomain([...euSaasRaw, ...EXTRA_EU_SAAS], globalSeen);
  const nlPool = dedupeByDomain(ECOM_NL, globalSeen);
  const dePool = dedupeByDomain(ECOM_DE, globalSeen);
  const frPool = dedupeByDomain(ECOM_FR, globalSeen);
  const agPool = dedupeByDomain(AGENCIES_RAW, globalSeen);

  console.log("Pools:", { saas: saasPool.length, nl: nlPool.length, de: dePool.length, fr: frPool.length, ag: agPool.length });

  const [saasRes, nlRes, deRes, frRes, agRes] = await Promise.all([
    runPool(saasPool, 25, probeSite),
    runPool(nlPool, 20, probeSite),
    runPool(dePool, 20, probeSite),
    runPool(frPool, 20, probeSite),
    runPool(agPool, 25, probeSite),
  ]);

  const saasOk = saasRes.filter(r => r.ok);
  const nlOk = nlRes.filter(r => r.ok);
  const deOk = deRes.filter(r => r.ok);
  const frOk = frRes.filter(r => r.ok);
  const agOk = agRes.filter(r => r.ok);

  console.log("Live-verified:", {
    saas: saasOk.length,
    ecom_nl: nlOk.length,
    ecom_de: deOk.length,
    ecom_fr: frOk.length,
    agency: agOk.length,
  });

  if (saasOk.length < 200 || nlOk.length < 50 || deOk.length < 50 || frOk.length < 50 || agOk.length < 150) {
    console.error("SHORTFALL DETECTED! Need 200 saas, 50/50/50 ecom, 150 agency.");
    process.exit(1);
  }

  const selected = [
    ...saasOk.slice(0, 200),
    ...nlOk.slice(0, 50),
    ...deOk.slice(0, 50),
    ...frOk.slice(0, 50),
    ...agOk.slice(0, 150),
  ];

  const lines = ["rank,domain,url,bucket,country,source"];
  selected.forEach((s, i) => {
    // Normalize URL to origin (homepage)
    let homeUrl = "https://" + s.domain + "/";
    try {
      const u = new URL(s.url);
      homeUrl = u.origin + "/";
    } catch {}
    lines.push([i + 1, s.domain, homeUrl, s.bucket, s.country, s.source].join(","));
  });

  fs.writeFileSync(OUT_CSV, lines.join("\n") + "\n", "utf8");
  console.log("Wrote", selected.length, "verified sites to", OUT_CSV);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
