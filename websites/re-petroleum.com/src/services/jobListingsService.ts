import { slugify, toPlainText } from './sanitizeService.js';

export interface JobListing {
  id: string;
  title: string;
  descriptionHtml: string;
}

const HEADING_SPLIT = /<h2\b[^>]*>([\s\S]*?)<\/h2>/gi;

function decodeEntities(value: string): string {
  return value
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#39;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function uniqueId(base: string, used: Set<string>): string {
  let id = base || 'job';
  let suffix = 2;
  while (used.has(id)) {
    id = `${base || 'job'}-${suffix}`;
    suffix += 1;
  }
  used.add(id);
  return id;
}

/** Split the Job Opportunities CMS HTML into one listing per h2 block. */
export function parseJobListings(html: string): JobListing[] {
  const source = html.trim();
  if (!source) {
    return [];
  }

  const matches = [...source.matchAll(HEADING_SPLIT)];
  if (matches.length === 0) {
    return [];
  }

  const used = new Set<string>();
  const listings: JobListing[] = [];

  for (let index = 0; index < matches.length; index += 1) {
    const match = matches[index];
    if (!match || match.index === undefined) {
      continue;
    }
    const title = decodeEntities(toPlainText(match[1] ?? ''));
    if (!title) {
      continue;
    }
    const contentStart = match.index + match[0].length;
    const next = matches[index + 1];
    const contentEnd = next?.index ?? source.length;
    const descriptionHtml = source.slice(contentStart, contentEnd).trim();
    listings.push({
      id: uniqueId(slugify(title), used),
      title,
      descriptionHtml
    });
  }

  return listings;
}

export function jobTitlesFromContent(html: string): string[] {
  return parseJobListings(html).map((job) => job.title);
}
