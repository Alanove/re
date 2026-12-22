import type { Request } from 'express';

export type LocaleCode = 'en' | 'ar';

export type UploadedFormFile = Express.Multer.File;

const IMAGE_KEY =
  /(?:^|_)(image|img|photo|picture|logo|favicon|hero|thumbnail|thumb|screenshot|cover|banner|ogImage|seoImage|media|src|file|document|brochure|pdf)(?:$|[A-Z_])/i;
const RICH_KEY = /^(content|html|body|intro)$/i;
const LONG_KEY = /(?:lead|description|excerpt|blurb|text|copy|message|summary|bio)/i;
const PATH_VALUE = /^(?:\/|https?:\/\/|images\/|uploads\/).+\.(?:webp|jpe?g|png|gif|pdf|docx?|xlsx?|pptx?|mp4|webm)$/i;

export function isLocalizedString(value: unknown): value is { en: string; ar: string } {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const keys = Object.keys(value);
  if (!keys.includes('en')) return false;
  const record = value as Record<string, unknown>;
  return typeof record.en === 'string' && (record.ar === undefined || typeof record.ar === 'string');
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value) && !isLocalizedString(value);
}

export function humanizeKey(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function isImageField(key: string, value: unknown): boolean {
  if (typeof value === 'string') {
    if (PATH_VALUE.test(value.trim())) return true;
    if (IMAGE_KEY.test(key) && (value === '' || !value.includes('<') && value.length < 500)) return true;
  }
  if ((value === undefined || value === null || value === '') && IMAGE_KEY.test(key)) return true;
  return false;
}

export function fieldWidget(key: string, value: string): 'input' | 'textarea' | 'rich' {
  if (RICH_KEY.test(key) || /<[a-z][\s\S]*>/i.test(value)) return 'rich';
  if (LONG_KEY.test(key) || value.length > 160) return 'textarea';
  return 'input';
}

export function bracketName(parts: Array<string | number>): string {
  if (parts.length === 0) return '';
  return String(parts[0]) + parts.slice(1).map((part) => `[${part}]`).join('');
}

export function parseBracketPath(name: string): string[] {
  const parts: string[] = [];
  const re = /([^[\]]+)|\[([^\]]*)\]/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(name))) {
    parts.push(match[1] ?? match[2] ?? '');
  }
  return parts.filter((part, index) => part !== '' || index > 0);
}

export function getAtPath(root: unknown, path: Array<string | number>): unknown {
  let current: unknown = root;
  for (const part of path) {
    if (current === null || current === undefined || typeof current !== 'object') return undefined;
    current = (current as Record<string | number, unknown>)[part as keyof typeof current];
  }
  return current;
}

export function setAtPath(root: Record<string, unknown>, path: Array<string | number>, value: unknown): void {
  if (path.length === 0) return;
  let current: Record<string | number, unknown> = root;
  for (let i = 0; i < path.length - 1; i += 1) {
    const part = path[i];
    const next = path[i + 1];
    if (part === undefined || next === undefined) return;
    const existing = current[part];
    if (existing === null || existing === undefined || typeof existing !== 'object') {
      current[part] = typeof next === 'number' || /^\d+$/.test(String(next)) ? [] : {};
    }
    current = current[part] as Record<string | number, unknown>;
  }
  const last = path[path.length - 1];
  if (last === undefined) return;
  current[last] = value;
}

/** Express/multer may give files as a dict or as an array (.any()). */
export function uploadedFilesList(req: Request): UploadedFormFile[] {
  const files = req.files;
  if (!files) return [];
  if (Array.isArray(files)) return files.filter((file) => file.size > 0);
  return Object.values(files)
    .flat()
    .filter((file) => file.size > 0);
}

export function fileFieldName(valuePath: Array<string | number>): string {
  return `${bracketName(valuePath)}File`;
}

export function removeFieldName(valuePath: Array<string | number>): string {
  return `remove__${valuePath.map(String).join('__')}`;
}

export function valuePathFromFileField(fieldName: string): string[] | null {
  if (!fieldName.endsWith('File')) return null;
  const without = fieldName.slice(0, -4);
  const path = parseBracketPath(without);
  return path.length ? path : null;
}

export function valuePathFromRemoveField(fieldName: string): string[] | null {
  if (!fieldName.startsWith('remove__')) return null;
  return fieldName.slice('remove__'.length).split('__').filter(Boolean);
}

export function collectImagePaths(value: unknown, path: Array<string | number> = []): Array<Array<string | number>> {
  const found: Array<Array<string | number>> = [];
  if (isLocalizedString(value)) return found;
  if (Array.isArray(value)) {
    value.forEach((item, index) => found.push(...collectImagePaths(item, [...path, index])));
    return found;
  }
  if (isPlainObject(value)) {
    for (const [key, child] of Object.entries(value)) {
      const next = [...path, key];
      if (typeof child === 'string' || child === '' || child === null || child === undefined) {
        if (isImageField(key, child ?? '')) found.push(next);
      } else {
        found.push(...collectImagePaths(child, next));
      }
    }
  }
  return found;
}

export function treeNeedsRichText(value: unknown): boolean {
  if (isLocalizedString(value)) {
    return fieldWidget('content', value.en) === 'rich' || fieldWidget('content', value.ar) === 'rich';
  }
  if (Array.isArray(value)) return value.some(treeNeedsRichText);
  if (isPlainObject(value)) {
    return Object.entries(value).some(([key, child]) => {
      if (typeof child === 'string') return fieldWidget(key, child) === 'rich';
      if (isLocalizedString(child)) {
        return fieldWidget(key, child.en) === 'rich' || fieldWidget(key, child.ar) === 'rich';
      }
      return treeNeedsRichText(child);
    });
  }
  return false;
}

/**
 * Merge posted form body onto the previous section so omitted nested keys
 * (for example empty arrays) do not wipe structure unexpectedly. Posted
 * localized leaves and scalars replace; objects deep-merge; arrays replace.
 */
export function mergeSection(previous: unknown, posted: unknown): unknown {
  if (posted === undefined) return previous ?? {};
  if (isLocalizedString(posted) || typeof posted !== 'object' || posted === null) return posted;
  if (Array.isArray(posted)) return posted;
  const base = isPlainObject(previous) ? { ...previous } : {};
  const incoming = posted as Record<string, unknown>;
  for (const [key, value] of Object.entries(incoming)) {
    if (key.startsWith('remove__') || key.endsWith('File') || key === '_csrf') continue;
    base[key] = mergeSection(base[key], value);
  }
  return base;
}

export function normalizeLocalizedTree(value: unknown): unknown {
  if (isLocalizedString(value)) {
    return { en: value.en ?? '', ar: value.ar ?? '' };
  }
  if (Array.isArray(value)) return value.map(normalizeLocalizedTree);
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value)) {
      out[key] = normalizeLocalizedTree(child);
    }
    return out;
  }
  return value;
}
