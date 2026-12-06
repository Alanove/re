const { buildScheduleXlsx } = require("./oceanair-xlsx");

function wwaConfig() {
  return {
    base: process.env.WWA_API_BASE || "https://api.wwalliance.com",
    user: process.env.WWA_USERNAME || "",
    pass: process.env.WWA_PASSWORD || "",
  };
}

let cachedToken = "";
let tokenExpiresAt = 0;

const buckets = new Map();
const portCache = new Map();
const PORT_CACHE_TTL_MS = 15 * 60 * 1000;

function rateLimit(ip, limit = 60, windowMs = 60_000) {
  const now = Date.now();
  const key = String(ip || "unknown");
  let bucket = buckets.get(key);
  if (!bucket || now - bucket.start > windowMs) {
    bucket = { start: now, count: 0 };
    buckets.set(key, bucket);
  }
  bucket.count += 1;
  return bucket.count <= limit;
}

function text(value) {
  return String(value || "").trim();
}

function isoDate(d) {
  return d.toISOString().slice(0, 10);
}

function defaultDateWindow() {
  const today = new Date();
  const to = new Date(today);
  to.setDate(to.getDate() + 56);
  return { from: isoDate(today), to: isoDate(to) };
}

function cleanDate(v, fallback) {
  const s = text(v);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : fallback;
}

async function readJson(res) {
  const raw = await res.text();
  try {
    return JSON.parse(raw);
  } catch {
    return { raw };
  }
}

async function login(force = false) {
  if (!force && cachedToken && Date.now() < tokenExpiresAt) return cachedToken;
  const { base, user, pass } = wwaConfig();
  if (!user || !pass) {
    const err = new Error("WWA credentials are not configured on the server.");
    err.status = 503;
    throw err;
  }
  const res = await fetch(`${base}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ username: user, password: pass }),
  });
  const data = await readJson(res);
  const token = data?.data?.result?.auth_token || data?.auth_token || data?.token;
  if (!res.ok || !token) {
    const err = new Error("Could not authenticate with the sailing/tracking service.");
    err.status = 502;
    throw err;
  }
  cachedToken = String(token);
  tokenExpiresAt = Date.now() + 25 * 60 * 1000;
  return cachedToken;
}

async function wwaPost(path, body, retried = false) {
  const { base } = wwaConfig();
  const token = await login(retried);
  const res = await fetch(`${base}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: token,
    },
    body: JSON.stringify(body),
  });
  if ((res.status === 401 || res.status === 403) && !retried) {
    cachedToken = "";
    tokenExpiresAt = 0;
    return wwaPost(path, body, true);
  }
  const data = await readJson(res);
  if (!res.ok) {
    const err = new Error(data?.message || data?.error || `Upstream request failed (${res.status})`);
    err.status = 502;
    throw err;
  }
  return data;
}

function normalizePorts(payload) {
  const candidates = [
    payload?.ScheduleSearchGetOriginResponse?.ScheduleSearchGetOriginResponseDetails?.result,
    payload?.ScheduleSearchGetDestinationResponse?.ScheduleSearchGetDestinationResponseDetails?.result,
    payload?.data?.result,
    payload?.data,
    payload?.result,
    payload?.OriginList,
    payload?.DestinationList,
    payload?.origins,
    payload?.destinations,
    payload,
  ];
  let list = [];
  for (const item of candidates) {
    if (Array.isArray(item)) {
      list = item;
      break;
    }
    if (item && Array.isArray(item.result)) {
      list = item.result;
      break;
    }
    if (item && Array.isArray(item.list)) {
      list = item.list;
      break;
    }
    if (item && Array.isArray(item.CFSList)) {
      list = item.CFSList;
      break;
    }
    if (item && Array.isArray(item.cfsList)) {
      list = item.cfsList;
      break;
    }
  }
  const byCode = new Map();
  for (const row of list) {
    if (!row) continue;
    if (typeof row === "string") {
      if (!byCode.has(row)) byCode.set(row, { code: row, city: row, country: "", label: row });
      continue;
    }
    const code = text(
      row.cOriginLocationCode
        || row.cDestinationcode
        || row.cDestinationLocationCode
        || row.code
        || row.Code
        || row.cfsCode
        || row.CFSCode
        || row.LocationCode
        || row.origin
        || row.destination
        || row.value
    ).toUpperCase();
    if (!code) continue;
    const city = text(
      row.cOriginCityName
        || row.cDestinationCityName
        || row.CityName
        || row.cityName
        || row.City
        || row.city
    );
    const country = text(
      row.cOriginCountryName
        || row.cDestinationCountryname
        || row.cDestinationCountryName
        || row.CountryName
        || row.countryName
        || row.Country
        || row.country
    );
    const fallbackLabel = text(
      row.label || row.name || row.Name || row.portName || row.PortName || row.CFSName
    );
    const label = city && country && city.toLowerCase() !== country.toLowerCase()
      ? `${city}, ${country}`
      : city || fallbackLabel || code;
    if (!byCode.has(code)) {
      byCode.set(code, {
        code,
        city: city || label,
        country: country || "Other",
        label,
      });
    }
  }
  return [...byCode.values()].sort(
    (a, b) => a.country.localeCompare(b.country) || a.city.localeCompare(b.city)
  );
}

const CFS_CATALOGUE = [
  { code: "DEHAM", city: "Hamburg", country: "Germany", label: "Hamburg, Germany" },
  { code: "BEANR", city: "Antwerp", country: "Belgium", label: "Antwerp, Belgium" },
  { code: "GBFXT", city: "Felixstowe", country: "United Kingdom", label: "Felixstowe, United Kingdom" },
  { code: "ITGOA", city: "Genoa", country: "Italy", label: "Genoa, Italy" },
  { code: "ESBCN", city: "Barcelona", country: "Spain", label: "Barcelona, Spain" },
  { code: "ESVLC", city: "Valencia", country: "Spain", label: "Valencia, Spain" },
  { code: "GRPIR", city: "Piraeus", country: "Greece", label: "Piraeus, Greece" },
  { code: "FRMRS", city: "Marseille", country: "France", label: "Marseille, France" },
  { code: "FRLEH", city: "Le Havre", country: "France", label: "Le Havre, France" },
  { code: "NLRTM", city: "Rotterdam", country: "Netherlands", label: "Rotterdam, Netherlands" },
  { code: "TRIST", city: "Istanbul", country: "Turkey", label: "Istanbul, Turkey" },
  { code: "USNYC", city: "New York", country: "United States", label: "New York, United States" },
  { code: "USCHI", city: "Chicago", country: "United States", label: "Chicago, United States" },
  { code: "USLAX", city: "Los Angeles", country: "United States", label: "Los Angeles, United States" },
  { code: "USHOU", city: "Houston", country: "United States", label: "Houston, United States" },
  { code: "USCHS", city: "Charleston", country: "United States", label: "Charleston, United States" },
  { code: "USBAL", city: "Baltimore", country: "United States", label: "Baltimore, United States" },
  { code: "USBOS", city: "Boston", country: "United States", label: "Boston, United States" },
  { code: "USORF", city: "Norfolk", country: "United States", label: "Norfolk, United States" },
  { code: "USPHL", city: "Philadelphia", country: "United States", label: "Philadelphia, United States" },
  { code: "USATL", city: "Atlanta", country: "United States", label: "Atlanta, United States" },
  { code: "USMIA", city: "Miami", country: "United States", label: "Miami, United States" },
  { code: "USSEA", city: "Seattle", country: "United States", label: "Seattle, United States" },
  { code: "USSFO", city: "San Francisco", country: "United States", label: "San Francisco, United States" },
  { code: "CAVAN", city: "Vancouver", country: "Canada", label: "Vancouver, Canada" },
  { code: "CAMTR", city: "Montreal", country: "Canada", label: "Montreal, Canada" },
  { code: "CATOR", city: "Toronto", country: "Canada", label: "Toronto, Canada" },
  { code: "CNSHA", city: "Shanghai", country: "China", label: "Shanghai, China" },
  { code: "CNNGB", city: "Ningbo", country: "China", label: "Ningbo, China" },
  { code: "HKHKG", city: "Hong Kong", country: "Hong Kong", label: "Hong Kong" },
  { code: "SGSIN", city: "Singapore", country: "Singapore", label: "Singapore" },
  { code: "AEJEA", city: "Jebel Ali", country: "United Arab Emirates", label: "Jebel Ali, United Arab Emirates" },
  { code: "LBBEY", city: "Beirut", country: "Lebanon", label: "Beirut, Lebanon" },
];

function getCached(key) {
  const hit = portCache.get(key);
  if (hit && Date.now() < hit.expiresAt) return hit.value;
  return null;
}

function setCached(key, value) {
  portCache.set(key, { value, expiresAt: Date.now() + PORT_CACHE_TTL_MS });
}

async function getOrigins(fromDate, toDate) {
  const win = defaultDateWindow();
  const from = cleanDate(fromDate, win.from);
  const to = cleanDate(toDate, win.to);
  const key = `orig:${from}:${to}`;
  const cached = getCached(key);
  if (cached) return { items: cached, live: true };
  try {
    const data = await wwaPost("/sailing/SailingScheduleGetOriginWebservice", {
      ScheduleSearchGetOriginRequest: {
        Type: "ScheduleSearchGetOriginRequest",
        Version: "2.0.1",
        SenderID: wwaConfig().user,
        ScheduleSearchGetOriginRequestDetails: {
          FromDate: from,
          ToDate: to,
        },
      },
    });
    const ports = normalizePorts(data);
    if (ports.length) {
      setCached(key, ports);
      return { items: ports, live: true };
    }
  } catch (err) {
    console.warn("[oceanair/origins]", err.message);
  }
  return { items: CFS_CATALOGUE, live: false };
}

async function getDestinations(fromDate, toDate, originCode) {
  const win = defaultDateWindow();
  const from = cleanDate(fromDate, win.from);
  const to = cleanDate(toDate, win.to);
  const origin = text(originCode || "DEHAM").toUpperCase();
  if (!/^[A-Z0-9]{3,8}$/.test(origin)) {
    return { items: CFS_CATALOGUE, live: false };
  }
  const key = `dest:${from}:${to}:${origin}`;
  const cached = getCached(key);
  if (cached) return { items: cached, live: true };
  try {
    const data = await wwaPost("/sailing/SailingScheduleGetDestinationWebservice", {
      ScheduleSearchGetDestinationRequest: {
        Type: "ScheduleSearchGetDestinationRequest",
        Version: "2.0.1",
        SenderID: wwaConfig().user,
        ScheduleSearchGetDestinationRequestDetails: {
          FromDate: from,
          ToDate: to,
          originLocationCode: origin,
        },
      },
    });
    const ports = normalizePorts(data);
    if (ports.length) {
      setCached(key, ports);
      return { items: ports, live: true };
    }
  } catch (err) {
    console.warn("[oceanair/destinations]", err.message);
  }
  return { items: CFS_CATALOGUE, live: false };
}

async function searchSchedule({ cfsOrigin, cfsDestination, cutOffDateFrom, cutOffDateTo }) {
  const origin = text(cfsOrigin);
  const destination = text(cfsDestination);
  const from = text(cutOffDateFrom);
  const to = text(cutOffDateTo);
  if (!origin || !destination || !from || !to) {
    const err = new Error("Origin, destination and both cut-off dates are required.");
    err.status = 400;
    throw err;
  }
  if (!/^[A-Z0-9]{3,8}$/i.test(origin) || !/^[A-Z0-9]{3,8}$/i.test(destination)) {
    const err = new Error("Invalid CFS codes.");
    err.status = 400;
    throw err;
  }
  return wwaPost("/sailing/getScheduleSearch", {
    ScheduleRequest: {
      type: "SailingScheduleSearch",
      version: "4.0.0",
      senderID: wwaConfig().user,
      receiverID: "WWA",
      requestID: Date.now() % 100000,
      ScheduleRequestDetails: {
        limit: 50,
        offset: 0,
        userScac: "",
        cfsOrigin: origin.toUpperCase(),
        cfsDestination: destination.toUpperCase(),
        cutOffDateFrom: from,
        cutOffDateTo: to,
      },
    },
  });
}

const SEARCH_BY = new Set([
  "WWAReferenceNumber",
  "BookingNumber",
  "LotNumber",
  "BillofLadingNumber",
  "ArrivalNoticeNumber",
  "ContainerNumber",
  "CustomerReferenceNumber",
]);

function assertTrackingInput(searchBy, reference) {
  if (!SEARCH_BY.has(searchBy)) {
    const err = new Error("Invalid search type.");
    err.status = 400;
    throw err;
  }
  if (!reference || reference.length > 64) {
    const err = new Error("A valid reference number is required.");
    err.status = 400;
    throw err;
  }
}

async function trackSearch(searchBy, reference) {
  assertTrackingInput(searchBy, reference);
  const user = wwaConfig().user;
  return wwaPost("/tracking/webservice/track_ShipmentSearch", {
    ShipmentRequest: {
      Type: "ShipmentRequest",
      Version: "2.0.1",
      senderID: user,
      receiverID: "WWA",
      ShipmentRequestDetails: {
        SearchBy: searchBy,
        Reference: reference,
      },
    },
  });
}

async function trackDetails(searchBy, reference) {
  assertTrackingInput(searchBy, reference);
  const user = wwaConfig().user;
  return wwaPost("/tracking/webservice/track_ShipmentdetailSearch", {
    ShipmentDetailsRequest: {
      Type: "ShipmentDetailsRequest",
      Version: "2.0.1",
      senderID: user,
      receiverID: "WWA",
      ShipmentRequestDetails: {
        SearchBy: searchBy,
        Reference: reference,
      },
    },
  });
}

async function trackEvents(shipmentId, bookingNumber) {
  const id = text(shipmentId);
  const booking = text(bookingNumber);
  if (!id || !booking) {
    const err = new Error("Shipment ID and booking number are required.");
    err.status = 400;
    throw err;
  }
  const user = wwaConfig().user;
  return wwaPost("/tracking/webservice/track_ShipmentWatch", {
    ShipmentwatchRequest: {
      Type: "ShipmentwatchRequest",
      Version: "2.0.1",
      SenderID: user,
      receiverID: "WWA",
      ShipmentwatchRequestDetails: {
        Id: "12",
        ShipmentID: id,
        Bookingnumber: booking,
      },
    },
  });
}

function mountOceanairRoutes(app) {
  const guard = (req, res) => {
    if (!rateLimit(req.ip || req.socket?.remoteAddress)) {
      res.status(429).json({ error: "Too many requests. Please wait a moment and try again." });
      return false;
    }
    return true;
  };

  app.get("/proposals/oceanair/api/schedule/origins", async (req, res) => {
    if (!guard(req, res)) return;
    try {
      const { items, live } = await getOrigins(req.query.from, req.query.to);
      res.json({ origins: items, live });
    } catch (err) {
      console.error("[oceanair/origins]", err.message);
      res.status(err.status || 500).json({ error: err.message || "Could not load origins." });
    }
  });

  app.get("/proposals/oceanair/api/schedule/destinations", async (req, res) => {
    if (!guard(req, res)) return;
    try {
      const { items, live } = await getDestinations(req.query.from, req.query.to, req.query.origin);
      res.json({ destinations: items, live });
    } catch (err) {
      console.error("[oceanair/destinations]", err.message);
      res.status(err.status || 500).json({ error: err.message || "Could not load destinations." });
    }
  });

  app.get("/proposals/oceanair/api/schedule/ports", async (req, res) => {
    if (!guard(req, res)) return;
    try {
      const [orig, dest] = await Promise.all([
        getOrigins(req.query.from, req.query.to),
        getDestinations(req.query.from, req.query.to, req.query.origin || "DEHAM"),
      ]);
      res.json({
        origins: orig.items,
        destinations: dest.items,
        liveOrigins: orig.live,
        liveDestinations: dest.live,
      });
    } catch (err) {
      console.error("[oceanair/ports]", err.message);
      res.status(err.status || 500).json({ error: err.message || "Could not load ports." });
    }
  });

  app.post("/proposals/oceanair/api/schedule/search", async (req, res) => {
    if (!guard(req, res)) return;
    try {
      const data = await searchSchedule(req.body || {});
      res.json(data);
    } catch (err) {
      console.error("[oceanair/schedule]", err.message);
      res.status(err.status || 500).json({ error: err.message || "Schedule search failed." });
    }
  });

  app.post("/proposals/oceanair/api/schedule/export-xlsx", async (req, res) => {
    if (!guard(req, res)) return;
    try {
      const body = req.body || {};
      const rows = Array.isArray(body.rows) ? body.rows.slice(0, 200) : [];
      if (!rows.length) {
        return res.status(400).json({ error: "No sailing rows to export." });
      }
      const buf = buildScheduleXlsx({
        originLabel: text(body.originLabel || body.origin),
        destinationLabel: text(body.destinationLabel || body.destination),
        fromDate: text(body.fromDate),
        toDate: text(body.toDate),
        rows,
      });
      const safeOrig = text(body.origin || "origin").replace(/[^A-Z0-9_-]/gi, "");
      const safeDest = text(body.destination || "dest").replace(/[^A-Z0-9_-]/gi, "");
      const filename = `Oceanair_Sailing_Schedule_${safeOrig}_${safeDest}.xlsx`;
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      res.send(buf);
    } catch (err) {
      console.error("[oceanair/export-xlsx]", err.message);
      res.status(500).json({ error: "Could not generate Excel export." });
    }
  });

  app.post("/proposals/oceanair/api/tracking/search", async (req, res) => {
    if (!guard(req, res)) return;
    try {
      const body = req.body || {};
      const data = await trackSearch(text(body.SearchBy), text(body.Reference));
      res.json(data);
    } catch (err) {
      console.error("[oceanair/tracking/search]", err.message);
      res.status(err.status || 500).json({ error: err.message || "Tracking search failed." });
    }
  });

  app.post("/proposals/oceanair/api/tracking/details", async (req, res) => {
    if (!guard(req, res)) return;
    try {
      const body = req.body || {};
      const data = await trackDetails(text(body.SearchBy), text(body.Reference));
      res.json(data);
    } catch (err) {
      console.error("[oceanair/tracking/details]", err.message);
      res.status(err.status || 500).json({ error: err.message || "Tracking details failed." });
    }
  });

  app.post("/proposals/oceanair/api/tracking/events", async (req, res) => {
    if (!guard(req, res)) return;
    try {
      const body = req.body || {};
      const data = await trackEvents(body.ShipmentId, body.BookingNumber);
      res.json(data);
    } catch (err) {
      console.error("[oceanair/tracking/events]", err.message);
      res.status(err.status || 500).json({ error: err.message || "Tracking events failed." });
    }
  });
}

module.exports = { mountOceanairRoutes, getOrigins, getDestinations, searchSchedule };
