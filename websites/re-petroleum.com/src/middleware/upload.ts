import type { Request } from 'express';
import multer from 'multer';
import { BadRequestError } from '../errors/httpError.js';
import { MAX_DOCUMENT_BYTES, MAX_IMAGE_BYTES, MAX_VIDEO_BYTES, type IncomingFile } from '../services/mediaService.js';

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp']);
const VIDEO_MIME = new Set(['video/mp4', 'video/webm']);

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 30, fields: 3000, fieldSize: 1024 * 1024, parts: 3100 },
  fileFilter: (_req, file, callback) => {
    if (ALLOWED_MIME.has(file.mimetype)) {
      callback(null, true);
    } else {
      callback(new BadRequestError(`${file.originalname} is not a JPEG, PNG, GIF or WebP image.`));
    }
  }
});

const isVideoField = (fieldName: string): boolean => /video/i.test(fieldName);

const DOCUMENT_MIME = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.ms-excel',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/octet-stream'
]);

const PAGE_DOCUMENT_FIELDS = new Set(['brochureFile']);

const mediaUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_VIDEO_BYTES, files: 40, fields: 3000, fieldSize: 1024 * 1024, parts: 3100 },
  fileFilter: (_req, file, callback) => {
    if (isVideoField(file.fieldname)) {
      if (VIDEO_MIME.has(file.mimetype)) {
        callback(null, true);
      } else {
        callback(new BadRequestError(`${file.originalname} is not an MP4 or WebM video.`));
      }
      return;
    }
    if (PAGE_DOCUMENT_FIELDS.has(file.fieldname)) {
      if (DOCUMENT_MIME.has(file.mimetype)) {
        callback(null, true);
      } else {
        callback(new BadRequestError(`${file.originalname} is not a supported PDF, Word, Excel or PowerPoint file.`));
      }
      return;
    }
    if (ALLOWED_MIME.has(file.mimetype)) {
      callback(null, true);
    } else {
      callback(new BadRequestError(`${file.originalname} is not a JPEG, PNG, GIF or WebP image.`));
    }
  }
});

const documentUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_DOCUMENT_BYTES, files: 1, fields: 10, fieldSize: 10 * 1024 },
  fileFilter: (_req, file, callback) => {
    if (DOCUMENT_MIME.has(file.mimetype)) {
      callback(null, true);
    } else {
      callback(new BadRequestError(`${file.originalname} is not a supported PDF, Word, Excel or PowerPoint file.`));
    }
  }
});

const BRANDING_IMAGE_FIELDS = new Set(['logoFile', 'faviconFile', 'seoImageFile']);
const BRANDING_DOCUMENT_FIELDS = new Set(['brochureFile']);

const brandingUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_DOCUMENT_BYTES, files: 4, fields: 40, fieldSize: 1024 * 1024, parts: 50 },
  fileFilter: (_req, file, callback) => {
    if (BRANDING_DOCUMENT_FIELDS.has(file.fieldname)) {
      if (DOCUMENT_MIME.has(file.mimetype)) {
        callback(null, true);
      } else {
        callback(new BadRequestError(`${file.originalname} is not a supported PDF, Word, Excel or PowerPoint file.`));
      }
      return;
    }
    if (BRANDING_IMAGE_FIELDS.has(file.fieldname) && ALLOWED_MIME.has(file.mimetype)) {
      callback(null, true);
      return;
    }
    callback(new BadRequestError(`${file.originalname} is not an allowed file for this field.`));
  }
});

const CV_MIME = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/octet-stream'
]);

const cvUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 1, fields: 40, fieldSize: 20 * 1024 },
  fileFilter: (_req, file, callback) => {
    if (CV_MIME.has(file.mimetype)) {
      callback(null, true);
    } else {
      callback(new BadRequestError(`${file.originalname} is not a PDF, DOC or DOCX file.`));
    }
  }
});

export const uploadFields = (fields: { name: string; maxCount: number }[]) => imageUpload.fields(fields);
export const uploadMediaFields = (fields: { name: string; maxCount: number }[]) => mediaUpload.fields(fields);
export const uploadDocument = (name: string) => documentUpload.fields([{ name, maxCount: 1 }]);
export const uploadCv = (name: string) => cvUpload.fields([{ name, maxCount: 1 }]);
export const uploadBranding = brandingUpload.fields([
  { name: 'logoFile', maxCount: 1 },
  { name: 'faviconFile', maxCount: 1 },
  { name: 'brochureFile', maxCount: 1 },
  { name: 'seoImageFile', maxCount: 1 }
]);

export function filesFor(req: Request, field: string): IncomingFile[] {
  const files = req.files;
  if (!files || Array.isArray(files)) {
    return [];
  }
  return (files[field] ?? []).filter((file) => file.size > 0);
}

export function firstFile(req: Request, field: string): IncomingFile | null {
  return filesFor(req, field)[0] ?? null;
}
