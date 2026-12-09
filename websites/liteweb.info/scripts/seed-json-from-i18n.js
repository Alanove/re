/**
 * One-off: build data/*.json bilingual seeds from scripts/i18n + portfolio-data.
 * Run from websites/liteweb.info: node scripts/seed-json-from-i18n.js
 */
const fs = require("fs");
const path = require("path");
const en = require("./i18n/en");
const ar = require("./i18n/ar");
const { CATEGORIES, sites } = require("./portfolio-data");

const DATA = path.join(__dirname, "..", "data");
fs.mkdirSync(DATA, { recursive: true });

function L(enVal, arVal) {
  return { en: enVal ?? "", ar: arVal ?? "" };
}

function write(name, value) {
  const file = path.join(DATA, name);
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  console.log("wrote", file);
}

function mapPost(enPost, arPost) {
  const contentEn = enPost.contentHtml
    ? enPost.contentHtml
    : [
        ...(enPost.sections || []).flatMap((s) => [`<h2>${s.heading}</h2>`, `<p>${s.text}</p>`]),
        enPost.close ? `<p>${enPost.close}</p>` : "",
      ]
        .filter(Boolean)
        .join("\n");
  const contentAr = arPost.contentHtml
    ? arPost.contentHtml
    : [
        ...(arPost.sections || []).flatMap((s) => [`<h2>${s.heading}</h2>`, `<p>${s.text}</p>`]),
        arPost.close ? `<p>${arPost.close}</p>` : "",
      ]
        .filter(Boolean)
        .join("\n");

  return {
    id: enPost.siteId || enPost.file.replace(/^blog-/, "").replace(/\.html$/, ""),
    slug: enPost.file.replace(/\.html$/, ""),
    status: "published",
    dateIso: enPost.dateIso,
    date: L(enPost.date, arPost.date),
    readMinutes: enPost.readMinutes || null,
    category: L(enPost.category, arPost.category),
    title: L(enPost.title, arPost.title),
    pageTitle: L(enPost.pageTitle, arPost.pageTitle),
    description: L(enPost.description, arPost.description),
    excerpt: L(enPost.excerpt, arPost.excerpt),
    imageAlt: L(enPost.imageAlt, arPost.imageAlt),
    heroImage: `/${enPost.image || `images/portfolio/${enPost.siteId}.jpg`}`,
    portfolioId: enPost.siteId || null,
    visitUrl: null,
    visitLabel: L(enPost.visitLabel || "", arPost.visitLabel || ""),
    intro: L(enPost.intro || "", arPost.intro || ""),
    content: L(contentEn, contentAr),
  };
}

const enPosts = en.blog.posts;
const arPosts = ar.blog.posts;
const posts = enPosts.map((p, i) => {
  const mapped = mapPost(p, arPosts[i]);
  const site = sites.find((s) => s.id === p.siteId);
  if (site) {
    mapped.visitUrl = site.url;
    if (!mapped.visitLabel.en) {
      mapped.visitLabel = L(`Visit ${new URL(site.url).hostname}`, `زيارة ${new URL(site.url).hostname}`);
    }
  }
  return mapped;
});

write("blog.json", {
  index: {
    title: L(en.blog.title, ar.blog.title),
    description: L(en.blog.description, ar.blog.description),
    eyebrow: L(en.blog.eyebrow, ar.blog.eyebrow),
    heading: L(en.blog.heading, ar.blog.heading),
    lead: L(en.blog.lead, ar.blog.lead),
    readPost: L(en.blog.readPost, ar.blog.readPost),
    readStory: L(en.blog.readStory, ar.blog.readStory),
    allPosts: L(en.blog.allPosts, ar.blog.allPosts),
    published: L(en.blog.published, ar.blog.published),
    minRead: L(en.blog.minRead, ar.blog.minRead),
    visitSite: L(en.blog.visitSite, ar.blog.visitSite),
    seePortfolio: L(en.blog.seePortfolio, ar.blog.seePortfolio),
    crumb: L(en.blog.crumb, ar.blog.crumb),
  },
  posts,
});

write("portfolio.json", {
  categories: CATEGORIES.map((cat) => ({
    id: cat.id,
    label: L(en.portfolio.categories[cat.id] || cat.label, ar.portfolio.categories[cat.id] || cat.label),
  })),
  sites: sites.map((site) => ({
    id: site.id,
    url: site.url,
    category: site.category,
    image: `/images/portfolio/${site.id}.jpg`,
    name: L(site.name, site.name),
    description: L(en.portfolio.sites[site.id] || site.description, ar.portfolio.sites[site.id] || site.description),
    blogSlug: site.blogSlug || null,
    status: "published",
  })),
  ui: {
    all: L(en.portfolio.all, ar.portfolio.all),
    empty: L(en.portfolio.empty, ar.portfolio.empty),
    visitSite: L(en.common.visitSite, ar.common.visitSite),
    screenshotAlt: L(en.common.screenshotAlt, ar.common.screenshotAlt),
  },
});

write("settings.json", {
  siteName: "LiteWeb",
  siteUrl: "https://www.liteweb.info",
  publicEmail: "hello@liteweb.info",
  phone: "+96176653348",
  whatsapp: "+96176653348",
  analyticsId: "G-P4TDPW97PN",
  social: {
    facebook: "https://www.facebook.com/liteweb",
    x: "",
    instagram: "",
  },
  nav: Object.fromEntries(Object.keys(en.nav).map((key) => [key, L(en.nav[key], ar.nav[key])])),
  footer: {
    blurb1: L(en.footer.blurb1, ar.footer.blurb1),
    blurb2: L(en.footer.blurb2, ar.footer.blurb2),
    products: L(en.footer.products, ar.footer.products),
    company: L(en.footer.company, ar.footer.company),
    copy: L(en.footer.copy, ar.footer.copy),
  },
  chrome: {
    skipToContent: L(en.skipToContent, ar.skipToContent),
    langNav: L(en.langNav, ar.langNav),
    langEn: L(en.langEn, ar.langEn),
    langAr: L(en.langAr, ar.langAr),
    logoHome: L(en.logoHome, ar.logoHome),
    openMenu: L(en.openMenu, ar.openMenu),
    closeMenu: L(en.closeMenu, ar.closeMenu),
    primaryNav: L(en.primaryNav, ar.primaryNav),
    mobileNav: L(en.mobileNav, ar.mobileNav),
    chatWhatsApp: L(en.chatWhatsApp, ar.chatWhatsApp),
    socialNav: L(en.socialNav, ar.socialNav),
  },
  seo: {
    defaultTitle: L("LiteWeb", "LiteWeb"),
    defaultDescription: L(en.home.description, ar.home.description),
  },
  themeColor: "#3498DB",
});

/** Keep page copy large but structured for CMS editing. */
const pageKeys = [
  "home",
  "services",
  "howWeWork",
  "pricing",
  "about",
  "products",
  "contact",
  "project",
  "notFound",
  "productCompany",
  "productEcommerce",
  "productListings",
  "productErp",
  "productAccounting",
  "productFamilyFinance",
  "productCompound",
  "productHospital",
  "productMobile",
  "productLocalAi",
  "productCustom",
  "productAiAgents",
];

function localizeDeep(enNode, arNode) {
  if (enNode == null) return L("", "");
  if (typeof enNode === "string") return L(enNode, typeof arNode === "string" ? arNode : "");
  if (typeof enNode === "number" || typeof enNode === "boolean") return enNode;
  if (Array.isArray(enNode)) {
    return enNode.map((item, i) => localizeDeep(item, Array.isArray(arNode) ? arNode[i] : undefined));
  }
  if (typeof enNode === "object") {
    const out = {};
    for (const key of Object.keys(enNode)) {
      out[key] = localizeDeep(enNode[key], arNode && arNode[key]);
    }
    return out;
  }
  return enNode;
}

const pages = {};
for (const key of pageKeys) {
  if (en[key] && ar[key]) {
    pages[key] = localizeDeep(en[key], ar[key]);
  }
}

write("pages.json", pages);
write("inquiries.json", []);
write("redirects.json", []);

console.log("seed complete");
