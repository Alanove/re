/**
 * Runtime HTML renderer for LiteWeb — JSON data + shared layout/SEO chrome.
 * Blog and portfolio bodies are built from data/*.json; other routes use
 * pre-generated html/ bodies wrapped in fresh layout until full JSON builders land.
 */
const fs = require("fs");
const path = require("path");
const { page, SHOW_PORTFOLIO } = require("../layout");
const {
  seoHead,
  blogPostingNode,
  absUrl,
} = require("../seo");
const { LOCALES, SHOW_ARABIC } = require("../i18n");

const ROOT = path.join(__dirname, "..", "..");
const DATA_DIR = path.join(ROOT, "data");
const HTML_DIR = path.join(ROOT, "html");

const FILE_META = {
  "index.html": { routeKey: "index", active: "home", darkFooter: true },
  "services.html": { routeKey: "services", active: "services" },
  "how-we-work.html": { routeKey: "how-we-work", active: "" },
  "portfolio.html": { routeKey: "portfolio", active: "portfolio" },
  "blog.html": { routeKey: "blog", active: "blog" },
  "pricing.html": { routeKey: "pricing", active: "pricing" },
  "about.html": { routeKey: "about", active: "about" },
  "products.html": { routeKey: "products", active: "products" },
  "contact.html": { routeKey: "contact", active: "contact" },
  "start-a-project.html": { routeKey: "start-a-project", active: "contact" },
  "404.html": { routeKey: "404", active: "", noindex: true },
  "product-company-website.html": { routeKey: "product-company-website", active: "products" },
  "product-e-commerce.html": { routeKey: "product-e-commerce", active: "products" },
  "product-listings-platform.html": { routeKey: "product-listings-platform", active: "products" },
  "product-erp.html": { routeKey: "product-erp", active: "products" },
  "product-accounting.html": { routeKey: "product-accounting", active: "products" },
  "product-family-finance.html": { routeKey: "product-family-finance", active: "products" },
  "product-compound-manager.html": { routeKey: "product-compound-manager", active: "products" },
  "product-hospital-management.html": { routeKey: "product-hospital-management", active: "products" },
  "product-mobile-apps.html": { routeKey: "product-mobile-apps", active: "products" },
  "product-local-ai.html": { routeKey: "product-local-ai", active: "products" },
  "product-ai-agents.html": { routeKey: "product-ai-agents", active: "products" },
  "product-custom-software.html": { routeKey: "product-custom-software", active: "products" },
};

const PAGE_KEY_BY_ROUTE = {
  index: "home",
  services: "services",
  "how-we-work": "howWeWork",
  pricing: "pricing",
  about: "about",
  products: "products",
  contact: "contact",
  "start-a-project": "project",
  404: "notFound",
  "product-e-commerce": "productEcommerce",
  "product-listings-platform": "productListings",
  "product-erp": "productErp",
  "product-accounting": "productAccounting",
  "product-family-finance": "productFamilyFinance",
  "product-compound-manager": "productCompound",
  "product-hospital-management": "productHospital",
  "product-mobile-apps": "productMobile",
  "product-local-ai": "productLocalAi",
  "product-custom-software": "productCustom",
};

let dataCache = null;

function readJson(name) {
  const file = path.join(DATA_DIR, name);
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function pick(localized, locale) {
  if (localized === null || localized === undefined) return "";
  if (typeof localized !== "object" || Array.isArray(localized)) return String(localized);
  if (Object.prototype.hasOwnProperty.call(localized, "en") || Object.prototype.hasOwnProperty.call(localized, "ar")) {
    return localized[locale] ?? localized.en ?? localized.ar ?? "";
  }
  return "";
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function icon(name, extraClass = "") {
  const directional = new Set(["arrow_forward", "arrow_back", "chevron_left", "chevron_right"]);
  const parts = ["material-symbols-outlined"];
  if (extraClass) parts.push(extraClass);
  if (directional.has(name)) parts.push("icon-dir");
  return `<span class="${parts.join(" ")}" aria-hidden="true">${name}</span>`;
}

function localeByCode(code) {
  return LOCALES.find((item) => item.code === code) || LOCALES[0];
}

function loadData() {
  if (!dataCache) {
    dataCache = {
      settings: readJson("settings.json"),
      blog: readJson("blog.json"),
      portfolio: readJson("portfolio.json"),
      pages: readJson("pages.json"),
    };
    if (dataCache.settings.siteUrl) {
      process.env.SITE_URL = dataCache.settings.siteUrl;
    }
    if (dataCache.settings.publicEmail) {
      process.env.PUBLIC_EMAIL = dataCache.settings.publicEmail;
    }
    if (dataCache.settings.phone) {
      process.env.PHONE = dataCache.settings.phone;
    }
    const social = dataCache.settings.social || {};
    if (social.facebook) process.env.FACEBOOK = social.facebook;
    if (social.x) process.env.X = social.x;
    if (social.instagram) process.env.INSTAGRAM = social.instagram;
  }
  return dataCache;
}

function clearCache() {
  dataCache = null;
}

function staticHtmlPath(locale, file) {
  if (locale === "ar") return path.join(HTML_DIR, "ar", file);
  return path.join(HTML_DIR, file);
}

function extractMainBody(html) {
  const open = html.indexOf('<main class="page-main" id="main">');
  if (open === -1) return html;
  const start = open + '<main class="page-main" id="main">'.length;
  const close = html.indexOf("</main>", start);
  if (close === -1) return html;
  return html.slice(start, close).trim();
}

function readFallbackBody(locale, file) {
  const fullPath = staticHtmlPath(locale, file);
  if (!fs.existsSync(fullPath)) return "";
  return extractMainBody(fs.readFileSync(fullPath, "utf8"));
}

function pageMetaFromJson(data, routeKey, localeCode, file) {
  const pageKey = PAGE_KEY_BY_ROUTE[routeKey];
  const section = pageKey ? data.pages[pageKey] : null;
  const locale = typeof localeCode === "string" ? localeByCode(localeCode) : localeCode;
  const code = locale.code;
  const t = locale.copy || {};
  if (routeKey === "portfolio") {
    const pf = t.portfolioPage || {};
    return {
      title: pf.title || "Portfolio | LiteWeb",
      description: pf.description || "",
      breadcrumbs: [
        { name: pick(data.pages.home?.crumb, code) || t.home?.crumb || "Home", file: "index.html" },
        { name: pf.crumb || pf.heading || "Portfolio", file },
      ],
      image: "images/portfolio/ai-social-feed.jpg",
    };
  }
  if (!section) return null;
  return {
    title: pick(section.title, code),
    description: pick(section.description, code),
    breadcrumbs: [
      { name: pick(data.pages.home?.crumb, code) || t.home?.crumb || "Home", file: "index.html" },
      ...(section.crumb ? [{ name: pick(section.crumb, code), file }] : []),
    ],
    image: section.heroImage ? pick(section.heroImage, code) : undefined,
  };
}

function publishedPosts(blog) {
  return (blog.posts || [])
    .filter((post) => post.status === "published")
    .sort((a, b) => String(b.dateIso).localeCompare(String(a.dateIso)));
}

function localizePost(post, locale) {
  const file = `${post.slug}.html`;
  return {
    ...post,
    file,
    title: pick(post.title, locale),
    pageTitle: pick(post.pageTitle, locale),
    description: pick(post.description, locale),
    excerpt: pick(post.excerpt, locale),
    category: pick(post.category, locale),
    date: pick(post.date, locale),
    imageAlt: pick(post.imageAlt, locale),
    intro: pick(post.intro, locale),
    contentHtml: pick(post.content, locale) || post.contentHtml || "",
    visitLabel: pick(post.visitLabel, locale),
    heroImage: post.heroImage || post.image,
  };
}

function buildBlogIndexBody(data, locale) {
  const blogCopy = data.blog.index || {};
  const idx = {
    eyebrow: pick(blogCopy.eyebrow, locale),
    heading: pick(blogCopy.heading, locale),
    lead: pick(blogCopy.lead, locale),
    readPost: pick(blogCopy.readPost, locale),
    published: pick(blogCopy.published, locale),
    minRead: pick(blogCopy.minRead, locale),
  };
  const posts = publishedPosts(data.blog).map((p) => localizePost(p, locale));

  function blogImage(post) {
    const src = post.heroImage || `images/portfolio/${post.portfolioId || post.id}.jpg`;
    return String(src).replace(/^\//, "");
  }

  function blogCard(post, featured) {
    const media = `<a class="${featured ? "blog-featured__media" : "blog-card__media"}" href="${post.file}">
    <img src="${locale.code === "ar" ? "../" : ""}${blogImage(post)}" alt="${escapeHtml(post.imageAlt)}"${featured ? ' fetchpriority="high"' : ' loading="lazy"'}>
  </a>`;
    const metaBits = [
      post.readMinutes ? idx.minRead.replace("{n}", String(post.readMinutes)) : "",
      `${idx.published} <time datetime="${escapeHtml(post.dateIso)}">${escapeHtml(post.date)}</time>`,
    ]
      .filter(Boolean)
      .join(" · ");
    if (featured) {
      return `<article class="blog-featured">
  ${media}
  <div class="blog-featured__body">
    <p class="blog-featured__cat">${escapeHtml(post.category)}</p>
    <h2 class="headline-md mb-sm"><a href="${post.file}">${escapeHtml(post.title)}</a></h2>
    <p class="body-md mb-md">${escapeHtml(post.excerpt)}</p>
    <p class="body-sm">${metaBits}</p>
    <p class="mt-xl"><a class="btn btn--primary" href="${post.file}">${idx.readPost} ${icon("arrow_forward")}</a></p>
  </div>
</article>`;
    }
    return `<article class="blog-card">
  ${media}
  <div class="blog-card__body">
    <p class="blog-card__cat">${escapeHtml(post.category)}</p>
    <h2 class="blog-card__title"><a href="${post.file}">${escapeHtml(post.title)}</a></h2>
    <p class="card__text">${escapeHtml(post.excerpt)}</p>
    <p class="body-sm mt-md"><time datetime="${escapeHtml(post.dateIso)}">${escapeHtml(post.date)}</time></p>
  </div>
</article>`;
  }

  return `<section class="section">
  <div class="container">
    <div class="max-w-3xl">
      <span class="eyebrow eyebrow--green">${idx.eyebrow}</span>
      <h1 class="headline-xl mb-md">${idx.heading}</h1>
      <p class="body-lg max-w-2xl">${idx.lead}</p>
    </div>
  </div>
</section>

<section class="section section--tight">
  <div class="container">
    ${posts[0] ? blogCard(posts[0], true) : ""}
    ${
      posts.length > 1
        ? `<div class="portfolio-grid mt-xl">
      ${posts.slice(1).map((post) => blogCard(post, false)).join("\n")}
    </div>`
        : ""
    }
  </div>
</section>`;
}

function buildBlogPostBody(data, post, locale) {
  const blogCopy = data.blog.index || {};
  const blog = {
    published: pick(blogCopy.published, locale),
    minRead: pick(blogCopy.minRead, locale),
    visitSite: pick(blogCopy.visitSite, locale),
    seePortfolio: pick(blogCopy.seePortfolio, locale),
    allPosts: pick(blogCopy.allPosts, locale),
    readStory: pick(blogCopy.readStory, locale),
  };
  const t = localeByCode(locale).copy;
  const localized = localizePost(post, locale);
  const portfolioSite = (data.portfolio.sites || []).find((s) => s.id === (post.portfolioId || post.siteId));
  const liveUrl = localized.visitUrl || portfolioSite?.url || "";
  const portfolioCategory = portfolioSite?.category || "ai";
  const prefix = locale === "ar" ? "../" : "";
  const img = String(localized.heroImage || `images/portfolio/${post.portfolioId || post.id}.jpg`).replace(/^\//, "");
  const bodyHtml = localized.contentHtml || "";
  const visit = liveUrl
    ? `<a class="btn btn--primary" href="${escapeHtml(liveUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(localized.visitLabel || blog.visitSite)} ${icon("open_in_new")}</a>`
    : "";
  return `<section class="section">
  <div class="container">
    <article class="article">
      <p class="article__meta">
        <span>${escapeHtml(localized.category)}</span>
        <span>${blog.published} <time datetime="${escapeHtml(localized.dateIso)}">${escapeHtml(localized.date)}</time></span>${
          localized.readMinutes ? `<span>${blog.minRead.replace("{n}", String(localized.readMinutes))}</span>` : ""
        }
      </p>
      <h1 class="headline-xl mb-md">${escapeHtml(localized.title)}</h1>
      <p class="body-lg mb-lg">${escapeHtml(localized.intro)}</p>
      <div class="article__hero">
        <img src="${prefix}${img}" alt="${escapeHtml(localized.imageAlt)}">
      </div>
      <div class="article__body">
        ${bodyHtml}
      </div>
      <div class="article__actions">
        ${visit}
        <a class="btn btn--outline" href="portfolio.html?category=${escapeHtml(portfolioCategory)}">${blog.seePortfolio}</a>
        <a class="btn btn--outline" href="start-a-project.html">${t.nav.startProject}</a>
      </div>
      <p class="mt-xl"><a href="blog.html">${icon("arrow_back")} ${blog.allPosts}</a></p>
    </article>
  </div>
</section>`;
}

function buildPortfolioBody(data, locale) {
  const t = localeByCode(locale).copy;
  const pf = t.portfolioPage || {};
  const ui = data.portfolio.ui || {};
  const prefix = locale === "ar" ? "../" : "";
  const categories = data.portfolio.categories || [];
  const sites = (data.portfolio.sites || []).filter((s) => s.status !== "draft");

  function categoryLabel(id) {
    const cat = categories.find((c) => c.id === id);
    return cat ? pick(cat.label, locale) : id;
  }

  const blogCopy = data.blog.index || {};

  function portfolioCard(site) {
    const name = pick(site.name, locale);
    const description = pick(site.description, locale);
    const alt = pick(ui.screenshotAlt, locale).replace("{name}", name);
    const visit = pick(ui.visitSite, locale);
    const story = site.blogSlug
      ? `<a class="portfolio-card__link" href="${escapeHtml(site.blogSlug)}.html">${pick(blogCopy.readStory, locale) || t.blog?.readStory} ${icon("arrow_forward")}</a>`
      : "";
    return `<article class="portfolio-card" data-category="${site.category}">
  <a class="portfolio-card__media" href="${escapeHtml(site.url)}" target="_blank" rel="noopener noreferrer">
    <img src="${prefix}images/portfolio/${site.id}.jpg" alt="${escapeHtml(alt)}" loading="lazy">
  </a>
  <span class="portfolio-card__meta">${escapeHtml(categoryLabel(site.category))}</span>
  <h3 class="portfolio-card__title">${escapeHtml(name)}</h3>
  <p class="portfolio-card__text">${escapeHtml(description)}</p>
  <a class="portfolio-card__link" href="${escapeHtml(site.url)}" target="_blank" rel="noopener noreferrer">${visit} ${icon("open_in_new")}</a>
  ${story}
</article>`;
  }

  return `<section class="section">
  <div class="container">
    <div class="max-w-3xl">
      <span class="eyebrow eyebrow--green">${pf.eyebrow}</span>
      <h1 class="headline-xl mb-md">${pf.heading}</h1>
      <p class="body-lg max-w-2xl">${pf.lead}</p>
    </div>
  </div>
</section>

<section class="section section--tight">
  <div class="container">
    <div class="btn-group mb-xl" data-portfolio-filters>
      <button class="filter-chip is-active" type="button" data-category="">${pick(ui.all, locale) || t.portfolio?.all}</button>
      ${categories.map((cat) => `<button class="filter-chip" type="button" data-category="${cat.id}">${escapeHtml(categoryLabel(cat.id))}</button>`).join("\n      ")}
    </div>
    <div class="portfolio-grid" data-portfolio-grid>
      ${sites.map((site) => portfolioCard(site)).join("\n")}
    </div>
    <p class="portfolio-empty body-md text-center" data-portfolio-empty hidden>${pick(ui.empty, locale) || t.portfolio?.empty}</p>
  </div>
</section>

<section class="cta-banner">
  <div class="container">
    <h2>${pf.ctaTitle}</h2>
    <p>${pf.ctaText}</p>
    <a class="btn btn--white btn--lg" href="start-a-project.html">${t.common?.startProject || t.nav.startProject}</a>
  </div>
</section>`;
}

function renderDocument(opts) {
  const locale = typeof opts.locale === "string" ? localeByCode(opts.locale) : opts.locale;
  const file = opts.file || "index.html";
  const extraHead = seoHead({
    file,
    title: opts.title,
    description: opts.description,
    image: opts.image,
    type: opts.ogType || "website",
    breadcrumbs: opts.breadcrumbs || [],
    extraJsonLd: opts.extraJsonLd || [],
    noindex: Boolean(opts.noindex),
    locale,
  });
  return page({
    title: opts.title,
    active: opts.active || "",
    body: opts.body,
    darkFooter: Boolean(opts.darkFooter),
    extraHead,
    locale,
    file,
  });
}

function renderRoute(localeCode, routeKey) {
  const data = loadData();
  const locale = localeByCode(localeCode);
  let key = routeKey;
  let slug = null;
  if (routeKey.startsWith("blogPost:")) {
    slug = routeKey.slice("blogPost:".length);
    key = "blogPost";
  }

  const fileEntry = Object.entries(FILE_META).find(([, meta]) => meta.routeKey === key);
  const file = slug ? `${slug}.html` : fileEntry ? fileEntry[0] : `${key}.html`;
  const meta = FILE_META[file] || { active: "", routeKey: key };
  const pageKey = PAGE_KEY_BY_ROUTE[meta.routeKey];
  let body = "";
  let title = "";
  let description = "";
  let image;
  let breadcrumbs = [];
  let extraJsonLd = [];
  let ogType = "website";
  const jsonMeta = pageMetaFromJson(data, meta.routeKey, locale.code, file);

  if (meta.routeKey === "blog") {
    body = buildBlogIndexBody(data, locale.code);
    const posts = publishedPosts(data.blog);
    title = pick(data.blog.index?.title, locale.code);
    description = pick(data.blog.index?.description, locale.code);
    breadcrumbs = [
      { name: pick(data.pages.home?.crumb, locale.code), file: "index.html" },
      { name: pick(data.blog.index?.crumb, locale.code), file },
    ];
    if (posts[0]) {
      const p = localizePost(posts[0], locale.code);
      image = String(p.heroImage || `images/portfolio/${p.portfolioId || p.id}.jpg`).replace(/^\//, "");
    }
  } else if (meta.routeKey === "blogPost" || key === "blogPost") {
    const post = publishedPosts(data.blog).find((p) => p.slug === slug);
    if (!post) return null;
    body = buildBlogPostBody(data, post, locale.code);
    const localized = localizePost(post, locale.code);
    title = localized.pageTitle;
    description = localized.description;
    image = String(localized.heroImage || `images/portfolio/${post.portfolioId || post.id}.jpg`).replace(/^\//, "");
    ogType = "article";
    breadcrumbs = [
      { name: pick(data.pages.home?.crumb, locale.code), file: "index.html" },
      { name: pick(data.blog.index?.crumb, locale.code), file: "blog.html" },
      { name: localized.title, file },
    ];
    extraJsonLd = [
      blogPostingNode({
        headline: localized.title,
        description: localized.description,
        file,
        image,
        datePublished: post.dateIso,
        locale,
      }),
    ];
  } else if (meta.routeKey === "portfolio") {
    body = buildPortfolioBody(data, locale.code);
    if (jsonMeta) {
      ({ title, description, breadcrumbs, image } = jsonMeta);
    }
  } else if (jsonMeta && pageKey && data.pages[pageKey]) {
    body = readFallbackBody(locale.code, file);
    ({ title, description, breadcrumbs, image } = jsonMeta);
  } else {
    body = readFallbackBody(locale.code, file);
    const fallbackPath = staticHtmlPath(locale.code, file);
    if (!body && !fs.existsSync(fallbackPath)) return null;
    const t = locale.copy;
    title = jsonMeta?.title || t.seo?.defaultTitle || "LiteWeb";
    description = jsonMeta?.description || t.seo?.defaultDescription || "";
    breadcrumbs = jsonMeta?.breadcrumbs || [];
    image = jsonMeta?.image;
  }

  return renderDocument({
    locale,
    file,
    title,
    description,
    active: meta.active,
    body,
    image,
    ogType,
    breadcrumbs,
    extraJsonLd,
    noindex: meta.noindex,
    darkFooter: meta.darkFooter,
  });
}

function fileToRouteKey(filename) {
  const base = String(filename || "index.html").replace(/^\//, "");
  if (FILE_META[base]) return FILE_META[base].routeKey;
  if (base.startsWith("blog-") && base.endsWith(".html")) {
    return `blogPost:${base.replace(/\.html$/, "")}`;
  }
  return base.replace(/\.html$/, "");
}

module.exports = {
  pick,
  loadData,
  clearCache,
  renderDocument,
  renderRoute,
  fileToRouteKey,
  FILE_META,
  SHOW_ARABIC,
  LOCALES,
  absUrl,
};