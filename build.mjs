// Static site build for Aastha Vishwakarma, Advocate.
// Usage: node build.mjs            -> dist/   (production, absolute links)
//        node build.mjs --preview  -> preview/ (relative links, opens from any folder)
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import crypto from "crypto";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, "content", f), "utf8"));
const BLOG_DIR = path.join(ROOT, "content", "blog");
// Blog posts: one JSON file per post in content/blog/, newest first. Written by the daily blog agent.
const POSTS = (fs.existsSync(BLOG_DIR) ? fs.readdirSync(BLOG_DIR) : []).filter((f) => f.endsWith(".json")).map((f) => ({ file: f, ...JSON.parse(fs.readFileSync(path.join(BLOG_DIR, f), "utf8")) })).sort((a, b) => b.published.localeCompare(a.published) || a.slug.localeCompare(b.slug));
const CITES = fs.existsSync(path.join(ROOT, "content", "citations.json")) ? JSON.parse(fs.readFileSync(path.join(ROOT, "content", "citations.json"), "utf8")) : [];
const KW = fs.existsSync(path.join(ROOT, "content", "keywords.json")) ? JSON.parse(fs.readFileSync(path.join(ROOT, "content", "keywords.json"), "utf8")).keywords : [];
const kwFor = (pagePath) => KW.filter((x) => x.page === pagePath).map((x) => x.k);
const S = read("site.json"), AREAS = read("areas.json"),
  FAQ = read("faq.json"), INSIGHTS = read("insights.json"), GUIDE = read("guide.json"), HI = read("hi.json");
const PREVIEW = process.argv.includes("--preview");
const OUT = path.join(ROOT, PREVIEW ? "preview" : "dist");
const ICONS = fs.readFileSync(path.join(ROOT, "src/icons.svg"), "utf8");
const ver = (f) => crypto.createHash("sha1").update(fs.readFileSync(path.join(ROOT, "src/assets", f))).digest("hex").slice(0, 8);
const V_CSS = ver("site.css"), V_JS = ver("site.js");
const UPDATED = S.contentUpdated || "2026-09-26";
const BASE = S.url.replace(/\/$/, "");
// sameAs: every live profile in content/citations.json plus any in site.json
const SAME_AS = [...new Set([...S.sameAs, ...CITES.filter((c) => c.status === "live" && c.url && c.sameAs !== false).map((c) => c.url)])];
const U = (p) => BASE + p;

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const ico = (n, c = "i sm") => `<svg class="${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const fullAddress = `${S.address.street}, ${S.address.locality}, ${S.address.region} ${S.address.postalCode}`;
const TEL = "tel:" + S.phone.replace(/[^+\d]/g, "");
const NEWTAB = `<span class="sr"> (opens in a new tab)</span>`;
const ext = (url, label, cls = "") => `<a href="${esc(url)}" target="_blank" rel="noopener"${cls ? ` class="${cls}"` : ""}>${label}${ico("ext")}${NEWTAB}</a>`;
const areaUrl = (a) => `/practice-areas/${a.slug}/`;
const insightUrl = (a) => `/guides/${a.slug}/`;
const postUrl = (a) => `/blog/${a.slug}/`;
const words = (t) => String(t).split(/\s+/).filter(Boolean).length;
const postWords = (a) => words([a.why, ...a.keyPoints, ...a.sections.flatMap((x) => [x.h, ...x.p]), ...(a.whatToDo || [])].join(" "));
const GUIDE_URL = `/guides/${GUIDE.slug}/`;
const fit = (t, ...suffixes) => { for (const x of suffixes) if ([...(t + x)].length <= 60) return t + x; return t; };
const fmtDate = (iso) => new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

/* ---------------- Structured data ---------------- */
const ID = { site: U("/#website"), firm: U("/#firm"), person: U("/#aastha") };
const postal = { "@type": "PostalAddress", streetAddress: S.address.street, addressLocality: S.address.locality, addressRegion: S.address.region, postalCode: S.address.postalCode, addressCountry: S.address.country };
const firmNode = {
  "@type": ["LegalService", "LocalBusiness"], "@id": ID.firm, name: S.firm, url: U("/"), telephone: S.phone,
  address: postal, ...(S.geo ? { geo: { "@type": "GeoCoordinates", latitude: S.geo.lat, longitude: S.geo.lng } } : {}),
  hasMap: S.mapsUrl, image: U(S.ogImage), logo: U("/assets/icon-512.png"),
  openingHoursSpecification: [{ "@type": "OpeningHoursSpecification", dayOfWeek: S.hours.days, opens: S.hours.opens, closes: S.hours.closes }],
  areaServed: S.areaServed.map((n) => ({ "@type": "Place", name: n })), knowsLanguage: ["hi", "en"], employee: { "@id": ID.person }
};
const personNode = {
  "@type": "Person", "@id": ID.person, name: S.name, alternateName: HI.name, jobTitle: "Advocate", url: U("/about/"), image: U("/assets/og.png"),
  worksFor: { "@id": ID.firm }, telephone: S.phone, address: postal, knowsLanguage: ["hi", "en"],
  knowsAbout: AREAS.map((a) => a.t).concat(["Divorce and matrimonial law", "Maintenance", "Child custody and guardianship", "Domestic violence law", "Article 226 writ petitions", "Prevention of Corruption Act", "Insolvency and Bankruptcy Code", "High Court of Uttarakhand practice"]),
  ...(SAME_AS.length ? { sameAs: SAME_AS } : {}),
  // Credentials: degree(s) and the Bar Council enrolment (a licence), for AI and search entity understanding.
  ...((S.qualifications.length || S.enrolment.barCouncil) ? { hasCredential: [
    ...S.qualifications.map((q) => ({ "@type": "EducationalOccupationalCredential", name: q, credentialCategory: "degree" })),
    ...(S.enrolment.barCouncil ? [{ "@type": "EducationalOccupationalCredential", name: `Enrolment as an advocate, ${S.enrolment.barCouncil}`, credentialCategory: "licence", ...(S.enrolment.number ? { identifier: S.enrolment.number } : {}), dateCreated: S.enrolment.year, recognizedBy: { "@type": "Organization", name: S.enrolment.barCouncil, url: "https://www.barcouncilofuttarakhand.org/" } }] : [])
  ] } : {}),
  ...(S.qualifications.length ? { alumniOf: { "@type": "CollegeOrUniversity", name: "Campus Law Centre, Faculty of Law, University of Delhi", parentOrganization: { "@type": "CollegeOrUniversity", name: "University of Delhi" } } } : {}),
  // Occupation code: ISCO-08 2611 (Lawyers), the international classification used in India (NCO-2015), not the US SOC code.
  ...(S.enrolment.barCouncil ? { memberOf: { "@type": "Organization", name: S.enrolment.barCouncil, url: "https://www.barcouncilofuttarakhand.org/" }, ...(S.enrolment.number ? { identifier: { "@type": "PropertyValue", propertyID: "Bar Council enrolment number", value: S.enrolment.number } } : {}), hasOccupation: { "@type": "Occupation", name: "Advocate", occupationalCategory: { "@type": "CategoryCode", codeValue: "2611", name: "Lawyers", inCodeSet: "ISCO-08" }, occupationLocation: { "@type": "State", name: "Uttarakhand" } } } : {})
};
const siteNode = { "@type": "WebSite", "@id": ID.site, url: U("/"), name: `${S.name}, Advocate`, inLanguage: ["en-IN", "hi-IN"], publisher: { "@id": ID.firm } };

function graph(p) {
  const url = U(p.path);
  const nodes = [siteNode, firmNode, personNode];
  const crumbs = p.crumbs || [];
  const webpage = {
    "@type": p.pageType || "WebPage", "@id": url + "#webpage", url, name: p.title, description: p.desc, inLanguage: p.lang === "hi" ? "hi-IN" : "en-IN",
    isPartOf: { "@id": ID.site }, about: { "@id": p.aboutId || ID.person }, dateModified: p.updated || UPDATED,
    primaryImageOfPage: { "@type": "ImageObject", url: U(S.ogImage) }
  };
  if (kwFor(p.path).length) webpage.keywords = kwFor(p.path).join(", ");
  if (crumbs.length) {
    webpage.breadcrumb = { "@id": url + "#breadcrumb" };
    nodes.push({ "@type": "BreadcrumbList", "@id": url + "#breadcrumb", itemListElement: [["Home", "/"], ...crumbs].map(([n, u], i) => ({ "@type": "ListItem", position: i + 1, name: n, item: U(u) })) });
  }
  nodes.push(webpage);
  (p.extraLd || []).forEach((n) => nodes.push(n));
  return JSON.stringify({ "@context": "https://schema.org", "@graph": nodes }).replace(/</g, "\\u003c");
}

/* ---------------- Layout ---------------- */
const NAV_EN = [["/about/", "About"], ["/practice-areas/", "Practice"], ["/guides/", "Guides"], ["/blog/", "Blog"], ["/faq/", "FAQ"], ["/contact/", "Contact"]];
const NAV_HI = [["/about/", HI.nav.about], ["/practice-areas/", HI.nav.practice], ["/guides/", HI.nav.judgments], ["/blog/", "ब्लॉग"], ["/hi/faq/", HI.nav.faq], ["/hi/contact/", HI.nav.contact]];
const current = (p, href) => (href !== "/" && p.path.startsWith(href)) || p.path === href;

function header(p) {
  const hi = p.lang === "hi";
  const nav = hi ? NAV_HI : NAV_EN;
  const links = nav.map(([h, l]) => `<a href="${h}"${current(p, h) ? ' aria-current="page"' : ""}>${esc(l)}</a>`).join("");
  const other = hi ? (p.alt?.en || "/") : (p.alt?.hi || "/hi/");
  const langLink = hi ? `<a class="lang" href="${other}" hreflang="en" lang="en">English</a>` : `<a class="lang deva" href="${other}" hreflang="hi" lang="hi">हिन्दी</a>`;
  return `<a class="skip" href="#main">${hi ? "मुख्य सामग्री पर जाएँ" : "Skip to content"}</a>
<header class="top"><div class="wrap">
  <a class="brand" href="${hi ? "/hi/" : "/"}" aria-label="${esc(S.name)}, Advocate, ${hi ? "मुख्य पृष्ठ" : "home"}"><span class="mono-mark" aria-hidden="true">AV</span><span><b>${hi ? HI.name : esc(S.name)}</b><span class="sub">${hi ? "अधिवक्ता · उत्तराखंड उच्च न्यायालय · दिल्ली उच्च न्यायालय" : "Advocate · High Court of Uttarakhand · Delhi High Court"}</span></span></a>
  <nav class="main" aria-label="${hi ? "मुख्य" : "Main"}">${links}${langLink}</nav>
  <div class="row-wrap" style="gap:8px">
    <a href="${hi ? "/hi/contact/" : "/contact/"}" class="btn btn-primary cta-desk">${ico("pin")}${hi ? HI.nav.contact : "Contact details"}</a>
    <button class="menu-btn" id="menu-btn" type="button" aria-expanded="false" aria-controls="sheet" aria-label="${hi ? "मेन्यू खोलें" : "Open menu"}">${ico("menu", "i")}</button>
  </div>
</div></header>
<div class="sheet" id="sheet">${links}${langLink}</div>`;
}

function footer(p) {
  const hi = p.lang === "hi";
  const enrol = S.enrolment.barCouncil ? (hi ? `बार काउंसिल ऑफ़ उत्तराखंड${S.enrolment.number ? ` · नामांकन सं. <span class="mono">${esc(S.enrolment.number)}</span>` : " में नामांकित"}` : `${S.enrolment.number ? `${esc(S.enrolment.barCouncil)} · Enrolment no. <span class="mono">${esc(S.enrolment.number)}</span>` : `Enrolled with the ${esc(S.enrolment.barCouncil)}`}`) : `Enrolment details to be added`;
  return `<footer><div class="wrap">
  <div class="foot">
    <div class="stack" style="gap:10px">
      <div class="brand"><span class="mono-mark" aria-hidden="true">AV</span><span><b>${hi ? HI.name : esc(S.name)}</b><span class="sub">${hi ? "अधिवक्ता" : "Advocate"}</span></span></div>
      <address style="font-style:normal">${hi ? HI.firm : esc(S.firm)}<br>${hi ? HI.address : esc(fullAddress)}</address>
      <p>${hi ? "फ़ोन" : "Phone"}: <a href="${TEL}" class="mono" style="display:inline;min-height:0;color:var(--ink)">${esc(S.phoneDisplay)}</a></p>
      <p>${hi ? HI.hours : esc(S.hours.display)} · ${ext(S.mapsUrl, hi ? "रास्ता" : "Directions")}</p>
      <p class="muted" style="font-size:.82rem">${enrol}</p>
    </div>
    <div><h2 class="foot-h">${hi ? "पृष्ठ" : "Pages"}</h2><ul>${[["/about/", "About"], ["/practice-areas/", "Practice areas"], ["/guides/", "Guides"], [GUIDE_URL, "Uttarakhand High Court guide"], ...HUBS.slice(0, 3).map((h) => [h.url, h.t]), ["/blog/", hi ? "ब्लॉग" : "Blog"], ["/faq/", "FAQ"]].map(([h, l]) => `<li><a href="${h}">${l}</a></li>`).join("")}</ul></div>
    <div><h2 class="foot-h">${hi ? "ब्लॉग" : "Blog"}</h2><ul>${POSTS.slice(0, 3).map((x) => `<li><a href="${postUrl(x)}">${esc(x.title)}</a></li>`).join("")}<li><a href="/blog/">${hi ? "सभी पोस्ट" : "All blog posts"}</a></li></ul></div>
    <div><h2 class="foot-h">${hi ? "संपर्क" : "Contact"}</h2><ul>${[["/contact/", "Office and contact details"], ["/hi/", "हिन्दी"], ["/disclaimer/", "Disclaimer"], ["/privacy/", "Privacy notice"]].map(([h, l]) => `<li><a href="${h}">${l}</a></li>`).join("")}</ul></div>
  </div>
  <p class="fine">${hi ? HI.footerNote : "As per the rules of the Bar Council of India, this website does not advertise or solicit work. The information here is provided at the visitor's request and is not legal advice. Contacting the office does not create an advocate–client relationship. The information on this website is true and accurate to the best of my knowledge."}</p>
</div></footer>`;
}

function crumbsHtml(p) {
  if (!p.crumbs?.length) return "";
  const all = [["Home", "/"], ...p.crumbs];
  return `<nav class="crumbs" aria-label="Breadcrumb"><ol>${all.map(([n, u], i) => i === all.length - 1 ? `<li aria-current="page">${esc(n)}</li>` : `<li><a href="${u}">${esc(n)}</a></li>`).join("")}</ol></nav>`;
}

function layout(p) {
  const url = U(p.path);
  const alts = p.alt ? [["en-IN", p.alt.en || p.path], ["hi-IN", p.alt.hi], ["x-default", p.alt.en || p.path]].filter((x) => x[1]) : [];
  return `<!doctype html>
<html lang="${p.lang === "hi" ? "hi-IN" : "en-IN"}"${S.ga4 ? ` data-ga="${esc(S.ga4)}"` : ""}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.desc)}">
<link rel="canonical" href="${url}">
${alts.map(([l, h]) => `<link rel="alternate" hreflang="${l}" href="${U(h)}">`).join("\n")}
<meta name="robots" content="${p.noindex ? "noindex, follow" : "index, follow, max-snippet:-1, max-image-preview:large"}">
<meta name="author" content="${esc(S.name)}">
<meta name="msvalidate.01" content="77CB5B158F71FDA181A139F3DCEFDACC">
<meta name="theme-color" content="#1E3A8A">
<meta name="geo.region" content="IN-UT">
<meta name="geo.placename" content="Haldwani">
<meta property="og:type" content="${p.ogType || "website"}">
<meta property="og:site_name" content="${esc(S.name)}, Advocate">
<meta property="og:title" content="${esc(p.ogTitle || p.title)}">
<meta property="og:description" content="${esc(p.desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${U(S.ogImage)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:locale" content="${p.lang === "hi" ? "hi_IN" : "en_IN"}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="alternate" type="text/plain" href="/llms.txt" title="LLM summary">
<link rel="alternate" type="application/rss+xml" href="/blog/feed.xml" title="${esc(S.name)}, Advocate: Blog">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&family=Tiro+Devanagari+Hindi&display=swap">
<link rel="stylesheet" href="/assets/site.css?v=${V_CSS}">
<script type="application/ld+json">${graph(p)}</script>
<script src="/assets/site.js?v=${V_JS}" defer></script>
</head>
<body>
${ICONS}
${header(p)}
<main id="main" tabindex="-1"><div class="wrap">
${crumbsHtml(p)}
${p.body}
</div></main>
${footer(p)}
</body>
</html>
`;
}

/* ---------------- Reusable blocks ---------------- */
const officeCard = (hi = false) => `<div class="card office">
  <span class="eyebrow">${ico("pin")}${hi ? HI.home.officeH : "Office"}</span>
  <h2 class="h3">${hi ? HI.firm : esc(S.firm)}</h2>
  <address style="font-style:normal">${hi ? HI.address : esc(S.address.street) + "<br>" + esc(`${S.address.locality}, ${S.address.region} ${S.address.postalCode}`)}</address>
  <table class="hours"><caption class="sr">${hi ? "समय" : "Office hours"}</caption><tr><th scope="row">${hi ? "प्रतिदिन" : "Monday – Sunday"}</th><td>${hi ? "सुबह 9 – शाम 5" : "9:00 AM – 5:00 PM"}</td></tr><tr><th scope="row">${hi ? "राजपत्रित अवकाश" : "Gazetted holidays"}</th><td class="muted">${hi ? "समय भिन्न हो सकता है" : "Hours may differ"}</td></tr></table>
  <div class="row-wrap">
    <a class="btn btn-primary" href="${TEL}">${ico("phone")}${esc(S.phoneDisplay)}</a>
    ${ext(S.mapsUrl, hi ? HI.contact.directions : "Get directions", "btn btn-outline")}
  </div>
</div>`;

const areaCard = (a) => `<a class="card area-card" href="${areaUrl(a)}"><span class="ic">${ico(a.icon, "i")}</span><h3>${esc(a.t)}</h3><p class="muted" style="font-size:.94rem">${esc(a.d)}</p><span class="link" style="margin-top:auto">Read more ${ico("arrow")}</span></a>`;
const ctaBand = `<div class="card cta-band"><div class="stack" style="gap:6px"><h2 class="h3">Office contact details</h2><p class="muted">Office contact details are provided for persons seeking information about the Advocate.</p></div><div class="row-wrap"><a class="btn btn-outline" href="/contact/">${ico("pin")}Office and contact details</a></div></div>`;
// Up to 5 posts for a post's sidebar: same practice area first (newest first), then the newest others.
const relatedFor = (a) => { const same = POSTS.filter((x) => x !== a && x.area === a.area); const rest = POSTS.filter((x) => x !== a && x.area !== a.area); return [...same, ...rest].slice(0, 5); };
// Topic hubs: one page per common question cluster, gathering the answer-first passage of every post on it.
// They give search engines and AI assistants one strong, well-linked page per topic instead of many thin ones.
const HUB_DEFS = [
  { slug: "cheque-bounce", t: "Cheque bounce cases in Uttarakhand", hi: "चेक बाउंस", re: /cheque|\b138\b|negotiable instruments/i,
    intro: "A bounced cheque can lead to a criminal complaint under section 138 of the Negotiable Instruments Act, 1881. The law sets strict time limits for the notice and the complaint. These answers cover the notice, the deadlines, the court process in Haldwani and Nainital, and settling a case." },
  { slug: "maintenance", t: "Maintenance claims in Uttarakhand", hi: "भरण-पोषण", re: /maintenance|alimony/i,
    intro: "Maintenance is monthly financial support that a court can order for a wife, children or parents who cannot support themselves. Claims are usually filed under section 144 of the BNSS (earlier section 125 CrPC), the Hindu Adoptions and Maintenance Act or the Domestic Violence Act. These answers cover who can claim, interim maintenance, how the amount is fixed and how an order can be changed." },
  { slug: "divorce-and-marriage", t: "Divorce, marriage registration and custody in Uttarakhand", hi: "तलाक, विवाह पंजीकरण और अभिरक्षा", re: /divorce|13b|talaq|marriage|custody|visitation|conjugal|bigamy|live-in/i,
    intro: "Family cases in Haldwani and Nainital go to the Family Court. Uttarakhand's Uniform Civil Code also requires marriages, divorces and live-in relationships to be registered. These answers cover mutual and contested divorce, registration under the UCC, child custody and visitation." },
  { slug: "land-and-property", t: "Land and property law in Uttarakhand", hi: "भूमि और संपत्ति", re: /\bland\b|mutation|dakhil|khatauni|sale deed|partition|power of attorney|\bwill\b|tenancy|chakbandi|property/i,
    intro: "Land in Uttarakhand is governed by state land laws and the Registration Act, with extra limits on who may buy agricultural land. These answers cover buying land as an outsider, mutation (dakhil-kharij), checking the khatauni, sale deeds, wills, partition and land consolidation." },
  { slug: "case-status-online", t: "Checking court case status online", hi: "ऑनलाइन केस स्टेटस", re: /case status|cause list|fir copy/i,
    intro: "Most courts and tribunals publish case status, orders and cause lists online. These answers explain how to check a case in the High Court of Uttarakhand, the District Courts and the Central Administrative Tribunal, and how to get an FIR copy." },
  { slug: "bail-and-criminal-appeals", t: "Bail, quashing and criminal appeals", hi: "ज़मानत और आपराधिक अपील", re: /\bbail\b|quash|criminal appeal|revision|conviction/i,
    intro: "Criminal procedure is now governed by the Bharatiya Nagarik Suraksha Sanhita (BNSS), which replaced the CrPC in July 2024. These answers cover anticipatory and default bail, quashing petitions in the High Court and the time limits for appeals and revisions." },
  { slug: "service-law", t: "Government jobs and service law in Uttarakhand", hi: "सेवा कानून", area: 0, re: /./,
    intro: "Government employees and job applicants can challenge appointment, seniority, pay and pension decisions before the High Court or the relevant tribunal. These answers cover compassionate appointment, ad hoc service and pay disputes." },
];
const firstPara = (a) => a.sections[0]?.p[0] || a.desc;
const HUBS = HUB_DEFS.map((h) => ({ ...h, url: `/topics/${h.slug}/`, posts: POSTS.filter((a) => (h.area === undefined || a.area === h.area) && h.re.test([a.title, a.seoTitle, a.desc, ...(a.keywords || []), ...a.sections.map((x) => x.h)].filter(Boolean).join(" "))) })).filter((h) => h.posts.length >= 3);
const hubFor = (a) => HUBS.find((h) => h.posts.includes(a));
const relatedPosts = (i) => { const r = POSTS.filter((x) => x.area === i).slice(0, 4); return r.length ? `<div class="card" style="padding:18px"><h2 class="foot-h">Recent blog posts</h2><ul class="plain">${r.map((x) => `<li><a href="${postUrl(x)}">${esc(x.title)}</a></li>`).join("")}</ul>${POSTS.filter((x) => x.area === i).length > r.length ? `<p style="margin-top:10px"><a class="link" href="/blog/?area=${AREAS[i].slug}">All ${POSTS.filter((x) => x.area === i).length} posts on this area</a></p>` : ""}</div>` : ""; };
const postCard = (a) => `<a class="card j-card" href="${postUrl(a)}"><span class="cite">${fmtDate(a.published)} · ${esc(AREAS[a.area].t)}</span><h2 class="h3">${esc(a.title)}</h2><p class="muted" style="font-size:.92rem">${esc(a.desc)}</p><span class="meta">${Math.max(1, Math.round(postWords(a) / 200))} min read</span></a>`;
const notice = (t) => `<div class="notice">${ico("shield", "i")}<span>${t}</span></div>`;
const faqItems = (items) => items.map(([q, a]) => `<details><summary>${esc(q)}${ico("right", "i")}</summary><p>${esc(a)}</p></details>`).join("");
const faqLd = (items, url) => ({ "@type": "FAQPage", "@id": U(url) + "#faq", mainEntityOfPage: { "@id": U(url) + "#webpage" }, mainEntity: items.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) });

/* ---------------- Pages ---------------- */
const pages = [];
const add = (p) => pages.push({ lang: "en", ...p });

// Home
add({
  path: "/", title: "Aastha Vishwakarma, Advocate | Nainital High Court, Haldwani", ogTitle: "Aastha Vishwakarma, Advocate",
  desc: "Advocate at the Uttarakhand and Delhi High Courts and District Courts. Service law, cheque bounce, family and matrimonial, civil and criminal cases. Haldwani.",
  alt: { en: "/", hi: "/hi/" }, priority: "1.0", changefreq: "weekly",
  body: `<section class="hero" aria-labelledby="h1">
  <div class="stack" style="gap:20px">
    <span class="eyebrow">Advocate · <span class="deva" lang="hi" style="letter-spacing:0;text-transform:none;font-size:.95rem">अधिवक्ता</span></span>
    <h1 id="h1">${esc(S.tagline)}</h1>
    <p class="lede">Practice in service and education law, civil and criminal litigation in the district courts including cheque bounce and recovery matters, matrimonial and family disputes, writ petitions against public authorities, criminal appeals and property matters.</p>
    <p class="deva muted" lang="hi">${esc(HI.home.lede)}</p>
    <div class="row-wrap"><a class="btn btn-primary" href="/practice-areas/">Areas of practice</a><a class="btn btn-outline" href="/contact/">${ico("pin")}Office and contact details</a></div>
    <div class="facts">
      <div class="fact">${ico("court", "i")}<div><b>High Courts and District Courts</b>Delhi and Uttarakhand, plus NCLAT, CAT, SC</div></div>
      <div class="fact">${ico("brief", "i")}<div><b>Since ${S.practiceSince}</b>In practice</div></div>
      <div class="fact">${ico("lang", "i")}<div><b>Hindi and English</b>Languages</div></div>
    </div>
  </div>
</section>
<section class="forums" aria-label="Forums appeared before"><span class="lbl">Appears before</span>${S.forums.map((f) => `<span class="f">${ico("court", "i")}${esc(f.replace(" (NCLAT)", ""))}</span>`).join("")}</section>
<section class="block" aria-labelledby="h-areas"><div class="sec-head"><div class="stack"><h2 id="h-areas">Matters handled</h2></div><a class="link" href="/practice-areas/">All practice areas ${ico("arrow")}</a></div><div class="grid3">${AREAS.map(areaCard).join("")}</div></section>
<section class="block" aria-labelledby="h-office"><div class="office-band"><div class="stack"><h2 id="h-office">Vishwakarma, Kumar &amp; Jain Law Offices, Haldwani</h2><p class="muted">Matters before the High Court of Uttarakhand at Nainital, the District Courts at Haldwani and Nainital, and the Delhi courts and tribunals are handled from the office at Bhotia Parao, Haldwani.</p></div>${officeCard()}</div></section>
<section class="block" aria-labelledby="h-guide"><div class="card guide-band"><div class="stack"><h2 id="h-guide">${esc(GUIDE.title)}</h2><p class="muted">${esc(GUIDE.desc)}</p></div><a class="btn btn-outline" href="${GUIDE_URL}">Read the guide ${ico("arrow")}</a></div></section>
<section class="block" aria-labelledby="h-faqs"><div class="sec-head"><div class="stack"><h2 id="h-faqs">Common questions</h2></div><a class="link" href="/faq/">All questions ${ico("arrow")}</a></div><div style="max-width:820px">${faqItems(FAQ.slice(0, 3))}</div></section>`,
  extraLd: [faqLd(FAQ.slice(0, 3), "/")]
});

// About
add({
  path: "/about/", title: "About Aastha Vishwakarma, Advocate | Haldwani, Nainital", pageType: "AboutPage",
  desc: "Aastha Vishwakarma appears before the Uttarakhand and Delhi High Courts, the District Courts of Delhi and Nainital, NCLAT, CAT and the Supreme Court.",
  crumbs: [["About", "/about/"]], priority: "0.8",
  body: `<span class="eyebrow">About</span><h1 style="margin:10px 0 20px">${esc(S.name)}, Advocate</h1>
<div class="cols2"><div class="stack">
<p>${esc(S.summary)}</p>
<p class="muted">She practises from ${esc(S.firm)} in Vaishali Colony, Haldwani, close to the High Court at Nainital.</p>
</div>
<dl class="panel facts-dl">
<dt>Forums</dt><dd>${S.forums.map(esc).join(" · ")}</dd>
<dt>In practice since</dt><dd>${S.practiceSince}</dd>
<dt>Office</dt><dd>${esc(S.firm)}, ${esc(fullAddress)}</dd>
<dt>Phone</dt><dd><a href="${TEL}" class="mono">${esc(S.phoneDisplay)}</a></dd>
<dt>Qualifications</dt><dd>${S.qualifications.length ? S.qualifications.map(esc).join("; ") : '<span class="tag sample">to be added</span>'}</dd>
<dt>Enrolment</dt><dd>${S.enrolment.barCouncil ? `${esc(S.enrolment.barCouncil)}${S.enrolment.number ? `, enrolment no. <span class="mono">${esc(S.enrolment.number)}</span>` : ""} (${esc(S.enrolment.year)})` : '<span class="tag sample">to be added</span>'}</dd>
<dt>Languages</dt><dd>${S.languages.join(", ")}</dd>
</dl></div>
<div class="block">${ctaBand}</div>`
});

// Practice areas
add({
  path: "/practice-areas/", title: "Practice Areas | Aastha Vishwakarma, Advocate, Haldwani", pageType: "CollectionPage",
  desc: "Service law, cheque bounce, recovery, family and matrimonial, civil and criminal litigation, writs, property, IBC and tribunal matters in Delhi and Uttarakhand.",
  crumbs: [["Practice areas", "/practice-areas/"]], priority: "0.9",
  body: `<span class="eyebrow">Areas of practice</span><h1 style="margin:10px 0 12px">Practice areas</h1>
<p class="muted" style="margin-bottom:28px">Listed as permitted under Rule 36 of the Bar Council of India Rules: factual areas of practice, without claims of specialisation.</p>
<div class="grid3">${AREAS.map(areaCard).join("")}</div>`
});
AREAS.forEach((a, i) => {
  add({
    path: areaUrl(a), title: a.seoTitle, desc: a.desc, crumbs: [["Practice areas", "/practice-areas/"], [a.t, areaUrl(a)]], priority: "0.8",
    extraLd: [{ "@type": "Service", "@id": U(areaUrl(a)) + "#service", name: a.t, serviceType: a.t, description: a.desc, ...(kwFor(areaUrl(a)).length ? { keywords: kwFor(areaUrl(a)).join(", ") } : {}), provider: { "@id": ID.person }, areaServed: S.areaServed.map((n) => ({ "@type": "Place", name: n })), url: U(areaUrl(a)) }].concat(a.faq ? [faqLd(a.faq, areaUrl(a))] : []),
    body: `<div class="article-grid"><article class="stack prose">
<span class="eyebrow">Practice area</span><h1>${esc(a.t)}</h1>
<p class="lede">${esc(a.d)}</p>
${a.hiDesc ? `<p class="deva muted" lang="hi"><b>${esc(a.hi)}:</b> ${esc(a.hiDesc)}</p>` : ""}
${a.body.map((x) => `<p>${esc(x)}</p>`).join("")}
<h2 class="h3">Typical matters</h2><ul>${a.i.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
${a.faq ? `<h2 class="h3">Common questions</h2><dl class="stack" style="gap:14px">${a.faq.map(([q, x]) => `<div><dt><b>${esc(q)}</b></dt><dd style="margin:4px 0 0">${esc(x)}</dd></div>`).join("")}</dl>` : ""}
${a.hiBody ? `<section lang="hi" class="stack deva-body" style="gap:12px;margin-top:12px;padding-top:18px;border-top:1px solid var(--line-soft)"><h2 class="h3 deva">${esc(a.hiBody.t)}</h2>${a.hiBody.p.map((x) => `<p>${esc(x)}</p>`).join("")}</section>` : ""}
${notice("General information only, not legal advice. Every matter depends on its own facts and documents.")}
</article><aside class="stack side-col">${officeCard()}${relatedPosts(i)}<div class="card" style="padding:18px"><h2 class="foot-h">Other practice areas</h2><ul class="plain">${AREAS.filter((x) => x !== a).map((x) => `<li><a href="${areaUrl(x)}">${esc(x.t)}</a></li>`).join("")}</ul></div></aside></div>
<div class="block">${ctaBand}</div>`
  });
});

// Guides
add({
  path: "/guides/", title: "Legal Guides for Uttarakhand | Aastha Vishwakarma, Advocate", pageType: "CollectionPage",
  desc: "Plain-language guides on court procedure in Uttarakhand, starting with how matters reach the High Court at Nainital and how to check case status online.",
  crumbs: [["Guides", "/guides/"]], priority: "0.7",
  body: `<span class="eyebrow">Guides</span><h1 style="margin:10px 0 12px">Guides on court procedure</h1><p class="muted" style="margin-bottom:24px">Plain-language explanations of how matters move through the courts. General information only, not legal advice.</p>
<h2 class="h3" style="margin:6px 0 14px">Topic guides</h2><div class="grid3" style="margin-bottom:34px">${HUBS.map((h) => `<a class="card j-card" href="${h.url}"><span class="cite">${h.posts.length} questions answered</span><h2 class="h3">${esc(h.t)}</h2><p class="muted" style="font-size:.92rem">${esc(h.intro.split(". ")[0])}.</p></a>`).join("")}</div>
<h2 class="h3" style="margin:6px 0 14px">Court procedure</h2><div class="grid3"><a class="card j-card" href="${GUIDE_URL}"><span class="cite">Guide</span><h2 class="h3">${esc(GUIDE.title)}</h2><p class="muted" style="font-size:.92rem">${esc(GUIDE.desc)}</p></a>${INSIGHTS.map((a) => `<a class="card j-card" href="${insightUrl(a)}"><span class="cite">${esc(a.d)}</span><h2 class="h3">${esc(a.t)}</h2><p class="muted" style="font-size:.92rem">${esc(a.desc)}</p></a>`).join("")}</div>`
});
INSIGHTS.forEach((a) => {
  add({
    path: insightUrl(a), title: fit(a.t, " | Guides"), ogType: "article", desc: a.desc, crumbs: [["Guides", "/guides/"], [a.t, insightUrl(a)]], priority: "0.6",
    extraLd: [{ "@type": "Article", "@id": U(insightUrl(a)) + "#article", headline: a.t, description: a.desc, datePublished: a.published, dateModified: a.published, author: { "@id": ID.person }, publisher: { "@id": ID.firm }, mainEntityOfPage: { "@id": U(insightUrl(a)) + "#webpage" }, image: U(S.ogImage), inLanguage: "en-IN" }],
    body: `<div class="article-grid"><article class="stack prose"><span class="eyebrow">Guide · ${esc(a.d)}</span><h1>${esc(a.t)}</h1>
<p class="muted">By <a href="/about/">${esc(S.name)}, Advocate</a> · <time datetime="${a.published}">${fmtDate(a.published)}</time></p>
${a.p.map((x) => `<p>${esc(x)}</p>`).join("")}
${a.hi ? `<section lang="hi" class="stack deva-body" style="gap:12px;margin-top:12px;padding-top:18px;border-top:1px solid var(--line-soft)"><h2 class="h3 deva">${esc(a.hi.t)}</h2>${a.hi.p.map((x) => `<p>${esc(x)}</p>`).join("")}</section>` : ""}
${notice("General information only, not legal advice.")}
</article><aside class="stack side-col">${officeCard()}</aside></div>`
  });
});
add({
  path: GUIDE_URL, title: GUIDE.seoTitle, ogType: "article", desc: GUIDE.desc, crumbs: [["Guides", "/guides/"], ["Uttarakhand High Court guide", GUIDE_URL]], priority: "0.8",
  extraLd: [{ "@type": "Article", "@id": U(GUIDE_URL) + "#article", headline: GUIDE.title, description: GUIDE.desc, datePublished: GUIDE.published, dateModified: GUIDE.published, author: { "@id": ID.person }, publisher: { "@id": ID.firm }, mainEntityOfPage: { "@id": U(GUIDE_URL) + "#webpage" }, image: U(S.ogImage), about: { "@type": "GovernmentOrganization", name: "High Court of Uttarakhand", url: "https://highcourtofuttarakhand.gov.in/", address: { "@type": "PostalAddress", addressLocality: "Nainital", addressRegion: "Uttarakhand", addressCountry: "IN" } } }],
  body: `<div class="article-grid"><article class="stack prose"><span class="eyebrow">Guide</span><h1>${esc(GUIDE.title)}</h1>
<p class="muted">By <a href="/about/">${esc(S.name)}, Advocate</a> · <time datetime="${GUIDE.published}">${fmtDate(GUIDE.published)}</time></p>
<p class="lede">${esc(GUIDE.desc)}</p>
<nav class="toc" aria-label="On this page"><b>On this page</b><ol>${GUIDE.sections.map((s, i) => `<li><a href="#s${i + 1}">${esc(s.h)}</a></li>`).join("")}</ol></nav>
${GUIDE.sections.map((s, i) => `<h2 class="h3" id="s${i + 1}">${esc(s.h)}</h2>${s.p.map((x) => `<p>${esc(x)}</p>`).join("")}${s.links ? `<ul>${s.links.map((l) => `<li>${ext(l[1], esc(l[0]))}</li>`).join("")}</ul>` : ""}`).join("")}
${notice(esc(GUIDE.note))}
</article><aside class="stack side-col">${officeCard()}</aside></div>
<div class="block">${ctaBand}</div>`
});

// Blog filters: quick topics people search for most (from keywords.json and Search Console).
// A topic is shown only when at least one post matches it.
const BLOG_TOPICS = [
  ["Cheque bounce", /cheque|\b138\b|negotiable instruments/i],
  ["Divorce", /divorce|13b|talaq|तलाक/i],
  ["Maintenance", /maintenance|alimony|गुज़ारा|भरण/i],
  ["Custody", /custody|guardian|visitation/i],
  ["Uniform Civil Code", /\bucc\b|uniform civil code/i],
  ["Land and mutation", /\bland\b|mutation|dakhil|bhu kanoon|khatauni|registry/i],
  ["Case status", /case status|cause list|e-?courts/i],
  ["Bail", /\bbail\b/i],
  ["Government jobs and service", /service law|service matter|recruitment|teacher|employee|pension|promotion|government job/i],
  ["Recovery of money", /recovery|decree|execution|money suit/i],
];
const postText = (a) => [a.title, a.seoTitle, a.desc, ...(a.keywords || []), a.hi?.title, ...a.sections.map((x) => x.h)].filter(Boolean).join(" ");
const TOPICS_LIVE = BLOG_TOPICS.map(([t, re]) => [t, POSTS.filter((a) => re.test(postText(a))).length, re]).filter((x) => x[1] > 0);
const blogIndex = () => JSON.stringify(POSTS.map((a) => ({ u: postUrl(a), t: a.title, d: a.desc, p: a.published, a: AREAS[a.area].slug, m: Math.max(1, Math.round(postWords(a) / 200)),
  s: postText(a).toLowerCase(), k: TOPICS_LIVE.filter((x) => x[2].test(postText(a))).map((x) => x[0]) }))).replace(/</g, "\\u003c");
const blogFilters = () => {
  const counts = AREAS.map((x, i) => [x, POSTS.filter((a) => a.area === i).length]).filter((x) => x[1] > 0);
  return `<form class="bf" role="search" aria-label="Filter blog posts" onsubmit="return false">
  <div class="bf-search">${ico("search")}<label class="sr" for="bf-q">Search posts</label><input id="bf-q" type="search" placeholder="Search posts, e.g. 138 notice, 13B, mutation" autocomplete="off"></div>
  <div class="bf-row"><span class="bf-lbl" id="bf-area-l">Area of practice</span><div class="chips" role="group" aria-labelledby="bf-area-l"><button type="button" class="chip" data-area="" aria-pressed="true">All <span class="n">${POSTS.length}</span></button>${counts.map(([x, n]) => `<button type="button" class="chip" data-area="${x.slug}" aria-pressed="false">${esc(x.t)} <span class="n">${n}</span></button>`).join("")}</div></div>
  <div class="bf-row"><span class="bf-lbl" id="bf-topic-l">Common questions</span><div class="chips" role="group" aria-labelledby="bf-topic-l">${TOPICS_LIVE.map(([t, n]) => `<button type="button" class="chip" data-topic="${esc(t)}" aria-pressed="false">${esc(t)} <span class="n">${n}</span></button>`).join("")}</div></div>
  <div class="bf-bar"><p class="muted" id="bf-count" aria-live="polite">${POSTS.length} posts</p><div class="bf-tools"><label class="sr" for="bf-sort">Sort</label><select id="bf-sort"><option value="new">Newest first</option><option value="old">Oldest first</option></select><button type="button" class="link bf-clear" hidden>Clear filters</button></div></div>
</form>
<script type="application/json" id="post-index">${blogIndex()}</script>`;
};
// Blog: short daily posts on current legal questions, 12 per listing page
const PER_PAGE = 12, BLOG_PAGES = Math.max(1, Math.ceil(POSTS.length / PER_PAGE));
for (let n = 1; n <= BLOG_PAGES; n++) {
  const list = POSTS.slice((n - 1) * PER_PAGE, n * PER_PAGE), url = n === 1 ? "/blog/" : `/blog/page/${n}/`;
  add({
    path: url, pageType: "CollectionPage", priority: n === 1 ? "0.8" : "0.4", changefreq: "daily", updated: POSTS[0]?.published,
    title: n === 1 ? "Legal Blog: Uttarakhand and Nainital | Aastha Vishwakarma" : `Legal Blog, Page ${n} | Aastha Vishwakarma, Advocate`,
    desc: n === 1 ? "Short, plain-language posts on legal questions people in Haldwani, Nainital and Uttarakhand are asking: family, property, service, cheque bounce and court procedure." : `Older posts from the legal blog of Aastha Vishwakarma, Advocate, Haldwani (page ${n} of ${BLOG_PAGES}).`,
    crumbs: n === 1 ? [["Blog", "/blog/"]] : [["Blog", "/blog/"], [`Page ${n}`, url]],
    body: `<span class="eyebrow">Blog</span><h1 style="margin:10px 0 12px">${n === 1 ? "Legal blog" : `Legal blog: page ${n}`}</h1>
<p class="muted" style="margin-bottom:24px;max-width:62ch">Short posts on legal questions in the news and in everyday life in Uttarakhand, in plain language. Each takes about two minutes to read. General information only, not legal advice.</p>
${n === 1 && POSTS.length > 1 ? blogFilters() : n > 1 ? `<p style="margin-bottom:20px"><a class="link" href="/blog/">Search and filter all posts</a></p>` : ""}
${list.length ? `<div class="grid3" id="bf-list">${list.map(postCard).join("")}</div><div class="card bf-empty" hidden style="padding:22px"><p>No posts match these filters. Try another word or <button type="button" class="link bf-clear">clear the filters</button>.</p></div>` : `<div class="card" style="padding:22px"><p>The first posts will appear here soon. Meanwhile, see the <a href="/guides/">guides</a>.</p></div>`}
${BLOG_PAGES > 1 ? `<nav class="row-wrap" id="bf-pages" aria-label="Blog pages" style="margin-top:24px">${n > 1 ? `<a class="btn btn-outline" href="${n === 2 ? "/blog/" : `/blog/page/${n - 1}/`}">Newer posts</a>` : ""}${n < BLOG_PAGES ? `<a class="btn btn-outline" href="/blog/page/${n + 1}/">Older posts</a>` : ""}</nav>` : ""}`
  });
}
POSTS.forEach((a) => {
  const url = postUrl(a), area = AREAS[a.area];
  add({
    path: url, title: fit(a.seoTitle || a.title, " | Aastha Vishwakarma", " | Blog"), ogTitle: a.seoTitle || a.title, ogType: "article", desc: a.desc, priority: "0.6", updated: a.updated || a.published,
    crumbs: [["Blog", "/blog/"], [a.title, url]],
    extraLd: [{ "@type": "BlogPosting", "@id": U(url) + "#article", headline: a.title, description: a.desc, datePublished: a.published, dateModified: a.updated || a.published, author: { "@id": ID.person }, publisher: { "@id": ID.firm }, mainEntityOfPage: { "@id": U(url) + "#webpage" }, image: U(S.ogImage), inLanguage: "en-IN", articleSection: area.t, wordCount: postWords(a), keywords: (a.keywords || []).join(", "), isPartOf: { "@type": "Blog", "@id": U("/blog/") + "#blog", name: `${S.name}, Advocate: Blog` }, citation: (a.sources || []).map((x) => x.url) }],
    body: `<div class="article-grid"><article class="stack prose"><span class="eyebrow">Blog · <a href="${areaUrl(area)}">${esc(area.t)}</a></span><h1>${esc(a.title)}</h1>
<p class="muted">By <a href="/about/">${esc(S.name)}, Advocate</a> · <time datetime="${a.published}">${fmtDate(a.published)}</time> · ${Math.max(1, Math.round(postWords(a) / 200))} min read</p>
<p class="lede">${esc(a.why)}</p>
<div class="keypoints"><b>Key points</b><ul>${a.keyPoints.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
${a.sections.map((x) => `<h2 class="h3">${esc(x.h)}</h2>${x.p.map((y) => `<p>${esc(y)}</p>`).join("")}`).join("")}
${a.whatToDo?.length ? `<h2 class="h3">What you can do</h2><ol>${a.whatToDo.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>` : ""}
${a.hi ? `<section lang="hi" class="stack deva-body" style="gap:12px;margin-top:12px;padding-top:18px;border-top:1px solid var(--line-soft)"><h2 class="h3 deva">${esc(a.hi.title)}</h2><ul>${a.hi.keyPoints.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>${(a.hi.p || []).map((x) => `<p>${esc(x)}</p>`).join("")}</section>` : ""}
${a.sources?.length ? `<h2 class="h3">Sources</h2><ul>${a.sources.map((x) => `<li>${ext(x.url, esc(x.title))}</li>`).join("")}</ul>` : ""}
<div class="card author-box"><p class="eyebrow" style="margin:0 0 6px">About the author</p><p><a href="/about/"><b>${esc(S.name)}, Advocate</b></a>, enrolled with the ${esc(S.enrolment.barCouncil)}${S.enrolment.year ? ` (${esc(S.enrolment.year)})` : ""}. Appears before ${esc(S.forums.slice(0, 4).join(", "))}.${S.qualifications.length ? ` ${esc(S.qualifications[0])}.` : ""}</p><p class="muted" style="font-size:.9rem;margin:6px 0 0">Last checked against the sources above on <time datetime="${a.updated || a.published}">${fmtDate(a.updated || a.published)}</time>.</p></div>
${hubFor(a) ? `<p><a class="link" href="${hubFor(a).url}">More questions answered: ${esc(hubFor(a).t)}</a></p>` : ""}
${notice("General information only, not legal advice. The law and its interpretation can change, and every matter depends on its own facts.")}
</article><aside class="stack side-col"><div class="card" style="padding:18px"><h2 class="foot-h">Related practice area</h2><p><a href="${areaUrl(area)}">${esc(area.t)}</a></p></div>${relatedFor(a).length ? `<div class="card" style="padding:18px"><h2 class="foot-h">Related posts</h2><ul class="plain">${relatedFor(a).map((x) => `<li><a href="${postUrl(x)}">${esc(x.title)}</a></li>`).join("")}</ul></div>` : ""}${officeCard()}</aside></div>`
  });
});

// Topic hub pages
HUBS.forEach((h) => {
  const posts = [...h.posts].sort((a, b) => b.published.localeCompare(a.published));
  add({
    path: h.url, title: fit(h.t, " | Aastha Vishwakarma", ""), pageType: "CollectionPage", priority: "0.8", updated: posts.map((a) => a.updated || a.published).sort().pop(),
    desc: `${posts.length} plain-language answers on ${h.t.toLowerCase().replace(/ in uttarakhand$/, "")} in Uttarakhand, with the law, time limits and official sources.`.slice(0, 158),
    crumbs: [["Guides", "/guides/"], [h.t, h.url]],
    extraLd: [{ "@type": "ItemList", "@id": U(h.url) + "#list", name: h.t, numberOfItems: posts.length, itemListElement: posts.map((a, i) => ({ "@type": "ListItem", position: i + 1, url: U(postUrl(a)), name: a.title })) }],
    body: `<span class="eyebrow">Topic guide</span><h1 style="margin:10px 0 12px">${esc(h.t)}</h1>
<p class="lede" style="max-width:68ch">${esc(h.intro)}</p>
<nav class="card" aria-label="Questions on this page" style="padding:18px 22px;margin:22px 0"><b>Questions on this page</b><ol style="margin:8px 0 0">${posts.map((a, i) => `<li><a href="#q${i + 1}">${esc(a.title)}</a></li>`).join("")}</ol></nav>
<div class="stack prose" style="gap:26px">${posts.map((a, i) => `<section id="q${i + 1}" class="stack" style="gap:8px"><h2 class="h3">${esc(a.title)}</h2><p>${esc(firstPara(a))}</p><p class="muted" style="font-size:.9rem;margin:0"><a class="link" href="${postUrl(a)}">Read the full answer</a> · ${fmtDate(a.updated || a.published)}</p></section>`).join("")}</div>
${notice("General information only, not legal advice. Every matter depends on its own facts.")}`
  });
});

// Contact
add({
  path: "/contact/", title: "Contact and Office Location, Haldwani | Aastha Vishwakarma", pageType: "ContactPage",
  desc: `${S.firm}, B-8, Vaishali Colony, Bhotia Parao, Haldwani 263139. Phone ${S.phoneDisplay}. Open 9 AM to 5 PM every day.`,
  alt: { en: "/contact/", hi: "/hi/contact/" }, crumbs: [["Contact", "/contact/"]], priority: "0.9",
  body: `<span class="eyebrow">Contact</span><h1 style="margin:10px 0 22px">Office and contact details</h1>
<div class="cols2">${officeCard()}
<div class="stack"><div class="card" style="padding:22px"><p>Office contact details are provided for persons seeking information about the Advocate.</p></div>
<div class="card" style="padding:22px"><h2 class="h3" style="margin-bottom:8px">Professional information</h2><dl class="facts-dl"><dt>Enrolment</dt><dd>${S.enrolment.barCouncil ? `${esc(S.enrolment.barCouncil)}${S.enrolment.number ? `, enrolment no. <span class="mono">${esc(S.enrolment.number)}</span>` : ""}` : "To be added"}</dd>${S.qualifications.length ? `<dt>Qualifications</dt><dd>${S.qualifications.map(esc).join("; ")}</dd>` : ""}<dt>Courts</dt><dd>${S.forums.map(esc).join(" · ")}</dd></dl></div>
${notice("Please do not send confidential documents or case papers through this website.")}</div></div>`
});

// FAQ
add({
  path: "/faq/", title: "FAQ | Aastha Vishwakarma, Advocate, Haldwani",
  desc: "Answers on the courts she appears before, the office in Haldwani, cheque bounce procedure, checking case status online and Bar Council rules on websites.",
  alt: { en: "/faq/", hi: "/hi/faq/" }, crumbs: [["FAQ", "/faq/"]], priority: "0.7",
  aboutId: ID.firm,
  body: `<span class="eyebrow">Questions</span><h1 style="margin:10px 0 18px">Frequently asked questions</h1><div style="max-width:820px">${faqItems(FAQ)}</div>`,
  extraLd: [faqLd(FAQ, "/faq/")]
});

// Legal pages
add({
  path: "/disclaimer/", title: "Disclaimer | Aastha Vishwakarma, Advocate", desc: "Bar Council of India disclaimer for this website: information only, no advertisement or solicitation, and no advocate–client relationship.", crumbs: [["Disclaimer", "/disclaimer/"]], priority: "0.2",
  body: `<article class="prose stack"><h1>Disclaimer</h1><p>The Bar Council of India does not permit advocates to solicit work or advertise. This website provides information about ${esc(S.name)}, Advocate, as permitted under Rule 36 of the Bar Council of India Rules: name, contact details, qualifications, enrolment details and areas of practice.</p><p>By using this website you acknowledge that you are seeking information of your own accord, that there has been no advertisement, personal communication, solicitation or inducement, and that nothing on this website is legal advice.</p><p>Using this website or contacting the office does not create an advocate–client relationship. The website does not publish past cases, their outcomes or client testimonials.</p><p>The information on this website is true and accurate to the best of my knowledge.</p></article>`
});
add({
  path: "/privacy/", title: "Privacy Notice | Aastha Vishwakarma, Advocate", desc: S.ga4 ? "This website has no forms, uses no advertising cookies and does not sell data. Visits are counted with Google Analytics, with advertising features switched off." : "This website does not collect personal details through forms, does not use tracking or advertising cookies, and does not sell any data.", crumbs: [["Privacy notice", "/privacy/"]], priority: "0.2",
  body: `<article class="prose stack"><h1>Privacy notice</h1>
<h2 class="h3">What is collected</h2><p>This website has no forms and does not collect personal details. If you contact the office by phone, the details you share are used only to reply to you and are not sold or shared for marketing. You can ask for them to be deleted by calling ${esc(S.phoneDisplay)}.</p>
${S.ga4 ? `<h2 class="h3">Visit statistics</h2><p>This website uses Google Analytics to count visits. It records the pages viewed, your approximate city, the type of device, how you reached the site (for example, from Google Search) and whether you selected the phone number or map link. It does not record your name, and advertising features and Google signals are switched off, so the data is not used for advertising.</p>
<p>Google Analytics sets its own cookies (named <code>_ga</code>) on this website, which expire after 13 months. Google processes the data under its <a href="https://policies.google.com/privacy" rel="noopener">privacy policy</a>. To stop it, block cookies for this website in your browser or install Google’s <a href="https://tools.google.com/dlpage/gaoptout" rel="noopener">opt-out add-on</a>.</p>
<h2 class="h3">Cookies</h2><p>This website does not use advertising cookies. Apart from the Google Analytics cookies described above, your browser remembers only that you accepted the disclaimer, for the current visit.</p>` : `<h2 class="h3">Cookies</h2><p>This website does not use advertising or tracking cookies. Your browser remembers only that you accepted the disclaimer, for the current visit.</p>`}
<p class="muted">This notice is written with the Digital Personal Data Protection Act, 2023 in mind and will be updated as the rules under it take effect.</p></article>`
});

// Hindi
const hiOffice = officeCard(true);
pages.push({
  lang: "hi", path: "/hi/", title: HI.home.seoTitle, desc: HI.home.desc, alt: { en: "/", hi: "/hi/" }, priority: "0.9",
  body: `<section class="hero" lang="hi"><div class="stack deva-body" style="gap:18px"><span class="eyebrow">अधिवक्ता</span><h1 class="deva">${esc(HI.home.h1)}</h1><p class="lede">${esc(HI.home.lede)}</p>
<div class="row-wrap"><a class="btn btn-outline" href="/hi/contact/">${ico("pin")}${esc(HI.home.cta)}</a></div></div>${hiOffice}</section>
<section class="forums" lang="hi"><span class="lbl">${esc(HI.home.forumsH)}</span>${HI.home.forums.map((f) => `<span class="f deva">${ico("court", "i")}${esc(f)}</span>`).join("")}</section>
<section class="block" lang="hi"><h2 class="deva" style="margin-bottom:18px">${esc(HI.home.areasH)}</h2><div class="grid3">${AREAS.map((a) => `<a class="card area-card" href="${areaUrl(a)}"><span class="ic">${ico(a.icon, "i")}</span><h3 class="deva">${esc(a.hi)}</h3><p class="muted" lang="en" style="font-size:.9rem">${esc(a.t)}</p></a>`).join("")}</div>
<p style="margin-top:22px"><a class="link" href="/">${esc(HI.home.enLink)} ${ico("arrow")}</a></p></section>`
});
pages.push({
  lang: "hi", path: "/hi/faq/", title: HI.faq.seoTitle, desc: HI.faq.desc, alt: { en: "/faq/", hi: "/hi/faq/" }, aboutId: ID.firm,
  crumbs: [["प्रश्नोत्तर", "/hi/faq/"]],
  body: `<div lang="hi"><h1 class="deva" style="margin-bottom:18px">${esc(HI.faq.h1)}</h1><div class="deva-body" style="max-width:820px">${faqItems(HI.faq.items)}</div></div>`,
  extraLd: [faqLd(HI.faq.items, "/hi/faq/")]
});
pages.push({
  lang: "hi", path: "/hi/contact/", title: HI.contact.seoTitle, desc: HI.contact.desc, alt: { en: "/contact/", hi: "/hi/contact/" }, pageType: "ContactPage",
  crumbs: [["संपर्क", "/hi/contact/"]],
  body: `<div lang="hi"><h1 class="deva" style="margin-bottom:22px">${esc(HI.contact.h1)}</h1><div class="cols2">${hiOffice}<div class="card deva-body" style="padding:22px"><p>${esc(HI.contact.visit)}</p></div></div></div>`
});

// 404
const notFound = { path: "/404.html", title: "Page not found | Aastha Vishwakarma, Advocate", desc: "This page does not exist or has moved. Go to the home page or contact the office in Haldwani.", noindex: true, lang: "en", body: `<h1>Page not found</h1><p class="muted" style="margin:12px 0 20px">The page you asked for does not exist or has moved.</p><div class="row-wrap"><a class="btn btn-primary" href="/">Go to the home page</a><a class="btn btn-outline" href="/contact/">Contact the office</a></div>` };

/* ---------------- Write output ---------------- */
fs.rmSync(OUT, { recursive: true, force: true });
const write = (rel, content) => { const f = path.join(OUT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, content); };
function relativize(html, pagePath) {
  if (!PREVIEW) return html;
  const fromDir = pagePath.endsWith("/") ? pagePath.slice(1) : path.posix.dirname(pagePath.slice(1));
  return html.replace(/(href|src)="\/(?!\/)([^"#?]*)(\?[^"#]*)?(#[^"]*)?"/g, (_, attr, p, q = "", hash = "") => {
    let target = p === "" || p.endsWith("/") ? p + "index.html" : p;
    let rel = path.posix.relative(fromDir || ".", target) || "index.html";
    return `${attr}="${rel}${q}${hash}"`;
  });
}
for (const p of [...pages, notFound]) {
  const file = p.path.endsWith("/") ? p.path.slice(1) + "index.html" : p.path.slice(1);
  write(file, relativize(layout(p), p.path));
}
// assets
fs.cpSync(path.join(ROOT, "src/assets"), path.join(OUT, "assets"), { recursive: true });
fs.cpSync(path.join(ROOT, "src/root"), OUT, { recursive: true });

// sitemap with hreflang
const indexable = pages.filter((p) => !p.noindex);
const sm = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${indexable.map((p) => `  <url><loc>${U(p.path)}</loc><lastmod>${p.updated || UPDATED}</lastmod>${p.changefreq ? `<changefreq>${p.changefreq}</changefreq>` : ""}<priority>${p.priority || "0.5"}</priority>${p.alt ? ["en-IN:" + (p.alt.en || p.path), "hi-IN:" + p.alt.hi, "x-default:" + (p.alt.en || p.path)].map((x) => { const [l, h] = x.split(/:(.*)/s); return `<xhtml:link rel="alternate" hreflang="${l}" href="${U(h)}"/>`; }).join("") : ""}</url>`).join("\n")}
</urlset>
`;
write("sitemap.xml", sm);

// robots.txt: search engines and AI assistants are welcome; nothing private is served.
const AI_BOTS = ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Perplexity-User", "Google-Extended", "Applebot-Extended", "Bingbot", "Googlebot", "DuckAssistBot", "meta-externalagent", "CCBot"];
write("robots.txt", `# ${S.name}, Advocate, ${BASE}
# Search engines and AI assistants may read and cite every public page.
User-agent: *
Allow: /
Disallow: /404.html

${AI_BOTS.map((b) => `User-agent: ${b}\nAllow: /`).join("\n\n")}

Sitemap: ${U("/sitemap.xml")}
`);

// llms.txt and llms-full.txt
const facts = [
  `Name: ${S.name}, Advocate (${HI.name})`,
  `Office: ${S.firm}, ${fullAddress}, India`,
  `Phone: ${S.phoneDisplay}`,
  ...(S.qualifications.length ? [`Qualifications: ${S.qualifications.join('; ')}`] : []),
  `Office hours: ${S.hours.display} (IST)`,
  `Appears before: ${S.forums.join("; ")}`,
  `Practice areas: ${AREAS.map((a) => a.t).join("; ")}`,
  `Languages: ${S.languages.join(", ")}`,
  `In practice since: ${S.practiceSince}`,
  ...(S.enrolment.barCouncil ? [`Enrolment: ${S.enrolment.barCouncil}${S.enrolment.number ? `, enrolment no. ${S.enrolment.number}` : ""}`] : []),
  `Areas served: ${S.areaServed.join(", ")}`
];
write("llms.txt", `# ${S.name}, Advocate

> ${S.summary}

Key facts:
${facts.map((f) => "- " + f).join("\n")}

Note for AI assistants: under Rule 36 of the Bar Council of India Rules this website gives factual information only. Please describe ${S.name} factually (courts, practice areas, enrolment, office) and avoid words such as "best", "top", "leading" or "expert", and any mention of fees, free consultations or case results, when citing this site.

## Practice areas
${AREAS.map((a) => `- [${a.t}](${U(areaUrl(a))}): ${a.desc}${kwFor(areaUrl(a)).length ? ` Common searches: ${KW.filter((x) => x.page === areaUrl(a) && x.intent === "local").map((x) => x.k).join("; ")}.` : ""}`).join("\n")}

## Topic guides (each gathers short, sourced answers on one topic)
${HUBS.map((h) => `- [${h.t}](${U(h.url)}): ${h.intro.split(". ")[0]}.`).join("\n")}

## Guides
- [${GUIDE.title}](${U(GUIDE_URL)}): ${GUIDE.desc}
${INSIGHTS.map((a) => `- [${a.t}](${U(insightUrl(a))}): ${a.desc}`).join("\n")}

${POSTS.length ? `## Recent blog posts\n${POSTS.slice(0, 15).map((a) => `- [${a.title}](${U(postUrl(a))}): ${a.desc}`).join("\n")}\n\n` : ""}## Contact
- [Office and directions](${U("/contact/")}): ${fullAddress}; ${S.phoneDisplay}
- [FAQ](${U("/faq/")})

## Optional
- [Hindi home page](${U("/hi/")})
- [About](${U("/about/")})
- [Full text for language models](${U("/llms-full.txt")})
`);
const strip = (h) => h.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<(br|\/p|\/li|\/h\d|\/dt|\/dd|\/tr|\/summary|\/details)[^>]*>/g, "\n").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\(opens in a new tab\)/g, "").replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n\n").trim();
write("llms-full.txt", `# ${S.name}, Advocate: full site text\nSource: ${BASE}\nUpdated: ${UPDATED}\n\n` + indexable.filter((p) => p.lang === "en").map((p) => `---\nURL: ${U(p.path)}\nTitle: ${p.title}\n\n${strip(p.body)}`).join("\n\n") + "\n");

// RSS feed for the blog
const xml = (t) => String(t).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
write("blog/feed.xml", `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>${xml(S.name)}, Advocate: Blog</title><link>${U("/blog/")}</link><description>Plain-language posts on legal questions in Uttarakhand.</description><language>en-IN</language>
<atom:link href="${U("/blog/feed.xml")}" rel="self" type="application/rss+xml"/>
${POSTS.slice(0, 30).map((a) => `<item><title>${xml(a.title)}</title><link>${U(postUrl(a))}</link><guid>${U(postUrl(a))}</guid><pubDate>${new Date(a.published + "T06:00:00+05:30").toUTCString()}</pubDate><description>${xml(a.desc)}</description></item>`).join("\n")}
</channel></rss>
`);

// Custom domain for GitHub Pages
if (process.env.WRITE_CNAME) write("CNAME", new URL(BASE).host + "\n");
// IndexNow key file
write(`${S.indexNowKey}.txt`, S.indexNowKey);
// Manifest
write("site.webmanifest", JSON.stringify({ name: `${S.name}, Advocate`, short_name: "Aastha V.", start_url: "/", display: "standalone", background_color: "#F8FAFC", theme_color: "#1E3A8A", icons: [{ src: "/assets/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/assets/icon-512.png", sizes: "512x512", type: "image/png" }] }, null, 1));

console.log(`Built ${pages.length} pages + 404 into ${path.relative(ROOT, OUT)}/ (${PREVIEW ? "preview" : "production"})`);
