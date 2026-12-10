import { env } from '../config/env.js';
import { BadRequestError, HttpError, ServiceUnavailableError } from '../errors/httpError.js';

interface WwaConfig {
  base: string;
  user: string;
  pass: string;
}

interface PortItem {
  code: string;
  city: string;
  country: string;
  label: string;
}

let cachedToken = '';
let tokenExpiresAt = 0;

const portCache = new Map<string, { value: PortItem[]; expiresAt: number }>();
const PORT_CACHE_TTL_MS = 15 * 60 * 1000;

function wwaConfig(): WwaConfig {
  return {
    base: env.WWA_API_BASE ?? 'https://api.wwalliance.com',
    user: env.WWA_USERNAME ?? '',
    pass: env.WWA_PASSWORD ?? ''
  };
}

function text(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  if (typeof value === 'string') {
    return value.trim();
  }
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') {
    return String(value).trim();
  }
  return '';
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function defaultDateWindow(): { from: string; to: string } {
  const today = new Date();
  const to = new Date(today);
  to.setDate(to.getDate() + 56);
  return { from: isoDate(today), to: isoDate(to) };
}

function cleanDate(v: unknown, fallback: string): string {
  const s = text(v);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : fallback;
}

async function readJson(res: Response): Promise<Record<string, unknown>> {
  const raw = await res.text();
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return { raw };
  }
}

async function login(force = false): Promise<string> {
  if (!force && cachedToken && Date.now() < tokenExpiresAt) {
    return cachedToken;
  }
  const { base, user, pass } = wwaConfig();
  if (!user || !pass) {
    throw new ServiceUnavailableError('WWA credentials are not configured on the server.');
  }
  const res = await fetch(`${base}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ username: user, password: pass })
  });
  const data = await readJson(res);
  const nested = data.data as Record<string, unknown> | undefined;
  const result = nested?.result as Record<string, unknown> | undefined;
  const token = text(result?.auth_token) || text(data.auth_token) || text(data.token);
  if (!res.ok || !token) {
    throw new HttpError(502, 'Could not authenticate with the sailing/tracking service.');
  }
  cachedToken = token;
  tokenExpiresAt = Date.now() + 25 * 60 * 1000;
  return cachedToken;
}

async function wwaPost(path: string, body: unknown, retried = false): Promise<Record<string, unknown>> {
  const { base } = wwaConfig();
  const token = await login(retried);
  const res = await fetch(`${base}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: token
    },
    body: JSON.stringify(body)
  });
  if ((res.status === 401 || res.status === 403) && !retried) {
    cachedToken = '';
    tokenExpiresAt = 0;
    return wwaPost(path, body, true);
  }
  const data = await readJson(res);
  if (!res.ok) {
    const message = text(data.message) || text(data.error) || `Upstream request failed (${res.status})`;
    throw new HttpError(502, message);
  }
  return data;
}

function normalizePorts(payload: Record<string, unknown>): PortItem[] {
  const candidates: unknown[] = [
    (payload.ScheduleSearchGetOriginResponse as Record<string, unknown> | undefined)?.ScheduleSearchGetOriginResponseDetails,
    (payload.ScheduleSearchGetDestinationResponse as Record<string, unknown> | undefined)?.ScheduleSearchGetDestinationResponseDetails,
    (payload.data as Record<string, unknown> | undefined)?.result,
    payload.data,
    payload.result,
    payload.OriginList,
    payload.DestinationList,
    payload.origins,
    payload.destinations,
    payload
  ];
  let list: unknown[] = [];
  for (const item of candidates) {
    if (Array.isArray(item)) {
      list = item;
      break;
    }
    if (item && typeof item === 'object') {
      const obj = item as Record<string, unknown>;
      if (Array.isArray(obj.result)) {
        list = obj.result;
        break;
      }
      if (Array.isArray(obj.list)) {
        list = obj.list;
        break;
      }
      if (Array.isArray(obj.CFSList)) {
        list = obj.CFSList;
        break;
      }
      if (Array.isArray(obj.cfsList)) {
        list = obj.cfsList;
        break;
      }
    }
  }
  const byCode = new Map<string, PortItem>();
  for (const row of list) {
    if (!row) {
      continue;
    }
    if (typeof row === 'string') {
      if (!byCode.has(row)) {
        byCode.set(row, { code: row, city: row, country: '', label: row });
      }
      continue;
    }
    if (typeof row !== 'object') {
      continue;
    }
    const r = row as Record<string, unknown>;
    const code = text(
      r.cOriginLocationCode ??
        r.cDestinationcode ??
        r.cDestinationLocationCode ??
        r.code ??
        r.Code ??
        r.cfsCode ??
        r.CFSCode ??
        r.LocationCode ??
        r.origin ??
        r.destination ??
        r.value
    ).toUpperCase();
    if (!code) {
      continue;
    }
    const city = text(r.cOriginCityName ?? r.cDestinationCityName ?? r.CityName ?? r.cityName ?? r.City ?? r.city);
    const country = text(
      r.cOriginCountryName ?? r.cDestinationCountryname ?? r.cDestinationCountryName ?? r.CountryName ?? r.countryName ?? r.Country ?? r.country
    );
    const fallbackLabel = text(r.label ?? r.name ?? r.Name ?? r.portName ?? r.PortName ?? r.CFSName);
    const label =
      city && country && city.toLowerCase() !== country.toLowerCase() ? `${city}, ${country}` : city || fallbackLabel || code;
    if (!byCode.has(code)) {
      byCode.set(code, { code, city: city || label, country: country || 'Other', label });
    }
  }
  return [...byCode.values()].sort((a, b) => a.country.localeCompare(b.country) || a.city.localeCompare(b.city));
}

const CFS_CATALOGUE: PortItem[] = [
  { code: 'DEHAM', city: 'Hamburg', country: 'Germany', label: 'Hamburg, Germany' },
  { code: 'BEANR', city: 'Antwerp', country: 'Belgium', label: 'Antwerp, Belgium' },
  { code: 'GBFXT', city: 'Felixstowe', country: 'United Kingdom', label: 'Felixstowe, United Kingdom' },
  { code: 'ITGOA', city: 'Genoa', country: 'Italy', label: 'Genoa, Italy' },
  { code: 'ESBCN', city: 'Barcelona', country: 'Spain', label: 'Barcelona, Spain' },
  { code: 'ESVLC', city: 'Valencia', country: 'Spain', label: 'Valencia, Spain' },
  { code: 'GRPIR', city: 'Piraeus', country: 'Greece', label: 'Piraeus, Greece' },
  { code: 'FRMRS', city: 'Marseille', country: 'France', label: 'Marseille, France' },
  { code: 'FRLEH', city: 'Le Havre', country: 'France', label: 'Le Havre, France' },
  { code: 'NLRTM', city: 'Rotterdam', country: 'Netherlands', label: 'Rotterdam, Netherlands' },
  { code: 'TRIST', city: 'Istanbul', country: 'Turkey', label: 'Istanbul, Turkey' },
  { code: 'USNYC', city: 'New York', country: 'United States', label: 'New York, United States' },
  { code: 'USCHI', city: 'Chicago', country: 'United States', label: 'Chicago, United States' },
  { code: 'USLAX', city: 'Los Angeles', country: 'United States', label: 'Los Angeles, United States' },
  { code: 'USHOU', city: 'Houston', country: 'United States', label: 'Houston, United States' },
  { code: 'USCHS', city: 'Charleston', country: 'United States', label: 'Charleston, United States' },
  { code: 'USBAL', city: 'Baltimore', country: 'United States', label: 'Baltimore, United States' },
  { code: 'USBOS', city: 'Boston', country: 'United States', label: 'Boston, United States' },
  { code: 'USORF', city: 'Norfolk', country: 'United States', label: 'Norfolk, United States' },
  { code: 'USPHL', city: 'Philadelphia', country: 'United States', label: 'Philadelphia, United States' },
  { code: 'USATL', city: 'Atlanta', country: 'United States', label: 'Atlanta, United States' },
  { code: 'USMIA', city: 'Miami', country: 'United States', label: 'Miami, United States' },
  { code: 'USSEA', city: 'Seattle', country: 'United States', label: 'Seattle, United States' },
  { code: 'USSFO', city: 'San Francisco', country: 'United States', label: 'San Francisco, United States' },
  { code: 'CAVAN', city: 'Vancouver', country: 'Canada', label: 'Vancouver, Canada' },
  { code: 'CAMTR', city: 'Montreal', country: 'Canada', label: 'Montreal, Canada' },
  { code: 'CATOR', city: 'Toronto', country: 'Canada', label: 'Toronto, Canada' },
  { code: 'CNSHA', city: 'Shanghai', country: 'China', label: 'Shanghai, China' },
  { code: 'CNNGB', city: 'Ningbo', country: 'China', label: 'Ningbo, China' },
  { code: 'HKHKG', city: 'Hong Kong', country: 'Hong Kong', label: 'Hong Kong' },
  { code: 'SGSIN', city: 'Singapore', country: 'Singapore', label: 'Singapore' },
  { code: 'AEJEA', city: 'Jebel Ali', country: 'United Arab Emirates', label: 'Jebel Ali, United Arab Emirates' },
  { code: 'LBBEY', city: 'Beirut', country: 'Lebanon', label: 'Beirut, Lebanon' }
];

function getCached(key: string): PortItem[] | null {
  const hit = portCache.get(key);
  if (hit && Date.now() < hit.expiresAt) {
    return hit.value;
  }
  return null;
}

function setCached(key: string, value: PortItem[]): void {
  portCache.set(key, { value, expiresAt: Date.now() + PORT_CACHE_TTL_MS });
}

export async function getOrigins(fromDate?: unknown, toDate?: unknown): Promise<{ items: PortItem[]; live: boolean }> {
  const win = defaultDateWindow();
  const from = cleanDate(fromDate, win.from);
  const to = cleanDate(toDate, win.to);
  const key = `orig:${from}:${to}`;
  const cached = getCached(key);
  if (cached) {
    return { items: cached, live: true };
  }
  try {
    const data = await wwaPost('/sailing/SailingScheduleGetOriginWebservice', {
      ScheduleSearchGetOriginRequest: {
        Type: 'ScheduleSearchGetOriginRequest',
        Version: '2.0.1',
        SenderID: wwaConfig().user,
        ScheduleSearchGetOriginRequestDetails: { FromDate: from, ToDate: to }
      }
    });
    const ports = normalizePorts(data);
    if (ports.length) {
      setCached(key, ports);
      return { items: ports, live: true };
    }
  } catch (err) {
    console.warn('[wwa/origins]', err instanceof Error ? err.message : err);
  }
  return { items: CFS_CATALOGUE, live: false };
}

export async function getDestinations(
  fromDate?: unknown,
  toDate?: unknown,
  originCode?: unknown
): Promise<{ items: PortItem[]; live: boolean }> {
  const win = defaultDateWindow();
  const from = cleanDate(fromDate, win.from);
  const to = cleanDate(toDate, win.to);
  const origin = text(originCode || 'DEHAM').toUpperCase();
  if (!/^[A-Z0-9]{3,8}$/.test(origin)) {
    return { items: CFS_CATALOGUE, live: false };
  }
  const key = `dest:${from}:${to}:${origin}`;
  const cached = getCached(key);
  if (cached) {
    return { items: cached, live: true };
  }
  try {
    const data = await wwaPost('/sailing/SailingScheduleGetDestinationWebservice', {
      ScheduleSearchGetDestinationRequest: {
        Type: 'ScheduleSearchGetDestinationRequest',
        Version: '2.0.1',
        SenderID: wwaConfig().user,
        ScheduleSearchGetDestinationRequestDetails: { FromDate: from, ToDate: to, originLocationCode: origin }
      }
    });
    const ports = normalizePorts(data);
    if (ports.length) {
      setCached(key, ports);
      return { items: ports, live: true };
    }
  } catch (err) {
    console.warn('[wwa/destinations]', err instanceof Error ? err.message : err);
  }
  return { items: CFS_CATALOGUE, live: false };
}

export interface ScheduleSearchInput {
  cfsOrigin: string;
  cfsDestination: string;
  cutOffDateFrom: string;
  cutOffDateTo: string;
}

export async function searchSchedule(input: ScheduleSearchInput): Promise<Record<string, unknown>> {
  const origin = text(input.cfsOrigin);
  const destination = text(input.cfsDestination);
  const from = text(input.cutOffDateFrom);
  const to = text(input.cutOffDateTo);
  if (!origin || !destination || !from || !to) {
    throw new BadRequestError('Origin, destination and both cut-off dates are required.');
  }
  if (!/^[A-Z0-9]{3,8}$/i.test(origin) || !/^[A-Z0-9]{3,8}$/i.test(destination)) {
    throw new BadRequestError('Invalid CFS codes.');
  }
  return wwaPost('/sailing/getScheduleSearch', {
    ScheduleRequest: {
      type: 'SailingScheduleSearch',
      version: '4.0.0',
      senderID: wwaConfig().user,
      receiverID: 'WWA',
      requestID: Date.now() % 100_000,
      ScheduleRequestDetails: {
        limit: 50,
        offset: 0,
        userScac: '',
        cfsOrigin: origin.toUpperCase(),
        cfsDestination: destination.toUpperCase(),
        cutOffDateFrom: from,
        cutOffDateTo: to
      }
    }
  });
}

const SEARCH_BY = new Set([
  'WWAReferenceNumber',
  'BookingNumber',
  'LotNumber',
  'BillofLadingNumber',
  'ArrivalNoticeNumber',
  'ContainerNumber',
  'CustomerReferenceNumber'
]);

function assertTrackingInput(searchBy: string, reference: string): void {
  if (!SEARCH_BY.has(searchBy)) {
    throw new BadRequestError('Invalid search type.');
  }
  if (!reference || reference.length > 64) {
    throw new BadRequestError('A valid reference number is required.');
  }
}

export async function trackSearch(searchBy: string, reference: string): Promise<Record<string, unknown>> {
  assertTrackingInput(searchBy, reference);
  const user = wwaConfig().user;
  return wwaPost('/tracking/webservice/track_ShipmentSearch', {
    ShipmentRequest: {
      Type: 'ShipmentRequest',
      Version: '2.0.1',
      senderID: user,
      receiverID: 'WWA',
      ShipmentRequestDetails: { SearchBy: searchBy, Reference: reference }
    }
  });
}

export async function trackDetails(searchBy: string, reference: string): Promise<Record<string, unknown>> {
  assertTrackingInput(searchBy, reference);
  const user = wwaConfig().user;
  return wwaPost('/tracking/webservice/track_ShipmentdetailSearch', {
    ShipmentDetailsRequest: {
      Type: 'ShipmentDetailsRequest',
      Version: '2.0.1',
      senderID: user,
      receiverID: 'WWA',
      ShipmentRequestDetails: { SearchBy: searchBy, Reference: reference }
    }
  });
}

export async function trackEvents(shipmentId: unknown, bookingNumber: unknown): Promise<Record<string, unknown>> {
  const id = text(shipmentId);
  const booking = text(bookingNumber);
  if (!id || !booking) {
    throw new BadRequestError('Shipment ID and booking number are required.');
  }
  const user = wwaConfig().user;
  return wwaPost('/tracking/webservice/track_ShipmentWatch', {
    ShipmentwatchRequest: {
      Type: 'ShipmentwatchRequest',
      Version: '2.0.1',
      SenderID: user,
      receiverID: 'WWA',
      ShipmentwatchRequestDetails: { Id: '12', ShipmentID: id, Bookingnumber: booking }
    }
  });
}