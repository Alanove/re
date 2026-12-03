import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { PATHS } from './paths.js';

const transformConfigSchema = z.object({
  siteKey: z.string().regex(/^[a-z0-9-]+$/),
  siteName: z.string().min(1),
  legacySiteUrl: z.url().nullable().default(null),
  cmsSource: z.string().min(1),
  contentWorkbook: z.string().min(1).nullable().default(null),
  contentPdf: z.string().min(1).nullable().default(null),
  contentSeed: z.string().min(1),
  designDir: z.string().min(1),
  outputDir: z.string().min(1),
  port: z.number().int().min(1).max(65535),
  logo: z.object({
    url: z.url().nullable().default(null),
    localPath: z.string().startsWith('/uploads/'),
    note: z.string()
  }),
  pages: z.object({
    contactPageKey: z.string().min(1),
    quotePageKey: z.string().min(1),
    industriesPageKey: z.string().min(1)
  }),
  cmsSync: z.object({
    adminPublicFiles: z.array(z.string().min(1)),
    adminPublicDirs: z.array(z.string().min(1))
  })
});

export type TransformConfig = z.infer<typeof transformConfigSchema>;

let cached: TransformConfig | null = null;

export async function loadTransformConfig(): Promise<TransformConfig> {
  if (cached) {
    return cached;
  }
  const raw = await readFile(PATHS.transformConfig, 'utf8');
  cached = transformConfigSchema.parse(JSON.parse(raw));
  return cached;
}

export function resolveFromSite(relativeOrAbsolute: string): string {
  return path.isAbsolute(relativeOrAbsolute) ? relativeOrAbsolute : path.resolve(PATHS.root, relativeOrAbsolute);
}
